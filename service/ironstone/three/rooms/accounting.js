/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// The counting house: what its stations read of one organization, and what each of them says. How such a file is made is in RoomSources.js.

const {probe, kept, L, say, shared, inOrganization, counting} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)
const {has} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const DAY = 86400000

/** Of which permissions one is needed to read what: for all of Accounting's, or for the one side. */
const READS = Object.fromEntries(
    Object.entries({receivables: "RECEIVABLE_VIEW", payables: "PAYABLE_VIEW", bank: "BANK_RECONCILE"}).map(([what, one]) => [
        what,
        ["ACCOUNTING_VIEW", "ACCOUNTING_ADMIN", one]
    ])
)
/** Accounting's own Home for the organization, asked once for all the stations: it goes through every open invoice. */
const homeOf = ({organizationPartyId}, isAnew) =>
    shared(
        "accounting.summary",
        300,
        () => {
            const {summary, workSources} = probe("ironstone.accounting.HomeServices.get#Summary", {organizationPartyId})
            return {summary, work: Object.fromEntries(Array.from(workSources, row => [row.key, row]))}
        },
        {organizationPartyId, isAnew}
    )
const inBooks = (readings, more = {}) =>
    inOrganization(readings, {context: "ironstone.accounting.AccessServices.get#SharedContext", home: "Accounting/Home", ...more})
// A figure of that Home; one that is not there for someone who may read it could not be read
const figure = (name, parameters) => (asked, isAnew) => {
    const {asOf, summary} = homeOf(asked, isAnew)
    return summary[name] != null && {asOf, value: summary[name], parameters}
}
// Home counts only what is in the organization's own currency: where it does not know which that is, its sums are of nothing, and who may set it
// is led to where that is done
const noCurrency = () => ({
    value: null,
    note: L("The currency of the organization is not set, so no amount can be said"),
    isToSet: true,
    screen: has("ACCOUNTING_ADMIN") ? "Accounting/Settings/AccountingPreferences" : ""
})
const amount = (name, parameters) => (asked, isAnew) => {
    const {asOf, summary} = homeOf(asked, isAnew),
        {currencyUomId} = summary
    if (!currencyUomId) return {asOf, ...noCurrency()}
    const found = figure(name, parameters)(asked, isAnew)
    return found && {...found, currencyUomId}
}
const work = (key, parameters) => (asked, isAnew) => {
    const {asOf, work: rows} = homeOf(asked, isAnew)
    return rows[key]?.count != null && {asOf, value: rows[key].count, parameters}
}
/** The invoices to customers that are not paid, as the cart at the door counts them, by the find of their own list. */
function unpaid(asked) {
    const count = queue =>
            Number(probe("mantle.account.InvoiceServices.find#Receivables", {...asked, queue, pageSize: 1}).recordsCount),
        value = count("unpaid"),
        late = value ? count("overdue") : 0,
        screen = "Accounting/Receivables/Invoices"
    return {
        value,
        late,
        screen,
        parameters: {queue: "unpaid"},
        rows: late ? [{title: L("Only the overdue ones"), screen, parameters: {...asked, queue: "overdue"}}] : []
    }
}
/** What there is to say of the month to close, read by read(period); none where Home says that no month waits, and nothing where
 *  it could not find out. */
