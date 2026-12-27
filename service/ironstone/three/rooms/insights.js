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
// The survey loft: what its stations read of the reports and alerts the person has, and of what waits in the other apps, as Insights' own Home
// has it; and what each of them says. How such a file is made is in RoomSources.js.

const {call, probe, L, say, firstOf, inOrganization, inApp} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)

const CONTEXT = "ironstone.insights.ContextServices.get#Context",
    /** Home asks the owner of each count, a dozen services for who has every app. */
    DEAR = 600
/** The page a card of Home opens, as the address of an app's page and its filters. */
function pageOf(url) {
    const [path, query = ""] = String(url || "")
        .replace(/^\/qapps\//, "")
        .split("?")
    return {
        screen: path || null,
        parameters: Object.fromEntries(
            query
                .split("&")
                .filter(Boolean)
                .map(pair => pair.split("=").map(decodeURIComponent))
        )
    }
}
/** The cards of Home that say how much there is of something, and not what is left to do. */
const TOTALS = ["Accounting.PostedEntries", "Products.ActiveSkus", "Products.Variants"]
/** The cards of Home with open work on them, each of the app that counts it; they are never added up, as one order can wait on several. Those
 *  whose app did not answer are said to be missing, and that there is none is said only where each did. */
function attention(asked) {
    const cards = Array.from(probe("ironstone.insights.RegistryServices.get#Attention", asked).groups || [])
            .flatMap(({ownerName, cards}) => Array.from(cards || [], card => ({ownerName, ...card})))
            .filter(({providerKey}) => !TOTALS.includes(providerKey)),
        waiting = cards.filter(({count}) => Number(count) > 0),
        unread = cards.filter(({state}) => state === "failed").length
    if (!cards.length) return {value: null, note: L("No app counts work for you there")}
    if (unread === cards.length) return null
    if (unread && !waiting.length)
        return {value: null, note: say("No card that could be read has open work on it; ${unread} could not be read", {unread})}
    return {
        value: waiting.length,
        about: {unread},
        rows: firstOf(
            waiting.map(({ownerName, title, countText, url}) => ({
                title: `${ownerName}, ${title}: ${countText}`,
                ...pageOf(url)
            })),
            {parameters: asked}
        )
    }
}
/** The dashboards the person has starred and may still read, those starred last first, without what Insights leaves to Tools. */
function starred() {
    let ids = []
    try {
        ids = JSON.parse(ec.user.getPreference("REPORT_STARRED") || "[]")
    } catch (_) {
        // what is no list is none, as on the page
    }
    const known = new Map(
            Array.from(probe("org.moqui.report.ReportServices.list#Definitions", {definitionType: "dashboard"}).definitions || [])
                .filter(({component}) => component !== "tools")
                .map(one => [one.id, one])
        ),
        // each once, whatever was kept
        found = Array.from(new Set(Array.isArray(ids) ? ids : []), id => known.get(id)).filter(Boolean)
    return {
        value: found.length,
        parameters: {starredOnly: "Y"},
        rows: firstOf(
            found.map(({id, title}) => ({title: title || id, screen: "Insights/Dashboard", parameters: {definitionId: id}})),
            {parameters: {starredOnly: "Y"}}
        )
    }
}
/** The schedules of reports are asked for with a grant of their own, which not everybody has who may receive reports. */
const SCHEDULES = "org.moqui.report.ReportServices.list#Schedules"
const maySchedule = () => ec.artifactExecution.isPermittedOwn(SCHEDULES, "AT_SERVICE", "view") === true
/** The person's own scheduled reports whose last run failed, and those that wait for them to be resumed after they were handed over; one they
 *  paused themselves is neither. */
function reportsFailed() {
    // what the app says of them is silent also where they could not be read: asked for here, that is a source that failed
    if (!Array.from(probe(SCHEDULES).schedules || []).length) return {value: null, note: L("You have scheduled no report")}
    const {items} = probe("ironstone.insights.DeliveryServices.get#TodayItems"),
        rows = Array.from(items || [], ({title, url}) => ({title, ...pageOf(url)}))
    return {value: rows.length, rows: firstOf(rows)}
}

const sources = {
    "insights.room.attention": {
        screen: "Insights/Home",
        ...inOrganization([{key: "attention", kind: "slips", open: "Open the Insights home", find: attention}], {
            context: CONTEXT,
            home: "Insights/Home",
            everywhere: () => L(call(CONTEXT).allOrganizations ? "Every organization" : "Your organizations"),
            seconds: DEAR
        })
    },
    "insights.room.alerts": {
        screen: "Insights/Alerts/Rules",
        ...inApp([
            {
                key: "firing",
                kind: "flag",
                find: () => ({
                    value: probe("org.moqui.report.ReportServices.find#FiringAlerts", {
                        businessOnly: true,
                        hiddenComponents: ["tools"]
                    }).alertCount,
                    parameters: {view: "firing"}
                })
            }
        ])
    },
    "insights.room.dashboards": {
        screen: "Insights/Dashboards",
        ...inApp([{key: "starred", kind: "slips", find: starred}], {seconds: 300})
    },
    "insights.room.schedules": {
        screen: "Insights/ScheduledReports",
        isFor: maySchedule,
        ...inApp([{key: "reportsFailed", kind: "stack", open: "Open Scheduled reports", find: reportsFailed}], {seconds: 300})
    }
}

const words = {
    attention: [
        "Needs attention",
        ({value, about: {unread}}) => {
            const said = !value ? L("No card of the Insights home has open work on it") : value === 1 ? L("1 card of the Insights home has open work on it") : say("${count} cards of the Insights home have open work on them", {count: value}) // prettier-ignore
            return unread ? say("${said}; ${unread} could not be read", {said, unread}) : said
        }
    ],
    firing: [
        "Alerts",
        "No business alert you may see is firing",
        "1 business alert is firing",
        "${count} business alerts are firing"
    ],
    starred: [
        "Starred dashboards",
        "You have starred no dashboard",
        "You have starred 1 dashboard",
        "You have starred ${count} dashboards"
    ],
    reportsFailed: [
        "Your scheduled reports",
        "None of your scheduled reports failed on its last run or waits for you to resume it",
        "1 of your scheduled reports failed on its last run or waits for you to resume it",
        "${count} of your scheduled reports failed on their last run or wait for you to resume them"
    ]
}

const characters = {
    surveyglass: {
        text: "The mirror by the attention rack. It shows painted sky, whoever looks into it; what waits is on the cards, each of the app that counts it.",
        pages: ["Home"]
    }
}

;({sources, words, characters})
