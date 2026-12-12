import type { SeedCourt } from "../types.js";

/**
 * Every High Court and its links: the data that used to be split across both .env files,
 * high-courts.ts and state-courts.ts. Seeded into high_courts + benches; after that the
 * database is the source of truth (change links through the API, not here).
 * Display board and roster links were checked on 2026-12-03.
 */
export const seedCourts: SeedCourt[] = [
  {
    id: 1,
    name: "Andhra Pradesh High Court",
    stateCodes: ["ap"],
    // Start from the menu: the deep link (searchtypeinput.action) only works mid-session.
    websiteCauseListUrl: "https://aphc.gov.in/Hcdbs/search.jsp",
    displayBoard: { url: "https://aphc.gov.in/Hcdbs/displayboard.jsp" },
    roster: { url: "https://aphc.gov.in/Hcdbs/upload/roster.pdf", note: "PDF" },
    caseStatusUrl: "https://digi-courts.aphc.ap.gov.in/csis_ap/",
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=2&dist_cd=1&court_code=1&stateNm=Andhra%20Pradesh",
        backup: { site: "andhra", siteUrl: "https://aphc.gov.in/Hcdbs/search.jsp" },
      },
    ],
  },
  {
    id: 2,
    name: "Telangana High Court",
    stateCodes: ["tg"],
    // Start here: the deep link (caseCauseList) says "Session Expired" until a date is picked.
    websiteCauseListUrl: "https://causelist.tshc.gov.in/causelist/cause-list",
    caseStatusUrl: "https://csis.tshc.gov.in/",
    displayBoard: { url: "https://displayboard.tshc.gov.in/hcdbs/displayall" },
    roster: { url: "https://tg.tshc.gov.in/processBodySetionTypes?id=197" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=29&dist_cd=1&court_code=1&stateNm=Telangana",
      },
    ],
  },
  {
    id: 3,
    name: "Madras High Court",
    stateCodes: ["py", "tn"],
    websiteCauseListUrl: "https://hcmadras.tn.gov.in/cause_list_mhc.php",
    displayBoard: { url: "https://hcmadras.tn.gov.in/display_board_mdu.php", note: "Madurai Bench display board" },
    roster: { url: "https://hcmadras.tn.gov.in/sitting_arrangements.php", note: "Sitting arrangements" },
    caseStatusUrl: "https://hcmadras.tn.gov.in/case_status_mas.php",
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=10&dist_cd=1&court_code=1&stateNm=Madras",
        backup: { site: "clists", siteUrl: "https://mhc.tn.gov.in/judis/clists/clists-madras/index.php" },
      },
      {
        name: "Madurai Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=10&dist_cd=1&court_code=2&stateNm=Madras",
        backup: { site: "clists", siteUrl: "https://mhc.tn.gov.in/judis/clists/clists-madurai/index.php" },
      },
    ],
  },
  {
    id: 4,
    name: "Karnataka High Court",
    stateCodes: ["ka"],
    websiteCauseListUrl: "https://karnatakajudiciary.kar.nic.in/cause_list.php",
    caseStatusUrl: "https://judiciary.karnataka.gov.in/casemenu.php",
    displayBoard: { url: "https://judiciary.karnataka.gov.in/display_board_bench.php" },
    roster: { url: "https://judiciary.karnataka.gov.in/comm_notify.php?p=18&stateNM=" },
    benches: [
      {
        name: "Principal Bench, Bengaluru",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=3&dist_cd=1&court_code=1&stateNm=Karnataka",
        backup: {
          site: "karnataka",
          siteUrl: "https://judiciary.karnataka.gov.in/entire_causelist.php",
          siteCode: "blr",
        },
      },
      {
        name: "Dharwad Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=3&dist_cd=1&court_code=2&stateNm=Karnataka",
        backup: {
          site: "karnataka",
          siteUrl: "https://judiciary.karnataka.gov.in/entire_causelist.php",
          siteCode: "dwd",
        },
      },
      {
        name: "Kalaburagi Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=3&dist_cd=1&court_code=3&stateNm=Karnataka",
        backup: {
          site: "karnataka",
          siteUrl: "https://judiciary.karnataka.gov.in/entire_causelist.php",
          siteCode: "klb",
        },
      },
    ],
  },
  {
    id: 5,
    name: "Allahabad High Court",
    stateCodes: ["up"],
    websiteCauseListUrl: "https://www.allahabadhighcourt.in/apps/status_ccms/index.php/causelist",
    displayBoard: { url: "https://courtview2.allahabadhighcourt.in/" },
    roster: { url: "https://www.allahabadhighcourt.in/calendar/itemWiseList.jsp?group=11" },
    caseStatusUrl: "https://www.allahabadhighcourt.in/apps/status_ccms/",
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=13&dist_cd=1&court_code=1&stateNm=Uttar%20Pradesh",
      },
    ],
  },
  {
    id: 6,
    name: "Kerala High Court",
    stateCodes: ["kl", "ld"],
    websiteCauseListUrl: "https://hckinfo.keralacourts.in/digicourt/Casedetailssearch/Advocatesearch",
    caseStatusUrl: "https://hckinfo.keralacourts.in/digicourt/Casedetailssearch/Statuscasenovoice",
    displayBoard: { url: "https://ecourt.keralacourts.in/digicourt/Courtdisplay/smarttvdat" },
    roster: { url: "https://highcourt.kerala.gov.in/", note: "Court home page — the roster is not linked directly" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=4&dist_cd=1&court_code=1&stateNm=Kerala",
        backup: {
          site: "kerala",
          siteUrl: "https://hckinfo.keralacourts.in/digicourt/Casedetailssearch/viewCauselist",
        },
      },
    ],
  },
  {
    id: 7,
    name: "Bombay High Court",
    stateCodes: ["dd", "dn", "ga", "mh"],
    websiteCauseListUrl: "https://bombayhighcourt.gov.in/bhc/causelistFinal",
    caseStatusUrl: "https://bombayhighcourt.gov.in/bhc/casestatus/casenumber",
    displayBoard: { url: "https://bombayhighcourt.gov.in/bhc/displayboard" },
    roster: { url: "https://bombayhighcourt.gov.in/bhc/sitting-list", note: "Sitting list" },
    benches: [
      {
        name: "Appellate Side",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=1&stateNm=Bombay",
        backup: { site: "bombay", siteUrl: "https://bombayhighcourt.gov.in/bhc/causelistFinal" },
      },
      {
        name: "Original Side",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=2&stateNm=Bombay",
        backup: { site: "bombay", siteUrl: "https://bombayhighcourt.gov.in/bhc/causelistFinal" },
      },
      {
        name: "Aurangabad Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=3&stateNm=Bombay",
      },
      {
        name: "Nagpur Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=4&stateNm=Bombay",
      },
      {
        name: "Goa Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=5&stateNm=Bombay",
      },
      {
        name: "Special Court",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=6&stateNm=Bombay.",
      },
      {
        name: "Kolhapur Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=1&dist_cd=1&court_code=7&stateNm=Bombay",
      },
    ],
  },
  {
    id: 8,
    name: "Calcutta High Court",
    stateCodes: ["an", "wb"],
    websiteCauseListUrl: "https://www.calcuttahighcourt.gov.in/Cause-Lists",
    displayBoard: { url: "https://display.calcuttahighcourt.gov.in/" },
    roster: { url: "https://www.calcuttahighcourt.gov.in/Notices/roster" },
    benches: [
      {
        name: "Original Side",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=16&dist_cd=1&court_code=1&stateNm=Calcutta",
      },
      {
        name: "Circuit Bench, Jalpaiguri",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=16&dist_cd=1&court_code=2&stateNm=Calcutta",
      },
      {
        name: "Appellate Side",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=16&dist_cd=1&court_code=3&stateNm=Calcutta",
      },
      {
        name: "Circuit Bench, Port Blair",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=16&dist_cd=1&court_code=4&stateNm=Calcutta",
      },
    ],
  },
  {
    id: 9,
    name: "Chhattisgarh High Court",
    stateCodes: ["ct"],
    websiteCauseListUrl: "https://highcourt.cg.gov.in/clists/index.php",
    displayBoard: { url: "https://highcourt.cg.gov.in/hcbspcourtview/court1.php" },
    roster: { url: "https://highcourt.cg.gov.in/noti/roster.php" },
    caseStatusUrl: "https://highcourt.cg.gov.in/hcbilaspurweb/case_status_new.php",
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=18&dist_cd=1&court_code=1&stateNm=Chhattisgarh",
        backup: { site: "clists", siteUrl: "https://highcourt.cg.gov.in/clists/index.php" },
      },
    ],
  },
  {
    id: 10,
    name: "Gauhati High Court",
    stateCodes: ["ar", "as", "mz", "nl"],
    websiteCauseListUrl: "https://ghconline.gov.in/index.php/consolidated-cause-list/",
    displayBoard: { url: "https://ghcservices.assam.gov.in/ghc_display/index.php" },
    caseStatusUrl: "https://ghcservices.assam.gov.in/casestatus/",
    benches: [
      {
        name: "Principal Seat, Guwahati",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=6&dist_cd=1&court_code=1&stateNm=Assam",
        backup: { site: "gauhati", siteUrl: "https://ghconline.gov.in/index.php/consolidated-cause-list/" },
      },
      {
        name: "Kohima Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=6&dist_cd=1&court_code=2&stateNm=Assam",
      },
      {
        name: "Aizawl Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=6&dist_cd=1&court_code=3&stateNm=Assam",
      },
      {
        name: "Itanagar Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=6&dist_cd=1&court_code=4&stateNm=Assam",
      },
    ],
  },
  {
    id: 11,
    name: "Gujarat High Court",
    stateCodes: ["gj"],
    websiteCauseListUrl: "https://gujarathighcourt.nic.in/causelist",
    caseStatusUrl: "https://gujarathc-casestatus.nic.in/gujarathc/",
    displayBoard: { url: "https://gujarathighcourt.nic.in/boarddisplay" },
    roster: { url: "https://gujarathighcourt.nic.in/dailynotices", note: "Published among the daily notices" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=17&dist_cd=1&court_code=1&stateNm=Gujarat",
      },
    ],
  },
  {
    id: 12,
    name: "Himachal Pradesh High Court",
    stateCodes: ["hp"],
    websiteCauseListUrl: "https://highcourt.hp.gov.in/causelist/netbd.php",
    displayBoard: { url: "https://highcourt.hp.gov.in/websitedisplay/hcscreen.php" },
    roster: { url: "https://highcourt.hp.gov.in/", note: "Court home page — the roster is not linked directly" },
    caseStatusUrl: "https://highcourt.hp.gov.in/",
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=5&dist_cd=1&court_code=1&stateNm=Himachal%20Pradesh",
      },
    ],
  },
  {
    id: 13,
    name: "Jammu & Kashmir and Ladakh High Court",
    stateCodes: ["jk"],
    websiteCauseListUrl: "https://jkhighcourt.nic.in/causelistj.php",
    displayBoard: { url: "http://jkhc.gov.in/dis" },
    roster: { url: "https://jkhighcourt.nic.in/roster_curr.php" },
    benches: [
      {
        name: "Jammu Wing",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=12&dist_cd=1&court_code=1&stateNm=Jammu%20and%20Kashmir%20and%20Ladakh",
        backup: { site: "dated-pdfs", siteUrl: "https://jkhighcourt.nic.in/causelistj.php" },
      },
      {
        name: "Srinagar Wing",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=12&dist_cd=1&court_code=2&stateNm=Jammu%20and%20Kashmir%20and%20Ladakh",
        backup: { site: "dated-pdfs", siteUrl: "https://jkhighcourt.nic.in/causelistk.php" },
      },
      {
        name: "Ladakh",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=12&dist_cd=1&court_code=3&stateNm=Jammu",
        backup: { site: "dated-pdfs", siteUrl: "https://jkhighcourt.nic.in/causelistl.php" },
      },
    ],
  },
  {
    id: 14,
    name: "Jharkhand High Court",
    stateCodes: ["jh"],
    websiteCauseListUrl: null,
    displayBoard: { url: "https://jharkhandhighcourt.nic.in/dpboard" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=7&dist_cd=1&court_code=1&stateNm=Jharkhand",
        backup: { site: "dated-pdfs", siteUrl: "https://jharkhandhighcourt.nic.in/entire_causelist" },
      },
    ],
  },
  {
    id: 15,
    name: "Manipur High Court",
    stateCodes: ["mn"],
    websiteCauseListUrl: null,
    displayBoard: { url: "https://displayboard.hcmdigital.in/" },
    roster: { url: "https://hcmimphal.nic.in/Documents/notification%20for%20roster.pdf", note: "PDF" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=25&dist_cd=1&court_code=1&stateNm=Manipur",
        backup: { site: "manipur", siteUrl: "https://hcmimphal.nic.in/causelist.html" },
      },
    ],
  },
  {
    id: 16,
    name: "Meghalaya High Court",
    stateCodes: ["ml"],
    websiteCauseListUrl: "https://meghalayahighcourt.nic.in/causelist",
    caseStatusUrl: "https://meghalayahighcourt.nic.in/case-status",
    displayBoard: { url: "https://meghalayahighcourt.nic.in/dboard" },
    roster: { url: "https://meghalayahighcourt.nic.in/constitution-of-bench", note: "Constitution of benches" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=21&dist_cd=1&court_code=1&stateNm=Meghalaya",
      },
    ],
  },
  {
    id: 17,
    name: "Orissa High Court",
    stateCodes: ["or"],
    websiteCauseListUrl: null,
    displayBoard: { url: "http://www.ohcdb.in/" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=11&dist_cd=1&court_code=1&stateNm=Odisha",
        backup: { site: "odisha", siteUrl: "https://www.orissahighcourt.nic.in/cause-list/" },
      },
    ],
  },
  {
    id: 18,
    name: "Patna High Court",
    stateCodes: ["br"],
    websiteCauseListUrl: null,
    displayBoard: { url: "https://patnahighcourt.gov.in/online_display_board" },
    roster: { url: "https://patnahighcourt.gov.in/Constitutions_of_benches", note: "Constitution of benches" },
    caseStatusUrl: "https://patnahighcourt.gov.in/casesearch/main_case_no",
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=8&dist_cd=1&court_code=1&stateNm=Patna",
      },
    ],
  },
  {
    id: 19,
    name: "Rajasthan High Court",
    stateCodes: ["rj"],
    websiteCauseListUrl: null,
    displayBoard: { url: "https://hcraj.nic.in/displayboard/jodhpur.php", note: "Jodhpur (principal seat)" },
    roster: { url: "https://hcraj.nic.in/hcraj/rosterJodhpur.php", note: "Jodhpur (principal seat)" },
    caseStatusUrl: "https://hcraj.nic.in/cishcraj-jdp/",
    benches: [
      {
        name: "Jaipur Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=9&dist_cd=1&court_code=1&stateNm=Rajasthan",
      },
      {
        name: "Principal Seat, Jodhpur",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=9&dist_cd=1&court_code=2&stateNm=Rajasthan",
        // eCourts lists Jodhpur's PDFs but answers "CauseList is not available" for them (also on
        // eCourts' own site, Dec 2026); the court's site serves the same lists.
        fallbackCauseListUrl: "https://hcraj.nic.in/quick-causelist-jdp/",
      },
    ],
  },
  {
    id: 20,
    name: "Sikkim High Court",
    stateCodes: ["sk"],
    websiteCauseListUrl: null,
    caseStatusUrl: "https://hcs.gov.in/hcs/hcourt/hg_case_search",
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=24&dist_cd=1&court_code=1&stateNm=Sikkim",
        backup: { site: "sikkim", siteUrl: "https://hcs.gov.in/hcs/cause-list" },
      },
    ],
  },
  {
    id: 21,
    name: "Tripura High Court",
    stateCodes: ["tr"],
    websiteCauseListUrl: null,
    displayBoard: { url: "http://www.hctripura.in/thc_display/web/" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=20&dist_cd=1&court_code=1&stateNm=Tripura",
      },
    ],
  },
  {
    id: 22,
    name: "Uttarakhand High Court",
    stateCodes: ["ut"],
    websiteCauseListUrl: null,
    displayBoard: { url: "https://ehcr.uk.gov.in/displayboard.php" },
    roster: { url: "https://highcourtofuttarakhand.gov.in/roster-of-benches/" },
    benches: [
      {
        name: "Principal Bench",
        ecourtsUrl:
          "https://hcservices.ecourts.gov.in/ecourtindiaHC/cases/highcourt_causelist.php?state_cd=15&dist_cd=1&court_code=1&stateNm=Uttarakhand",
        backup: { site: "uttarakhand", siteUrl: "https://ehcr.uk.gov.in/uk_causelist/view_causelist.php" },
      },
    ],
  },
  {
    id: 23,
    name: "Delhi High Court",
    stateCodes: ["dl"],
    // The "PDF Cause List" page: the "Online Cause List" needs a validation code.
    websiteCauseListUrl: "https://delhihighcourt.nic.in/web/cause-lists/cause-list",
    displayBoard: { url: "https://delhihighcourt.nic.in/app/physical-display-board" },
    roster: { url: "https://delhihighcourt.nic.in/web/judges-roster" },
    // Not on eCourts: cause lists and case status are read from the court's own site (official-sites/delhi).
    benches: [
      { name: "Delhi High Court", site: "delhi", siteUrl: "https://delhihighcourt.nic.in/web/cause-lists/cause-list" },
    ],
  },
  {
    id: 24,
    name: "Madhya Pradesh High Court",
    stateCodes: ["mp"],
    websiteCauseListUrl: "https://mphc.gov.in/causelist",
    displayBoard: { url: "https://mphc.gov.in/display-board" },
    roster: { url: "https://mphc.gov.in/judges-roster" },
    // Not on eCourts: read from the court's own site (official-sites/mp); siteCode is its branch number.
    benches: [
      { name: "Jabalpur", site: "mp", siteUrl: "https://mphc.gov.in/causelist", siteCode: "1" },
      { name: "Indore", site: "mp", siteUrl: "https://mphc.gov.in/causelist", siteCode: "2" },
      { name: "Gwalior", site: "mp", siteUrl: "https://mphc.gov.in/causelist", siteCode: "3" },
    ],
  },
  {
    id: 25,
    name: "Punjab & Haryana High Court",
    stateCodes: ["ch", "hr", "pb"],
    websiteCauseListUrl: null,
    caseStatusUrl: "https://new.phhc.gov.in/case-status/case-no",
    displayBoard: { url: "https://new.phhc.gov.in/display-board" },
    roster: { url: "https://highcourtchd.gov.in/?mod=roster" },
    // Not on eCourts, and its site refuses requests from cloud servers (HTTP 403 from Vercel):
    // not read from the app until the backend runs from an address the site accepts.
    benches: [],
  },
  {
    id: 26,
    name: "Supreme Court of India",
    // Not on the map: it has its own tab on the home page.
    stateCodes: [],
    websiteCauseListUrl: "https://www.sci.gov.in/cause-list/",
    caseStatusUrl: "https://www.sci.gov.in/case-status-case-no/",
    displayBoard: {
      url: "https://cdb.sci.gov.in/",
      note: "Second board: https://wdb.sci.gov.in/display_original.php",
    },
    roster: { url: "https://www.sci.gov.in/judges-roster-2/" },
    // Not on eCourts: read from the court's own site (official-sites/supreme-court).
    benches: [{ name: "Supreme Court", site: "supreme-court", siteUrl: "https://www.sci.gov.in/cause-list/" }],
  },
];