const ofMonth = (none, read) => (asked, isAnew) => {
    const {asOf, summary, work: rows} = homeOf(asked, isAnew)
    if (summary.openMonth) return read(summary.openMonth, asked, asOf)
    return rows.closeMonth?.state === "zero" && {asOf, ...none()}
}
// The checks that keep the month from closing. Each runs a close check, so they are asked for only as someone goes into the bay
function closeChecks(period, asked) {
    const {timePeriodId} = period,
        {checkRows} = probe("mantle.ledger.CloseServices.get#Checklist", {...asked, timePeriodId}),
        rows = Array.from(checkRows, ({title, status}) => ({title: L(title), state: status})),
        count = state => rows.filter(row => row.state === state).length
    return {
        asOf: kept.now(),
        value: count("clear"),
        of: rows.length,
        parameters: {timePeriodId},
        about: {
            period: period.periodName || timePeriodId,
            blocked: count("blocked"),
            warning: count("warning"),
            unavailable: count("unavailable")
        },
        rows
    }
}
// Both days are calendar days: the last of the month, and today where the user is
function periodEnd(period, asked, asOf) {
    const {calendarDateText} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js"),
        [end, today] = [calendarDateText(period.thruDate), ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd")]
    return {
        asOf,
        value: (Date.parse(end) - Date.parse(today)) / DAY,
        state: "ok",
        parameters: {timePeriodId: period.timePeriodId},
        about: {period: period.periodName || period.timePeriodId}
    }
}

const sources = {
    "accounting.room.receivables": {
        screen: "Accounting/Receivables/Collections",
        ...inBooks([
            {
                key: "arOverdue",
                kind: "amount",
                needs: [READS.receivables],
                open: "Open Collections",
                find: amount("arOverdue")
            },
            {key: "invoicesUnpaid", kind: "stack", needs: [READS.receivables], find: unpaid}
        ])
    },
    "accounting.room.aging": {
        screen: "Accounting/Reports/Aging",
        ...inBooks([
            {
                key: "arDue",
                kind: "amount",
                needs: [READS.receivables],
                open: "Open Aging",
                find: amount("arDue", {invoiceType: "receivable"})
            },
            {
                key: "apDue",
                kind: "amount",
                needs: [READS.payables],
                open: "Open Aging",
                find: amount("apDue", {invoiceType: "payable"})
            }
        ])
    },
    "accounting.room.bills": {
        screen: "Accounting/Payables/Bills",
        // each by the find of its own list, and as often as the bills at the door
        ...inBooks(
            [
                {
                    key: "billsReview",
                    kind: "stack",
                    needs: [["INVOICE_APPROVE"], READS.payables],
                    find: counting("mantle.account.InvoiceServices.find#Payables", "recordsCount", {queue: "review"})
                },
                {
                    // the list has the holds, and a bill may have several
                    key: "billsHeld",
                    kind: "stack",
                    needs: [READS.payables],
                    find: counting("ironstone.accounting.MatchServices.find#BillExceptions", "exceptionsCount", {queue: "held"})
                }
            ],
            {seconds: 60}
        )
    },
    "accounting.room.bank": {
        screen: "Accounting/Banking/BankAccounts",
        ...inBooks([
            {
                key: "bankBalance",
                kind: "amount",
                needs: [READS.bank],
                open: "Open Bank accounts",
                find: amount("bankBalance")
            }
        ])
    },
    "accounting.room.lines": {
        screen: "Accounting/Banking/UnmatchedTransactions",
        ...inBooks([{key: "unmatched", kind: "stack", needs: [READS.bank], find: figure("unmatched")}])
    },
    "accounting.room.entries": {
        screen: "Accounting/GeneralLedger/JournalEntries",
        ...inBooks([
            {
                key: "unposted",
                kind: "stack",
                needs: [["ACCOUNTING_VIEW", "ACCOUNTING_GL_POST"]],
                find: figure("unposted", {isPosted: "N"})
            }
        ])
    },
    "accounting.room.batches": {
        screen: "Accounting/GeneralLedger/JournalBatches",
        ...inBooks([
            {
                key: "batchesFailed",
                kind: "stack",
                needs: [["ACCOUNTING_GL_POST"]],
                open: "Open Journal batches",
                find: work("journalBatchesFailed")
            }
        ])
    },
    "accounting.room.close": {
        screen: "Accounting/PeriodClose/PeriodCloseDetail",
        ...inBooks(
            [
                {
                    key: "closeChecks",
                    kind: "progress",
                    needs: [["FISCAL_CLOSE"]],
                    open: "Open the close checklist",
                    find: ofMonth(() => ({value: 0, of: 0}), closeChecks)
                },
                {
                    key: "periodEnd",
                    kind: "timeleft",
                    unit: "days",
                    needs: [["FISCAL_CLOSE"]],
                    open: "Open the close checklist",
                    find: ofMonth(() => ({value: null, note: L("No month waits to be closed")}), periodEnd)
                }
            ],
            {part: "close", seconds: 60}
        )
    }
}

const LAST_STATEMENTS = "The last statements of the bank accounts in ${currency} come to ${amount}"
// an amount is of the organization's own currency, and says so: what is in another is not in it
const words = {
    arOverdue: [
        "Overdue from customers",
        "Nothing in ${currency} is overdue from customers",
        "${amount} is overdue from customers"
    ],
    invoicesUnpaid: [
        "Unpaid invoices",
        "Every invoice to a customer is paid",
        "1 invoice to a customer is not paid",
        "${count} invoices to customers are not paid"
    ],
    arDue: ["Due from customers", "Customers owe nothing in ${currency}", "Customers owe ${amount}"],
    apDue: ["Due to suppliers", "Nothing in ${currency} is owed to suppliers", "${amount} is owed to suppliers"],
    billsReview: ["Bills to approve", "No bill awaits approval", "1 bill awaits approval", "${count} bills await approval"],
    billsHeld: ["Holds on bills", "No bill is on hold", "1 hold on bills", "${count} holds on bills"],
    // an account without a statement counts as nothing there, so this never says that an account is empty
    bankBalance: ["Bank balance", LAST_STATEMENTS, LAST_STATEMENTS],
    unmatched: ["Bank lines", "Every bank line is matched", "1 bank line is not matched", "${count} bank lines are not matched"],
    unposted: [
        "Journal entries",
        "Every journal entry is posted",
        "1 journal entry is not posted",
        "${count} journal entries are not posted"
    ],
    batchesFailed: ["Journal batches", "No journal batch failed to post", "1 journal batch has entries that did not post", "${count} journal batches have entries that did not post"], // prettier-ignore
    closeChecks: [
        "Close checks",
        ({value, of, about}) =>
            !of
                ? L("No month waits to be closed")
                : [
                      say("${value} of ${of} close checks of ${period} are clear", {value, of, period: about.period}),
                      about.blocked &&
                          say(about.blocked === 1 ? "1 blocks the close" : "${count} block the close", {count: about.blocked}),
                      about.warning && say("${count} to review", {count: about.warning}),
                      about.unavailable && say("${count} could not be run", {count: about.unavailable})
                  ]
                      .filter(Boolean)
                      .join(L(", ##Town"))
    ],
    periodEnd: [
        "Month to close",
        ({value, about: {period}}) =>
            // a month waits to be closed once it is over
            say(
                value === -1
                    ? "${period} ended yesterday and is not closed"
                    : "${period} ended ${count} days ago and is not closed",
                {period, count: -value}
            )
    ]
}

/** The section a form for something new belongs to, where its page stands outside it. */
const sections = {
    accountingNewInvoice: "Receivables",
    accountingNewBill: "Payables",
    accountingNewPayment: "Payments",
    accountingNewEntry: "GeneralLedger"
}

const sitePages = {Billing: {app: "billing", label: "My invoices", path: "/Invoices"}}
const counters = {cashier: "Where customers ask for their invoices."}
const characters = {
    counterfoil: {text: "The little book on its green ribbon, who knows what a customer can do with an invoice."}
}

;({sources, words, sections, sitePages, counters, characters})
