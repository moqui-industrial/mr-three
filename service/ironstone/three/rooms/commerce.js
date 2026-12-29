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
// The market hall: what its stations read of the stores the person works in, all of them as Commerce's own Home does, and what each of them
// says. How such a file is made is in RoomSources.js.

const {call, probe, kept, L, say, shared, inApp} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)

const LONG = 300
/** Commerce's own summary of the work of the stores, asked once for the stations. */
const workOf = isAnew =>
    shared("commerce.work", 120, () => ({...probe("mantle.order.StoreOperationsServices.get#StoreWorkSummary").counts}), {isAnew})
/** Whether the person has a store to work in, and whether some of them only. */
const storesOf = () =>
    kept.once("commerce.stores", () => {
        const {storeOptions, storeLimited} = call("ironstone.commerce.ContextServices.get#SharedContext", {appRoot: "Commerce"})
        return {isThere: storeOptions?.length > 0, isLimited: !!storeLimited}
    })
const noStore = organization =>
    organization ? say("No store of ${organization} is yours to work in", {organization}) : L("No store is yours to work in")
/** A source of the person's stores; one who has none is told so, and no number: nothing was counted. */
const inStores = (readings, more = {}) =>
    inApp(
        readings.map(({find, ...reading}) => ({
            ...reading,
            find: (asked, isAnew, organization) =>
                storesOf().isThere ? find(asked, isAnew) : {value: null, note: noStore(organization)}
        })),
        {
            // the stores that the filters of the app's grants read
            first: () => call("ironstone.commerce.ContextServices.setup#StoreScope"),
            everywhere: () => L(storesOf().isLimited ? "Your stores" : "All your stores"),
            seconds: 120,
            ...more
        }
    )
// one of its counts, with the filter of the list of just these
const counted = (name, parameters) => (asked, isAnew) => {
    const work = workOf(isAnew)
    return work[name] != null && {asOf: work.asOf, value: work[name], parameters}
}

/** The rows of one of the other lists, by its own find. */
const found = (service, field, parameters) => () => ({
    value: probe("mantle." + service, {...parameters, pageSize: 1})[field],
    parameters
})

/** The net online sales of this month so far and of the month before, as Home has them, in the one currency of the stores: those of several
 *  are no one figure. */
function sales() {
    const {cards, omittedText} = probe("ironstone.commerce.ReportingServices.get#HomePeriod", {interval: "M"}).period,
        [card, another] = Array.from(cards || []),
        parameters = {interval: "M"}
    if (!card) return {value: null, note: L("No online sale this month or the month before"), parameters}
    if (another) return {value: null, note: L("The stores sell in several currencies"), parameters}
    return {
        value: card.invoicedNet,
        before: card.previousInvoicedNet,
        currencyUomId: card.currencyUomId,
        parameters,
        about: {omitted: omittedText || null}
    }
}
const channels = () => ({
    value: Number(probe("mantle.product.StoreChannelServices.get#ChannelHealth").totals.attention) ? 1 : 0
})

const sources = {
    "commerce.room.orders": {
        screen: "Commerce/Orders/Orders",
        ...inStores([
            {key: "ordersToApprove", kind: "flag", find: counted("toApprove", {statusId: "OrderPlaced"})},
            {key: "ordersToFulfill", kind: "stack", find: counted("toFulfill", {statusId: "OrderApproved"})},
            {key: "paymentHolds", kind: "stack", find: counted("paymentHolds", {attention: "paymentHold"})},
            {key: "ordersStopped", kind: "stack", find: counted("stuckPlacements", {attention: "stuck"})}
        ])
    },
    "commerce.room.carts": {
        screen: "Commerce/Orders/Carts",
        // Home counts every open cart: these are the ones nobody has touched for as long as the store waits
        ...inStores([
            {
                key: "cartsAbandoned",
                kind: "stack",
                find: found("order.StoreOperationsServices.find#StoreCarts", "cartsCount", {state: "abandoned"})
            }
        ])
    },
    "commerce.room.reviews": {
        screen: "Commerce/Merchandising/Reviews",
        ...inStores([
            {
                key: "reviewsPending",
                kind: "slips",
                find: found("product.StoreMerchandisingServices.find#Reviews", "reviewsCount", {statusId: "PrvwPending"})
            }
        ])
    },
    "commerce.room.sales": {
        screen: "Commerce/Reports/OnlineSales",
        ...inStores([{key: "netSales", kind: "trend", open: "Open Online sales", find: sales}], {seconds: LONG})
    },
    "commerce.room.channels": {
        screen: "Commerce/Reports/ChannelHealth",
        ...inStores(
            [
                {
                    key: "channelErrors",
                    kind: "flag",
                    unit: "change",
                    needs: [["COMMERCE_CHANNEL_OPERATE"]],
                    open: "Open Channel health",
                    find: channels
                }
            ],
            {seconds: LONG}
        )
    }
}

const words = {
    ordersToApprove: [
        "Orders to approve",
        "No order waits to be approved",
        "1 order waits to be approved",
        "${count} orders wait to be approved"
    ],
    ordersToFulfill: [
        "Orders to fulfill",
        "No approved order waits to be fulfilled",
        "1 approved order waits to be fulfilled",
        "${count} approved orders wait to be fulfilled"
    ],
    paymentHolds: [
        "Held for payment",
        "No order is held for its payment",
        "1 order is held for its payment",
        "${count} orders are held for their payment"
    ],
    ordersStopped: [
        "Orders stopped",
        "No checkout has stopped before its order was placed",
        "1 checkout has stopped before its order was placed",
        "${count} checkouts have stopped before their orders were placed"
    ],
    cartsAbandoned: [
        "Abandoned carts",
        "No open cart is abandoned",
        "1 open cart is abandoned",
        "${count} open carts are abandoned"
    ],
    reviewsPending: [
        "Reviews to decide",
        "No product review waits to be decided",
        "1 product review waits to be decided",
        "${count} product reviews wait to be decided"
    ],
    netSales: [
        "Net online sales",
        ({value, before, currencyUomId, about: {omitted}}) => {
            const [amount, was] = [value, before].map(each => ec.l10n.formatCurrency(each || 0, currencyUomId)),
                said = say("Net online sales this month so far: ${amount}; the whole month before: ${was}", {amount, was})
            return omitted ? said + L(". ##Town") + omitted : said
        }
    ],
    channelErrors: [
        "Sales channels",
        "No channel error in the last 30 days",
        "Messages or feeds of a sales channel failed in the last 30 days"
    ]
}

const sitePages = {Shop: {app: "shop", label: "Visit the shop", path: ""}}
const counters = {shop: "The shop as its customers see it."}

;({sources, words, sitePages, counters})
