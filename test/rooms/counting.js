// What the specs know of the counting house (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const ORGANIZATION = {organizationPartyId: "BOSS_ACCT_ORG"},
    money = ({value}) => ec.l10n.formatCurrency(value, "USD")
;({
    // both open Aging, which stands with the reports
    elsewhere: ["apDue", "arDue"],
    readers: [
        ["finance.admin", ORGANIZATION],
        ["finance.admin", {...ORGANIZATION, part: "close"}],
        // an administrator, of whom Accounting asks no permission by name
        ["john.doe", ORGANIZATION]
    ],
    parts: {close: ["closeChecks", "periodEnd"]},
    shown: {arDue: money, apDue: money, closeChecks: ({rows}) => Array.from(rows).find(({state}) => state === "blocked").title},
    // Home, and the room with it, takes the credits past due off what is overdue, and Collections leaves them out
    cards: {arOverdue: {path: "Accounting/Home", title: "Receivables overdue", says: money}},
    uncompared: ["bankBalance", "batchesFailed", "periodEnd"],
    whole: "finance.admin",
    samples: {
        arOverdue: {value: 48250.5, unit: "money"},
        arDue: {value: 12000, unit: "money"},
        billsReview: {value: 6},
        billsHeld: {value: 2},
        apDue: {value: 9100, unit: "money"},
        bankBalance: {value: 88310, unit: "money"},
        unmatched: {value: 31},
        unposted: {value: 4},
        batchesFailed: {value: 1},
        closeChecks: {
            value: 6,
            of: 10,
            rows: ["clear", "clear", "blocked", "clear", "warning", "clear", "clear", "unavailable", "clear", "blocked"].map((state, at) => ({title: `Check ${at + 1}`, state})) // prettier-ignore
        },
        periodEnd: {value: 9, of: 31, unit: "days"}
    }
})
