import type { HighCourt } from "../@types/court.js";

/**
 * Every High Court on eCourts, with the .env keys of its benches' cause-list pages.
 * The URLs live in automation/.env (and, prefixed with VITE_, in frontend/.env).
 */
export const highCourts: HighCourt[] = [
    {
        id: 1,
        name: "Andhra Pradesh High Court",
        benchEnvKeys: [
            "ANDHRA_PRADESH_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
    },
    {
        id: 2,
        name: "Telangana High Court",
        benchEnvKeys: [
            "TELANGANA_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
    },
    {
        id: 3,
        name: "Madras High Court",
        benchEnvKeys: [
            "MADRAS_HIGH_COURT_PRINCIPAL_BENCH_ENTIRE_CAUSE_LIST_API_URL",
            "MADRAS_HIGH_COURT_MADURAI_BENCH_ENTIRE_CAUSE_LIST_API_URL",
        ],
    },
    {
        id: 4,
        name: "Karnataka High Court",
        benchEnvKeys: [
            "KARNATAKA_HIGH_COURT_PRINCIPAL_BENCH_BENGALURU_CAUSE_LIST_API_URL",
            "KARNATAKA_HIGH_COURT_BENCH_AT_DHARWAD_CAUSE_LIST_API_URL",
            "KARNATAKA_HIGH_COURT_BENCH_AT_KALBURGI_CAUSE_LIST_API_URL",
        ],
    },
    {
        id: 5,
        name: "Allahabad High Court",
        benchEnvKeys: [
            "ALLAHABAD_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
    },
    {
        id: 6,
        name: "Kerala High Court",
        benchEnvKeys: [
            "KERALA_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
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
    },
    {
        id: 9,
        name: "Chhattisgarh High Court",
        benchEnvKeys: [
            "CHATTISGARDH_HIGH_COURT_ENTIRE_CAUSE_LIST_API_URL",
        ],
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
    },
    {
        id: 11,
        name: "Gujarat High Court",
        benchEnvKeys: [
            "ECOURTS_GUJARAT_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 12,
        name: "Himachal Pradesh High Court",
        benchEnvKeys: [
            "ECOURTS_HIMACHAL_PRADESH_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 13,
        name: "Jammu & Kashmir and Ladakh High Court",
        benchEnvKeys: [
            "ECOURTS_JAMMU_KASHMIR_JAMMU_CAUSE_LIST_URL",
            "ECOURTS_JAMMU_KASHMIR_SRINAGAR_CAUSE_LIST_URL",
            "ECOURTS_JAMMU_KASHMIR_LADAKH_CAUSE_LIST_URL",
        ],
    },
    {
        id: 14,
        name: "Jharkhand High Court",
        benchEnvKeys: [
            "ECOURTS_JHARKHAND_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 15,
        name: "Manipur High Court",
        benchEnvKeys: [
            "ECOURTS_MANIPUR_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 16,
        name: "Meghalaya High Court",
        benchEnvKeys: [
            "ECOURTS_MEGHALAYA_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 17,
        name: "Orissa High Court",
        benchEnvKeys: [
            "ECOURTS_ORISSA_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 18,
        name: "Patna High Court",
        benchEnvKeys: [
            "ECOURTS_PATNA_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
    {
        id: 19,
        name: "Rajasthan High Court",
        benchEnvKeys: [
            "ECOURTS_RAJASTHAN_JAIPUR_CAUSE_LIST_URL",
            "ECOURTS_RAJASTHAN_JODHPUR_CAUSE_LIST_URL",
        ],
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
    },
    {
        id: 22,
        name: "Uttarakhand High Court",
        benchEnvKeys: [
            "ECOURTS_UTTARAKHAND_PRINCIPAL_CAUSE_LIST_URL",
        ],
    },
];
