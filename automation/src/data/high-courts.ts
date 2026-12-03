import type { HighCourt } from "../@types/court.js";

/**
 * Every High Court on eCourts, with the .env keys of its benches' cause-list pages.
 * The cause-list URLs live in automation/.env (and, prefixed with VITE_, in frontend/.env).
 * Display board and roster links were checked on 2026-12-03; a missing one means the court
 * publishes none that could be found.
 */
export const highCourts: HighCourt[] = [
    {
        id: 1,
        name: "Andhra Pradesh High Court",
        benchEnvKeys: [
            "ANDHRA_PRADESH_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://aphc.gov.in/Hcdbs/displayboard.jsp" },
        roster: { url: "https://aphc.gov.in/Hcdbs/upload/roster.pdf", note: "PDF" },
    },
    {
        id: 2,
        name: "Telangana High Court",
        benchEnvKeys: [
            "TELANGANA_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://displayboard.tshc.gov.in/hcdbs/displayall" },
        roster: { url: "https://tg.tshc.gov.in/processBodySetionTypes?id=197" },
    },
    {
        id: 3,
        name: "Madras High Court",
        benchEnvKeys: [
            "MADRAS_HIGH_COURT_PRINCIPAL_BENCH_ENTIRE_CAUSE_LIST_API_URL",
            "MADRAS_HIGH_COURT_MADURAI_BENCH_ENTIRE_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://hcmadras.tn.gov.in/display_board_mdu.php", note: "Madurai Bench display board" },
        roster: { url: "https://hcmadras.tn.gov.in/sitting_arrangements.php", note: "Sitting arrangements" },
    },
    {
        id: 4,
        name: "Karnataka High Court",
        benchEnvKeys: [
            "KARNATAKA_HIGH_COURT_PRINCIPAL_BENCH_BENGALURU_CAUSE_LIST_API_URL",
            "KARNATAKA_HIGH_COURT_BENCH_AT_DHARWAD_CAUSE_LIST_API_URL",
            "KARNATAKA_HIGH_COURT_BENCH_AT_KALBURGI_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://judiciary.karnataka.gov.in/display_board_bench.php" },
        roster: { url: "https://judiciary.karnataka.gov.in/comm_notify.php?p=18&stateNM=" },
    },
    {
        id: 5,
        name: "Allahabad High Court",
        benchEnvKeys: [
            "ALLAHABAD_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://courtview2.allahabadhighcourt.in/" },
        roster: { url: "https://www.allahabadhighcourt.in/calendar/itemWiseList.jsp?group=11" },
    },
    {
        id: 6,
        name: "Kerala High Court",
        benchEnvKeys: [
            "KERALA_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://ecourt.keralacourts.in/digicourt/Courtdisplay/smarttvdat" },
        roster: { url: "https://highcourt.kerala.gov.in/", note: "Court home page — the roster is not linked directly" },
    },
    {
        id: 7,
        name: "Bombay High Court",
        benchEnvKeys: [
            "BOMBAY_HIGH_COURT_APPEAL_SIDE_CAUSE_LIST_API_URL",
            "BOMBAY_HIGH_COURT_ORIGINAL_SIDE_CAUSE_LIST_API_URL",
            "BOMBAY_HIGH_COURT_BENCH_AT_AURANGABAD_CAUSE_LIST_API_URL",
            "BOMBAY_HIGH_COURT_BENCH_AT_NAGPUR_CAUSE_LIST_API_URL",
            "BOMBAY_HIGH_COURT_BENCH_AT_GOA_CAUSE_LIST_API_URL",
            "BOMBAY_HIGH_COURT_SPECIAL_COURT_CAUSE_LIST_API_URL",
            "BOMBAY_HIGH_COURT_KOLHAPUR_BENCH_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://bombayhighcourt.gov.in/bhc/displayboard" },
        roster: { url: "https://bombayhighcourt.gov.in/bhc/sitting-list", note: "Sitting list" },
    },
    {
        id: 8,
        name: "Calcutta High Court",
        benchEnvKeys: [
            "CALCUTTA_HIGH_COURT_ORIGINAL_SIDE_CAUSE_LIST_API_URL",
            "CALCUTTA_HIGH_COURT_CIRCUIT_BENCH_AT_JALPURI_CAUSE_LIST_API_URL",
            "CALCUTTA_HIGH_COURT_APPEALIANT_SIDE_CAUSE_LIST_API_URL",
            "CALCUTTA_HIGH_COURT_BENCH_AT_PORT_BIHAR_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://display.calcuttahighcourt.gov.in/" },
        roster: { url: "https://www.calcuttahighcourt.gov.in/Notices/roster" },
    },
    {
        id: 9,
        name: "Chhattisgarh High Court",
        benchEnvKeys: [
            "CHATTISGARDH_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
        displayBoard: { url: "https://highcourt.cg.gov.in/hcbspcourtview/court1.php" },
        roster: { url: "https://highcourt.cg.gov.in/noti/roster.php" },
    },
    {
        id: 10,
        name: "Gauhati High Court",
        benchEnvKeys: [
            "ECOURTS_GAUHATI_GUWAHATI_CAUSE_LIST_URL",
            "ECOURTS_GAUHATI_KOHIMA_CAUSE_LIST_URL",
            "ECOURTS_GAUHATI_AIZAWL_CAUSE_LIST_URL",
            "ECOURTS_GAUHATI_ITANAGAR_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://ghcservices.assam.gov.in/ghc_display/index.php" },
    },
    {
        id: 11,
        name: "Gujarat High Court",
        benchEnvKeys: [
            "ECOURTS_GUJARAT_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://gujarathighcourt.nic.in/boarddisplay" },
        roster: { url: "https://gujarathighcourt.nic.in/dailynotices", note: "Published among the daily notices" },
    },
    {
        id: 12,
        name: "Himachal Pradesh High Court",
        benchEnvKeys: [
            "ECOURTS_HIMACHAL_PRADESH_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://highcourt.hp.gov.in/websitedisplay/hcscreen.php" },
        roster: { url: "https://highcourt.hp.gov.in/", note: "Court home page — the roster is not linked directly" },
    },
    {
        id: 13,
        name: "Jammu & Kashmir and Ladakh High Court",
        benchEnvKeys: [
            "ECOURTS_JAMMU_KASHMIR_JAMMU_CAUSE_LIST_URL",
            "ECOURTS_JAMMU_KASHMIR_SRINAGAR_CAUSE_LIST_URL",
            "ECOURTS_JAMMU_KASHMIR_LADAKH_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "http://jkhc.gov.in/dis" },
        roster: { url: "https://jkhighcourt.nic.in/roster_curr.php" },
    },
    {
        id: 14,
        name: "Jharkhand High Court",
        benchEnvKeys: [
            "ECOURTS_JHARKHAND_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://jharkhandhighcourt.nic.in/dpboard" },
    },
    {
        id: 15,
        name: "Manipur High Court",
        benchEnvKeys: [
            "ECOURTS_MANIPUR_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://displayboard.hcmdigital.in/" },
        roster: { url: "https://hcmimphal.nic.in/Documents/notification%20for%20roster.pdf", note: "PDF" },
    },
    {
        id: 16,
        name: "Meghalaya High Court",
        benchEnvKeys: [
            "ECOURTS_MEGHALAYA_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://meghalayahighcourt.nic.in/dboard" },
        roster: { url: "https://meghalayahighcourt.nic.in/constitution-of-bench", note: "Constitution of benches" },
    },
    {
        id: 17,
        name: "Orissa High Court",
        benchEnvKeys: [
            "ECOURTS_ORISSA_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "http://www.ohcdb.in/" },
    },
    {
        id: 18,
        name: "Patna High Court",
        benchEnvKeys: [
            "ECOURTS_PATNA_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://patnahighcourt.gov.in/online_display_board" },
        roster: { url: "https://patnahighcourt.gov.in/Constitutions_of_benches", note: "Constitution of benches" },
    },
    {
        id: 19,
        name: "Rajasthan High Court",
        benchEnvKeys: [
            "ECOURTS_RAJASTHAN_JAIPUR_CAUSE_LIST_URL",
            "ECOURTS_RAJASTHAN_JODHPUR_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://hcraj.nic.in/displayboard/jodhpur.php", note: "Jodhpur (principal seat)" },
        roster: { url: "https://hcraj.nic.in/hcraj/rosterJodhpur.php", note: "Jodhpur (principal seat)" },
    },
    {
        id: 20,
        name: "Sikkim High Court",
        benchEnvKeys: [
            "ECOURTS_SIKKIM_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 21,
        name: "Tripura High Court",
        benchEnvKeys: [
            "ECOURTS_TRIPURA_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "http://www.hctripura.in/thc_display/web/" },
    },
    {
        id: 22,
        name: "Uttarakhand High Court",
        benchEnvKeys: [
            "ECOURTS_UTTARAKHAND_PRINCIPAL_CAUSE_LIST_URL",
        ],
        displayBoard: { url: "https://ehcr.uk.gov.in/displayboard.php" },
        roster: { url: "https://highcourtofuttarakhand.gov.in/roster-of-benches/" },
    },
    {
        id: 23,
        name: "Delhi High Court",
        // No eCourts cause-list link yet: display board and roster only.
        benchEnvKeys: [],
        displayBoard: { url: "https://delhihighcourt.nic.in/app/physical-display-board" },
        roster: { url: "https://delhihighcourt.nic.in/web/judges-roster" },
    },
    {
        id: 24,
        name: "Madhya Pradesh High Court",
        // No eCourts cause-list link yet: display board and roster only.
        benchEnvKeys: [],
        displayBoard: { url: "https://mphc.gov.in/display-board" },
        roster: { url: "https://mphc.gov.in/judges-roster" },
    },
    {
        id: 25,
        name: "Punjab & Haryana High Court",
        // No eCourts cause-list link yet: display board and roster only.
        benchEnvKeys: [],
        displayBoard: { url: "https://new.phhc.gov.in/display-board" },
        roster: { url: "https://highcourtchd.gov.in/?mod=roster" },
    },
];
