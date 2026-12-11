/* Loaded after script.js. Turns off staff accounts, fees and the report-count
   allowance, and records every generated report. Subscriptions are ON: a free
   week, then access only while the subscription has not expired. */
(function () {
    "use strict";

    /* ---- sign-in: everyone is a school owner, no subscription step ---- */
    window.loadStaffMembership = async function () { return { state: "owner" }; };
    window.attachStaffEvents = function () {};
    window.refreshStaffManagement = function () {};
    window.renderStaffManagement = function () {};
    window.initializeWhatsNewBadge = function () {};
    window.attachPaystackButtons = function () {};
    window.initializeCollapsibleSections = function () {};   /* every section is open on its own page */

    window.showApp = function () {
        if (authSection) authSection.style.display = "none";
        if (appSection) appSection.style.display = "block";
        document.body.classList.add("srg-in");
        if (window.srgRoute) window.srgRoute();
    };

    /* Subscription screen: shown when the free week has ended or access has
       expired. Access is renewed by contacting support, so this screen only
       shows the contact details (script.js fills in the message). */
    var originalShowSubscription = window.showSubscription;
    window.showSubscription = function () {
        originalShowSubscription();
        document.body.classList.remove("srg-in");

        var box = document.getElementById("subscriptionPlans");
        if (box && !document.getElementById("subscriptionSignOut")) {
            var out = document.createElement("button");
            out.id = "subscriptionSignOut";
            out.type = "button";
            out.textContent = "Sign out";
            out.style.marginTop = "16px";
            out.addEventListener("click", async function () {
                try { await supabaseClient.auth.signOut(); } catch (e) {}
                window.location.reload();
            });
            box.appendChild(out);
        }
        if (box && box.scrollIntoView) box.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    var originalShowLogin = window.showLogin;
    window.showLogin = function () {
        originalShowLogin();
        document.body.classList.remove("srg-in");
        if (window.srgRoute) window.srgRoute();
    };

    /* checkSubscription is NOT overridden: script.js checks the subscriptions table. */

    /* ---- no report allowance ---- */
    window.getReportLimit = function () { return 1e9; };
    window.getPlanDisplayName = function () { return "No limits"; };
    window.getCarriedOverReports = function () { return 0; };
    window.getTotalAvailableReports = function () { return 1e9; };
    window.getReportsRemaining = function () { return 1e9; };
    var EXPIRED_MESSAGE =
        "Your subscription has expired.\n\nPlease contact support to renew: 07030477086 (call or WhatsApp).";

    function subscriptionHasExpired() {
        var s = window.currentSubscription || (typeof currentSubscription !== "undefined" ? currentSubscription : null);
        if (!s || !s.expires_at) return false;
        var t = new Date(s.expires_at).getTime();
        return isFinite(t) && t <= Date.now();
    }

    window.canGenerateReports = function () {
        if (subscriptionHasExpired()) {
            alert(EXPIRED_MESSAGE);
            if (typeof checkLogin === "function") checkLogin();
            return false;
        }
        return true;
    };

    /* If the subscription runs out while someone has the app open, lock it. */
    setInterval(function () {
        if (document.body.classList.contains("srg-in") && subscriptionHasExpired()) {
            if (typeof checkLogin === "function") checkLogin();
        }
    }, 60000);
    window.updateReportStatus = function () {};
    window.refreshReportsGeneratedFromServer = async function () {};
    /* verifyActiveSubscriptionForPublishing is NOT overridden: publishing needs an active subscription. */
    window.promptSubscriptionRequiredForPublishing = function () {
        if (typeof setPublishStatus === "function") {
            setPublishStatus("❌ Your subscription has expired. Contact support to renew: 07030477086", true);
        }
        alert(EXPIRED_MESSAGE);
    };
    window.incrementReportCount = async function (amount) {
        reportsGenerated += Number(amount) || 0;   /* just a counter for this visit */
        return true;
    };

    /* ---- keep the information of every generated report ---- */
    window.logReportGenerated = async function (student) {
        try {
            if (!currentUserId || !student) return;
            var avg = null;
            try {
                if (student["Term"] !== "Cumulative" && typeof calculateStudentAverage === "function") {
                    var v = Number(calculateStudentAverage(student));
                    if (isFinite(v)) avg = Math.round(v * 100) / 100;
                }
            } catch (e) {}
            var res = await supabaseClient.from("generated_reports").upsert({
                owner_user_id: currentUserId,
                website_id: WEBSITE_ID,
                admission_no: String(student["Admission No"] || "").trim(),
                student_name: String(student["Student Name"] || "").trim(),
                class_name: String(student["Class"] || "").trim(),
                session: String(student["Session"] || "").trim(),
                term: String(student["Term"] || "").trim(),
                average: avg,
                generated_at: new Date().toISOString()
            }, { onConflict: "owner_user_id,website_id,admission_no,student_name,session,term" });
            if (res.error) console.error("Could not record generated report:", res.error);
        } catch (error) {
            console.error("Could not record generated report:", error);
        }
    };
})();
