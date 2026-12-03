/* Menu, workspace tiles and one-section-per-page navigation. */
(function () {
    "use strict";
    var app = document.getElementById("appSection");
    var main = app.querySelector("main");
    var bar = document.getElementById("srgPageBar");
    var barTitle = document.getElementById("srgPageTitle");
    var home = document.getElementById("srgWorkspaceHome");
    var tiles = document.getElementById("srgTiles");
    var menu = document.getElementById("srgMenu");
    var toggle = document.getElementById("srgMenuToggle");
    var OFF = "srg-page-off";

    /* Which elements make up each page (menu link target -> elements) */
    var PAGES = {
        "subjectManager": ["subjectManager"],
        "schoolInformationSection": ["schoolInformationSection"],
        "srg-step-0": ["srg-step-0"],
        "studentRosterSection": ["studentRosterSection"],
        "attendanceSection": ["attendanceSection"],
        "srg-step-1b": ["srg-step-1b"],
        "srg-step-1c": ["srg-step-1c"],
        "cumulativeSection": ["cumulativeSection", "reportOutput"],
        "autoCommentManager": ["autoCommentManager"],
        "promotionSection": ["promotionSection"],
        "srg-step-2": ["srg-step-2", "reportSection", "reportOutput"],
        "publishResultsSection": ["publishResultsSection"]
    };

    function buildTiles() {
        tiles.innerHTML = "";
        Array.prototype.forEach.call(menu.querySelectorAll(".srg-group-app a"), function (a) {
            var t = document.createElement("a");
            t.className = "srg-tile";
            t.href = a.getAttribute("href");
            t.textContent = a.textContent;
            tiles.appendChild(t);
        });
    }

    function currentId() {
        var h = location.hash.replace(/^#/, "");
        try { h = decodeURIComponent(h); } catch (e) {}
        return h;
    }

    function route() {
        if (!document.body.classList.contains("srg-in")) return;
        var id = currentId();
        var show = PAGES[id];
        var visible = {};
        (show || []).forEach(function (x) { visible[x] = true; });
        Array.prototype.forEach.call(main.children, function (child) {
            if (child === bar) return;
            var on = show ? !!visible[child.id] : child === home;
            if (child.id === "staffRoleBanner") on = false;
            child.classList.toggle(OFF, !on);
        });
        bar.classList.toggle(OFF, !show);
        if (show) {
            var link = menu.querySelector('a[href="#' + id + '"]');
            barTitle.textContent = link ? link.textContent : "";
        }
        window.scrollTo(0, 0);
    }
    window.srgRoute = route;

    function closeMenu() {
        menu.classList.remove("srg-open");
        toggle.setAttribute("aria-expanded", "false");
    }
    toggle.addEventListener("click", function () {
        var open = menu.classList.toggle("srg-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) closeMenu(); });

    /* The workspace link: logo/brand goes home */
    document.querySelector(".srg-brand").addEventListener("click", function () {
        if (document.body.classList.contains("srg-in")) {
            history.pushState(null, "", "#srg-workspace");
            route();
        }
    });
    bar.querySelector("a").setAttribute("href", "#srg-workspace");

    window.addEventListener("hashchange", route);
    buildTiles();
    route();
})();
