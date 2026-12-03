/* Loaded after script.js. Turns off subscriptions, staff accounts, fees and
   the report-generation allowance, and records every generated report instead. */
(function () {
    "use strict";

    /* ---- sign-in: everyone is a school owner, no subscription step ---- */
    window.loadStaffMembership = async function () { return { state: "owner" }; };
    window.attachStaffEvents = function () {};
    window.refreshStaffManagement = function () {};
    window.renderStaffManagement = function () {};
    window.initializeWhatsNewBadge = function () {};
    window.attachPaystackButtons = function () {};
    window.displaySubscriptionStatus = function () {};
    window.initializeCollapsibleSections = function () {};   /* every section is open on its own page */

    window.showApp = function () {
        if (authSection) authSection.style.display = "none";
        if (appSection) appSection.style.display = "block";
        document.body.classList.add("srg-in");
        if (window.srgRoute) window.srgRoute();
    };
    window.showSubscription = window.showApp;

    var originalShowLogin = window.showLogin;
    window.showLogin = function () {
        originalShowLogin();
        document.body.classList.remove("srg-in");
        if (window.srgRoute) window.srgRoute();
    };

    window.checkSubscription = async function () {
        currentSubscription = { plan: "unlimited", status: "active" };
        currentSubscriptionPlan = "unlimited";
        window.showApp();
    };

    /* ---- no report allowance ---- */
    window.getReportLimit = function () { return 1e9; };
    window.getPlanDisplayName = function () { return "No limits"; };
    window.getCarriedOverReports = function () { return 0; };
    window.getTotalAvailableReports = function () { return 1e9; };
    window.getReportsRemaining = function () { return 1e9; };
    window.canGenerateReports = function () { return true; };
    window.updateReportStatus = function () {};
    window.refreshReportsGeneratedFromServer = async function () {};
    window.verifyActiveSubscriptionForPublishing = async function () { return { valid: true }; };
    window.promptSubscriptionRequiredForPublishing = function () {};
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
