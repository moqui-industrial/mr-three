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
// The bargain hall: what its stations read of the selling of the person's organizations, all of them as Sales' own Home and lists do, or of
// the one asked for; and what each of them says. How such a file is made is in RoomSources.js.

const {probe, shared, firstOf, allOf, inOrganization} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)

/** A Sales read, as Sales' own access asks for one: a holder of the reports alone has no list. */
const READS = [["SALES_VIEW", "SALES_TEAM_VIEW"]]
const SECONDS = 120,
    CONTEXT = "ironstone.sales.ContextServices.get#SharedContext"
/** Sales' own Home for the organization or for all, asked once for all the stations: by the finds of the lists it opens. */
const homeOf = (asked, isAnew) =>
    shared(
        "sales.home",
        SECONDS,
        () => {
            const {counters} = probe("mantle.sales.SalesWorkspaceServices.get#SalesHome", asked)
            return {counts: Object.fromEntries(Array.from(counters, ({counterKey, count}) => [counterKey, count]))}
        },
        {...asked, isAnew}
    )
// one of its counters, with the filters of the list as its page names them; one that Home could not count has failed
const counted = (name, parameters) => (asked, isAnew) => {
    const {asOf, counts} = homeOf(asked, isAnew)
    return counts[name] != null && {asOf, value: counts[name], parameters}
}
// the day before the person's own today, as Sales' Home counts it (a day of the clocks' change is not 24 hours)
const yesterday = () => {
    const today = Date.parse(ec.l10n.format(ec.user.nowTimestamp, "yyyy-MM-dd"))
    return ec.l10n.format(today - 86400000, "yyyy-MM-dd", null, "UTC")
}
// The first of the person's deals as the slips on the board, the soonest to close first
function myOpportunities(asked) {
    const {opportunityList, opportunityListCount} = probe("mantle.sales.OpportunityServices.find#Opportunities", {
        ...asked,
        typeEnumId: "SotOpportunity",
        statusId: "SalesOppOpen",
        mine: "Y",
        orderByField: "estimatedCloseDate",
        pageSize: 5
    })
    return {
        value: opportunityListCount,
        parameters: {mine: "Y"},
        rows: firstOf(
            Array.from(opportunityList || [], ({salesOpportunityId, opportunityName}) => ({
                title: opportunityName || salesOpportunityId,
                screen: "Sales/Pipeline/OpportunityDetail",
                parameters: {salesOpportunityId}
            })),
            {of: opportunityListCount, parameters: {...asked, mine: "Y"}}
        )
    }
}
const inSales = readings =>
    inOrganization(
        readings.map(reading => ({needs: READS, ...reading})),
        {
            context: CONTEXT,
            home: "Sales/Home",
            everywhere: allOf(CONTEXT),
            seconds: SECONDS
        }
    )

const sources = {
    "sales.room.leads": {
        screen: "Sales/Pipeline/Leads",
        ...inSales([{key: "leads", kind: "stack", find: counted("leads", {})}])
    },
    "sales.room.opportunities": {
        screen: "Sales/Pipeline/Opportunities",
        ...inSales([
            {key: "myOpportunities", kind: "slips", find: myOpportunities},
            {
                key: "pastClose",
                kind: "stack",
                find: (asked, isAnew) => counted("pastClose", {mine: "Y", closeDate_thru: yesterday()})(asked, isAnew)
            }
        ])
    },
    "sales.room.requests": {
        screen: "Sales/Quotes/QuoteRequests",
        ...inSales([{key: "quoteRequests", kind: "tray", find: counted("quoteRequests", {state: "awaiting"})}])
    },
    "sales.room.quotes": {
        screen: "Sales/Quotes/Quotes",
        ...inSales([
            {key: "quotesToSend", kind: "stack", find: counted("quotesToSend", {state: "proposed", issue: "unsent"})},
            {key: "quotesExpiring", kind: "stack", find: counted("quotesExpiring", {state: "open", validity: "expiring"})}
        ])
    },
    "sales.room.orders": {
        screen: "Sales/Orders/Orders",
        ...inSales([{key: "ordersBlocked", kind: "stack", find: counted("ordersBlocked", {list: "blocked"})}])
    }
}

const words = {
    leads: ["Leads to work", "No lead waits to be worked", "1 lead waits to be worked", "${count} leads wait to be worked"],
    myOpportunities: [
        "My opportunities",
        "You have no open opportunity",
        "You have 1 open opportunity",
        "You have ${count} open opportunities"
    ],
    pastClose: [
        "Past their close",
        "None of your opportunities is past its expected close",
        "1 of your opportunities is past its expected close",
        "${count} of your opportunities are past their expected close"
    ],
    quoteRequests: [
        "Requests for a quote",
        "No request for a quote waits for an answer",
        "1 request for a quote waits for an answer",
        "${count} requests for a quote wait for an answer"
    ],
    quotesToSend: [
        "Quotes to send",
        "No proposed quote waits to be sent",
        "1 proposed quote is not sent",
        "${count} proposed quotes are not sent"
    ],
    quotesExpiring: [
        "Quotes expiring",
        "No open quote expires soon",
        "1 open quote expires soon",
        "${count} open quotes expire soon"
    ],
    ordersBlocked: [
        "Orders blocked",
        "No order awaits approval or is on hold",
        "1 order awaits approval or is on hold",
        "${count} orders await approval or are on hold"
    ]
}

// a lead, an account and a contact are named by the lead bench itself
const sections = {salesOpportunity: "Pipeline", salesActivity: "Pipeline", salesQuote: "Quotes"}

const sitePages = {Sales: {app: "sales", label: "My quotes", path: "/CustomerQuotes"}}
const counters = {quotes: "Where customers read and answer their quotes."}

;({sources, words, sections, sitePages, counters})
