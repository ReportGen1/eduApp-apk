/* Offline mode: keeps a copy of everything you read, saves changes on the
   phone while offline, and uploads them to Supabase when you are back online.
   Loaded after the Supabase library and config.js, BEFORE script.js.
   Not covered (need internet): sign-in/sign-up, publishing results, uploading logos and photos. */
(function () {
    "use strict";
    if (!window.supabase || !window.supabase.createClient || !window.indexedDB || window.__smOffline) return;
    window.__smOffline = true;

    /* ---------- tiny IndexedDB helper ---------- */
    var dbp = null;
    function db() {
        if (dbp) return dbp;
        dbp = new Promise(function (res, rej) {
            var r = indexedDB.open("sm_offline_v1", 1);
            r.onupgradeneeded = function () {
                var d = r.result;
                d.createObjectStore("cache", { keyPath: "k" }).createIndex("table", "table");
                d.createObjectStore("queue", { keyPath: "seq", autoIncrement: true });
                d.createObjectStore("meta");
            };
            r.onsuccess = function () { res(r.result); };
            r.onerror = function () { rej(r.error); };
        });
        return dbp;
    }
    function tx(store, mode, fn) {
        return db().then(function (d) {
            return new Promise(function (res, rej) {
                var t = d.transaction(store, mode), out = fn(t.objectStore(store));
                t.oncomplete = function () { res(out && out.result); };
                t.onerror = function () { rej(t.error); };
            });
        });
    }
    var cacheGet = function (k) { return tx("cache", "readonly", function (s) { return s.get(k); }); };
    var cachePut = function (o) { return tx("cache", "readwrite", function (s) { return s.put(o); }); };
    var cacheByTable = function (t) { return tx("cache", "readonly", function (s) { return s.index("table").getAll(IDBKeyRange.only(t)); }); };
    var qAll = function () { return tx("queue", "readonly", function (s) { return s.getAll(); }); };
    var qAdd = function (o) { return tx("queue", "readwrite", function (s) { return s.add(o); }); };
    var qPut = function (o) { return tx("queue", "readwrite", function (s) { return s.put(o); }); };
    var qDel = function (k) { return tx("queue", "readwrite", function (s) { return s.delete(k); }); };
    var metaGet = function (k) { return tx("meta", "readonly", function (s) { return s.get(k); }); };
    var metaSet = function (k, v) { return tx("meta", "readwrite", function (s) { return s.put(v, k); }); };
    var metaDel = function (k) { return tx("meta", "readwrite", function (s) { return s.delete(k); }); };

    /* ---------- helpers ---------- */
    var WRITE = { insert: 1, upsert: 1, update: 1, delete: 1 };
    var online = function () { return navigator.onLine !== false; };
    function isNet(e) {
        if (!e) return false;
        var m = String(e.message || "") + " " + String(e.details || "") + " " + String(e.name || "");
        return /failed to fetch|networkerror|network request failed|load failed|fetch failed|retryable|timed? ?out|internet/i.test(m) || e.status === 0;
    }
    function isRetry(e) { return isNet(e) || /jwt|token.*expir|expired/i.test(String(e && e.message || "")); }
    function match(row, filters) {
        for (var i = 0; i < filters.length; i++) {
            var m = filters[i][0], a = filters[i][1], col = a[0];
            if (!row || !(col in row)) continue;
            if (m === "eq" && String(row[col]) !== String(a[1])) return false;
            if (m === "neq" && String(row[col]) === String(a[1])) return false;
            if (m === "in" && a[1].map(String).indexOf(String(row[col])) < 0) return false;
            if (m === "is" && a[1] === null && row[col] != null) return false;
        }
        return true;
    }
    var FILTERS = { eq: 1, neq: 1, in: 1, is: 1 };
    var filtersOf = function (ops) { return ops.filter(function (o) { return FILTERS[o[0]]; }); };
    var hasOp = function (ops, name) { return ops.some(function (o) { return o[0] === name; }); };
    var isSingle = function (ops) { return hasOp(ops, "single") || hasOp(ops, "maybeSingle"); };
    var tmpId = function () { return "tmp-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };

    var primary = null;
    async function runReal(ctx, table, ops) {
        try {
            var b = ctx.realFrom(table);
            for (var i = 0; i < ops.length; i++) b = b[ops[i][0]].apply(b, ops[i][1]);
            return await b;
        } catch (e) {
            return { data: null, error: { message: String((e && e.message) || e) } };
        }
    }

    /* ---------- keep the local copy in step with writes ---------- */
    async function mirror(table, ops, tmp) {
        var w = ops[0], m = w[0], arg = w[1][0], opt = w[1][1] || {}, wf = filtersOf(ops);
        var entries = await cacheByTable(table);
        for (var n = 0; n < entries.length; n++) {
            var e = entries[n], res = e.res;
            if (res.data === null && !isSingle(e.ops)) continue;
            var rows = Array.isArray(res.data) ? res.data : (res.data ? [res.data] : []);
            var rf = filtersOf(e.ops), changed = false;
            if (m === "insert" || m === "upsert") {
                var list = Array.isArray(arg) ? arg : [arg];
                list.forEach(function (r, i) {
                    var row = Object.assign({}, r);
                    if (row.id === undefined && tmp && tmp[i]) row.id = tmp[i];
                    if (!match(row, rf)) return;
                    var conf = m === "upsert" ? String(opt.onConflict || "id").split(",").map(function (x) { return x.trim(); }).filter(Boolean) : [];
                    var idx = conf.length ? rows.findIndex(function (x) {
                        return conf.every(function (c) { return x[c] !== undefined && row[c] !== undefined && String(x[c]) === String(row[c]); });
                    }) : -1;
                    if (idx >= 0) rows[idx] = Object.assign({}, rows[idx], row); else rows.push(row);
                    changed = true;
                });
            } else if (m === "update") {
                rows.forEach(function (r) { if (match(r, wf)) { Object.assign(r, arg); changed = true; } });
            } else if (m === "delete") {
                var before = rows.length;
                rows = rows.filter(function (r) { return !match(r, wf); });
                changed = rows.length !== before;
            }
            if (changed) {
                res.data = isSingle(e.ops) ? (rows[0] || null) : rows;
                await cachePut(e);
            }
        }
    }

    /* ---------- the wrapped query builder ---------- */
    function makeBuilder(table, ctx) {
        var ops = [], promise = null;
        function exec() { if (!promise) promise = run(ctx, table, ops); return promise; }
        var p = new Proxy({}, {
            get: function (_, prop) {
                if (prop === "then") return function (a, b) { return exec().then(a, b); };
                if (prop === "catch") return function (b) { return exec().catch(b); };
                if (prop === "finally") return function (f) { return exec().finally(f); };
                if (typeof prop === "symbol") return undefined;
                return function () { ops.push([prop, Array.prototype.slice.call(arguments)]); return p; };
            }
        });
        return p;
    }
    function run(ctx, table, ops) {
        return WRITE[ops[0] && ops[0][0]] ? runWrite(ctx, table, ops) : runRead(ctx, table, ops);
    }

    async function runRead(ctx, table, ops) {
        var k = table + "|" + JSON.stringify(ops);
        if (online() && (await qAll()).length) await flush();
        if (online()) {
            var res = await runReal(ctx, table, ops);
            if (!res.error) {
                cachePut({ k: k, table: table, ops: ops, res: { data: res.data, count: res.count, error: null, status: 200, statusText: "OK" } }).catch(function () {});
                return res;
            }
            if (!isRetry(res.error)) return res;
        }
        var c = await cacheGet(k);
        if (c) return c.res;
        return isSingle(ops) ? { data: null, error: null } : { data: [], count: 0, error: null };
    }

    async function runWrite(ctx, table, ops) {
        if (online()) {
            if ((await qAll()).length) await flush();
            if (!(await qAll()).length) {
                var res = await runReal(ctx, table, ops);
                if (!res.error) { await mirror(table, ops); return res; }
                if (!isRetry(res.error)) return res;
            }
        }
        return enqueue(table, ops);
    }

    async function enqueue(table, ops) {
        var m = ops[0][0], arg = ops[0][1][0], tmp = null;
        var uidUser = await metaGet("user");
        /* changing or deleting something that was only created offline */
        var tmpFilter = filtersOf(ops).filter(function (f) { return f[0] === "eq" && String(f[1][1]).indexOf("tmp-") === 0; })[0];
        if ((m === "update" || m === "delete") && tmpFilter) {
            var items = await qAll();
            for (var i = 0; i < items.length; i++) {
                if (items[i].tmp && items[i].tmp.indexOf(tmpFilter[1][1]) >= 0 && !Array.isArray(items[i].ops[0][1][0])) {
                    if (m === "delete") await qDel(items[i].seq);
                    else { Object.assign(items[i].ops[0][1][0], arg); await qPut(items[i]); }
                }
            }
            await mirror(table, ops);
            badge();
            return { data: null, error: null };
        }
        if (m === "insert" || m === "upsert") {
            var list = Array.isArray(arg) ? arg : [arg];
            tmp = list.map(function (r) { return r && r.id === undefined ? tmpId() : null; });
        }
        await qAdd({ table: table, ops: ops, uid: uidUser && uidUser.id, tmp: (tmp || []).filter(Boolean), ts: Date.now() });
        await mirror(table, ops, tmp);
        badge();
        var data = null;
        if (hasOp(ops, "select") && tmp) {
            var out = (Array.isArray(arg) ? arg : [arg]).map(function (r, i) { return Object.assign({}, r, tmp[i] ? { id: tmp[i] } : {}); });
            data = isSingle(ops) ? out[0] : out;
        }
        return { data: data, error: null };
    }

    /* ---------- upload queued changes ---------- */
    var flushing = null;
    function flush() {
        if (flushing) return flushing;
        flushing = (async function () {
            var done = 0;
            try {
                if (!primary || !online()) return;
                var items = await qAll();
                if (!items.length) return;
                var s = await primary.realGetSession();
                var uid = s && s.data && s.data.session && s.data.session.user && s.data.session.user.id;
                if (!uid || s.data.session.access_token === "offline") return;
                badge(true);
                for (var i = 0; i < items.length; i++) {
                    var it = items[i];
                    if (it.uid && it.uid !== uid) continue;
                    var r = await runReal(primary, it.table, it.ops);
                    if (r.error && isRetry(r.error)) break;
                    if (r.error) {
                        var failed = (await metaGet("failed")) || [];
                        failed.push({ table: it.table, op: it.ops[0][0], message: r.error.message, ts: Date.now() });
                        await metaSet("failed", failed);
                    } else done++;
                    await qDel(it.seq);
                }
            } catch (e) {
                console.error("Sync error:", e);
            } finally {
                flushing = null;
                badge();
                if (done) { toast("✅ " + done + " offline change" + (done > 1 ? "s" : "") + " saved to the server"); window.dispatchEvent(new CustomEvent("offline-synced", { detail: done })); }
            }
        })();
        return flushing;
    }

    /* ---------- little status badge ---------- */
    var el = null, toastEl = null;
    function ensureUi() {
        if (el || !document.body) return;
        el = document.createElement("div");
        el.style.cssText = "position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:99999;padding:8px 12px;border-radius:20px;font:600 13px system-ui,sans-serif;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.3);display:none;max-width:80vw";
        el.addEventListener("click", showFailed);
        document.body.appendChild(el);
        toastEl = document.createElement("div");
        toastEl.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(60px + env(safe-area-inset-bottom,0px));z-index:99999;padding:10px 16px;border-radius:10px;background:#1b6b4a;color:#fff;font:600 14px system-ui,sans-serif;display:none";
        document.body.appendChild(toastEl);
    }
    function toast(t) {
        ensureUi(); if (!toastEl) return;
        toastEl.textContent = t; toastEl.style.display = "block";
        setTimeout(function () { toastEl.style.display = "none"; }, 4000);
    }
    async function badge(syncing) {
        ensureUi(); if (!el) return;
        var n = (await qAll()).length, failed = ((await metaGet("failed")) || []).length;
        var text = "", bg = "#b45309";
        if (failed) { text = "⚠ " + failed + " change" + (failed > 1 ? "s" : "") + " could not sync (tap)"; bg = "#b91c1c"; }
        else if (syncing) { text = "🔄 Syncing " + n + " change" + (n === 1 ? "" : "s") + "…"; bg = "#1d4ed8"; }
        else if (!online()) { text = "📴 Offline" + (n ? " · " + n + " change" + (n > 1 ? "s" : "") + " saved on this phone" : " · changes will be saved on this phone"); bg = "#475569"; }
        else if (n) { text = "⏳ " + n + " change" + (n > 1 ? "s" : "") + " waiting to sync"; }
        el.textContent = text; el.style.background = bg; el.style.display = text ? "block" : "none";
    }
    async function showFailed() {
        var f = (await metaGet("failed")) || [];
        if (!f.length) return;
        alert("These changes were rejected by the server:\n\n" + f.map(function (x) { return "• " + x.op + " on " + x.table + ": " + x.message; }).join("\n"));
        await metaDel("failed"); badge();
    }

    /* ---------- hook into the Supabase client ---------- */
    var originalCreate = window.supabase.createClient.bind(window.supabase);
    window.supabase.createClient = function () {
        var c = originalCreate.apply(null, arguments);
        var a = c.auth;
        var ctx = { realFrom: c.from.bind(c), realGetSession: a.getSession.bind(a) };
        var realGetUser = a.getUser.bind(a), realSignOut = a.signOut.bind(a), lastUser = null;
        if (!primary) primary = ctx;
        c.from = function (table) { return makeBuilder(table, ctx); };

        a.getSession = async function () {
            var r;
            try { r = await ctx.realGetSession(); } catch (e) { r = { data: { session: null }, error: e }; }
            var s = r && r.data && r.data.session;
            if (s && s.user) {
                if (lastUser !== s.user.id) { lastUser = s.user.id; metaSet("user", s.user).catch(function () {}); }
                return r;
            }
            if (!s && (!online() || isNet(r && r.error))) {
                var u = await metaGet("user");
                if (u) return { data: { session: { access_token: "offline", refresh_token: "", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: u } }, error: null };
            }
            return r;
        };
        a.getUser = async function () {
            var r;
            try { r = await realGetUser.apply(null, arguments); } catch (e) { r = { data: { user: null }, error: e }; }
            if (r && r.data && r.data.user) return r;
            if (!online() || isNet(r && r.error)) {
                var u = await metaGet("user");
                if (u) return { data: { user: u }, error: null };
            }
            return r;
        };
        a.signOut = async function () { lastUser = null; await metaDel("user"); return realSignOut.apply(null, arguments); };
        return c;
    };

    window.addEventListener("online", function () { badge(); flush(); });
    window.addEventListener("offline", function () { badge(); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) flush(); });
    setInterval(function () { if (online()) flush(); }, 30000);
    document.addEventListener("DOMContentLoaded", function () { badge(); setTimeout(flush, 3000); });
    window.smOfflineSyncNow = flush;
})();
