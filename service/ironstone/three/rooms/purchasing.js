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
// The factors' scales: what its stations read of the buying of the person's organizations, all of them as Purchasing's own Home does, and what
// each of them says. How such a file is made is in RoomSources.js.

const {probe, shared, firstOf, allOf, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js"),
    doors = ec.resource.script("component://mr-three/service/ironstone/three/DoorSources.js")

const SECONDS = 300,
    APP = {appRoot: "Purchasing"}
/** Purchasing's own Home, asked once for all the stations: a count is null for who does not read what it counts. */
const homeOf = isAnew =>
    shared("purchasing.home", SECONDS, () => ({...probe("ironstone.purchasing.BuyerServices.get#Home", APP).counters}), {isAnew})
const counted = (name, view) => (asked, isAnew) => {
    const home = homeOf(isAnew)
    return home[name] != null && {asOf: home.asOf, value: home[name], parameters: {view}}
}
/** The person's own open requests, the first of them as the slips on the spike. */
function requestsMine() {
    const parameters = {view: "mineOpen"},
        {requestRows, requestRowsCount} = probe("ironstone.purchasing.RequestServices.find#PurchaseRequests", {
            ...APP,
            ...parameters,
            pageSize: 5
        })
    return {
        value: requestRowsCount,
        parameters,
        rows: firstOf(
            Array.from(requestRows || [], ({requestId, requestName}) => ({
                title: requestName || requestId,
                screen: "Purchasing/Requests/RequestSourcing",
                parameters: {requestId}
            })),
            {of: requestRowsCount, parameters}
        )
    }
}
/** The requests for a quote with a quote to weigh, against those that wait for one. */
function quotes(asked, isAnew) {
    const {asOf, quoteCompareCount: value, quoteDueCount: other} = homeOf(isAnew)
    return value != null && {asOf, value, other, parameters: {view: "compare"}}
}

const inPurchasing = readings =>
    inApp(readings, {seconds: SECONDS, everywhere: allOf("ironstone.purchasing.AccessServices.get#SharedContext", APP)})
const sources = {
    "purchasing.room.requests": {
        screen: "Purchasing/Requests/PurchaseRequests",
        ...inPurchasing([
            {key: "requestsMine", kind: "slips", find: requestsMine},
            {
                key: "requestsToSource",
                kind: "stack",
                needs: [["PURCHASE_ORDER_EDIT"]],
                find: counted("unsourcedCount", "sourcing")
            }
        ])
    },
    "purchasing.room.quotes": {
        screen: "Purchasing/Sourcing/QuoteRequests",
        ...inPurchasing([{key: "quotesToCompare", kind: "balance", unit: "count", find: quotes}])
    },
    "purchasing.room.orders": {
        screen: "Purchasing/Orders/PurchaseOrders",
        ...inPurchasing([{key: "ordersToSend", kind: "stack", find: counted("unsentCount", "unsent")}])
    },
    "purchasing.room.acknowledgements": {
        screen: "Purchasing/Orders/Acknowledgements",
        ...inPurchasing([{key: "acknowledgementsDue", kind: "stack", find: counted("unacknowledgedCount", "unacknowledged")}])
    },
    // what waits at the door of the house, which is counted the same in it
    "purchasing.room.approvals": {
        screen: "Purchasing/Approvals/Notifications",
        ...inApp([{key: "approvals", kind: "flag", find: () => doors.foundBy("purchasing.door.approvals")[0]}])
    },
    "purchasing.room.receipts": {
        screen: "Purchasing/Receiving/Receipts",
        ...inPurchasing([{key: "receiptsLate", kind: "stack", find: counted("lateCount", "late")}])
    },
    "purchasing.room.bills": {
        screen: "Purchasing/Bills/MatchExceptions",
        ...inPurchasing([{key: "billsHeld", kind: "stack", find: counted("heldCount", "held")}])
    }
}

const words = {
    requestsMine: [
        "My purchase requests",
        "You have no open purchase request",
        "You have 1 open purchase request",
        "You have ${count} open purchase requests"
    ],
    requestsToSource: [
        "Requests to source",
        "No approved request waits to be sourced",
        "1 approved request waits to be sourced",
        "${count} approved requests wait to be sourced"
    ],
    quotesToCompare: [
        "Quotes to weigh",
        "No request for a quote has a quote to compare, and none is due an answer",
        "Requests for a quote with a quote to compare: ${amount}; due an answer: ${other}"
    ],
    ordersToSend: [
        "Orders to send",
        "No approved order waits to be sent",
        "1 approved order waits to be sent",
        "${count} approved orders wait to be sent"
    ],
    acknowledgementsDue: [
        "Not acknowledged##Town",
        "No open order that was sent waits for its acknowledgement",
        "1 open order that was sent is not acknowledged",
        "${count} open orders that were sent are not acknowledged"
    ],
    approvals: [
        "Approvals",
        "No request for your approval that you have not read",
        "1 request for your approval that you have not read",
        "${count} requests for your approval that you have not read"
    ],
    receiptsLate: [
        "Late deliveries",
        "No order line is past the day it was due in",
        "1 order line is past the day it was due in",
        "${count} order lines are past the day they were due in"
    ],
    billsHeld: ["Bills held", "No supplier bill is on hold", "1 supplier bill is on hold", "${count} supplier bills are on hold"]
}

// the forms' pages stand beside the sections
const sections = {purchasingPurchaseOrder: "Orders", purchasingPurchaseRequest: "Requests", purchasingQuoteRequest: "Sourcing"}

const sitePages = {Supplier: {app: "supplier", label: "For suppliers", path: "/SupplierHome"}}
const counters = {suppliers: "Where suppliers answer a request for a quote, acknowledge an order and send a bill."}

;({sources, words, sections, sitePages, counters})
