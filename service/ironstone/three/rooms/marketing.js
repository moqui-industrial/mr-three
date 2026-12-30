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
// The print yard: what its stations read of the marketing of the person's organizations, all of them as Marketing's own Home does, and what
// each of them says. How such a file is made is in RoomSources.js.

const {call, probe, L, say, number, shared, firstOf, allOf, inApp} = ec.resource.script(
        "component://mr-three/service/ironstone/three/RoomMakers.js"
    ),
    doors = ec.resource.script("component://mr-three/service/ironstone/three/DoorSources.js")

const SECONDS = 300,
    CONTEXT = "ironstone.marketing.ContextServices.get#SharedContext",
    WORKSPACE = "mantle.marketing.MarketingWorkspaceServices."
/** Marketing's own Home, asked once for all the stations: its cards that were counted, by their key. */
const cardsOf = isAnew =>
    shared(
        "marketing.home",
        SECONDS,
        () => ({
            cards: Object.fromEntries(
                Array.from(probe(WORKSPACE + "get#Home").cards)
                    .filter(({state}) => state === "available")
                    .map(({cardKey, value, parameters}) => [cardKey, {value, parameters: {...parameters}}])
            )
        }),
        {isAnew}
    )
// a card with the list that it opens there; one that Home could not count has failed
const counted = name => (asked, isAnew) => {
    const {asOf, cards} = cardsOf(isAnew)
    return cards[name] && {asOf, ...cards[name]}
}
/** The places taken at the events to come, which Home has as a text: "12 / 112". */
function places(asked, isAnew) {
    const {asOf, cards} = cardsOf(isAnew)
    if (!cards.registrations) return null
    const [value, of] = String(cards.registrations.value).split("/").map(Number)
    return {asOf, value, of}
}
/** The page of each row of Upcoming, by the route its service names, as the app names its pages. */
const PAGES = {
    marketingCampaign: "Campaigns/CampaignDetail",
    marketingSend: "Sends/SendDetail",
    marketingEvent: "Events/EventDetail",
    marketingContent: "Content/ContentDetail"
}
function upcoming() {
    const {rows, failedSources} = probe(WORKSPACE + "get#Upcoming"),
        list = Array.from(rows || [])
    // what is missing of it may be the first of all
    if (Array.from(failedSources || []).length) return null
    // the app's own links: one to a page that this person may not open, as a reader a send's, is not among them
    const {sharedLinks} = call(CONTEXT)
    return {
        value: list.length,
        rows: firstOf(
            list.map(({kind, title, date, recordId, recordParameter, route}) => ({
                title: `${ec.l10n.format(Number(date), L("d MMM##Town"))} · ${L(kind)}: ${title}`,
                ...(sharedLinks[PAGES[route]] && recordId
                    ? {screen: "Marketing/" + PAGES[route], parameters: {[recordParameter || "marketingCampaignId"]: recordId}}
                    : {})
            }))
        )
    }
}
/** The sends that failed or are uncertain, counted by their list: Home's card counts their deliveries. */
const troubled = {attention: "troubled"}
const sendsTroubled = () => ({
    value: probe("mantle.marketing.CampaignSendServices.find#Sends", {...troubled, pageSize: 1}).sendListCount,
    parameters: troubled
})

const inMarketing = readings => inApp(readings, {seconds: SECONDS, everywhere: allOf(CONTEXT)})
const sources = {
    "marketing.room.upcoming": {
        screen: "Marketing/Calendar",
        ...inMarketing([{key: "upcoming", kind: "slips", open: "Open the marketing calendar", find: upcoming}])
    },
    "marketing.room.campaigns": {
        screen: "Marketing/Campaigns/Campaigns",
        ...inMarketing([{key: "campaignsRunning", kind: "stack", find: counted("campaigns")}])
    },
    // what waits at the door of the house, counted the same in it and for the same people: an administrator who may not approve has none
    "marketing.room.approvals": {
        screen: "Marketing/Campaigns/Approvals/Notifications",
        isFor: () => doors.isMine("marketing.door.approvals"),
        ...inApp([{key: "approvals", kind: "flag", find: () => doors.foundBy("marketing.door.approvals")[0]}])
    },
    "marketing.room.sends": {
        screen: "Marketing/Sends/Sends",
        ...inMarketing([
            {key: "sendsDue", kind: "stack", find: counted("dueSends")},
            {key: "sendsTroubled", kind: "stack", find: sendsTroubled}
        ])
    },
    "marketing.room.events": {
        screen: "Marketing/Events/Events",
        ...inMarketing([{key: "placesTaken", kind: "level", open: "Open Events", find: places}])
    }
}

const words = {
    upcoming: [
        "Coming up",
        "Nothing is planned for the next 60 days",
        "1 date is planned for the next 60 days",
        "${count} dates are planned for the next 60 days"
    ],
    campaignsRunning: ["Running campaigns", "No campaign is running", "1 campaign is running", "${count} campaigns are running"],
    approvals: [
        "Approvals",
        "No request for your approval that you have not read",
        "1 request for your approval that you have not read",
        "${count} requests for your approval that you have not read"
    ],
    sendsDue: ["Sends due", "No send is due within a day", "1 send is due within a day", "${count} sends are due within a day"],
    sendsTroubled: [
        "Sends in trouble",
        "No send has a failed or uncertain delivery",
        "1 send has a failed or uncertain delivery",
        "${count} sends have a failed or uncertain delivery"
    ],
    placesTaken: [
        "Event places",
        ({value, of}) =>
            of
                ? say("${amount} of ${of} places at the events to come are taken", {amount: number(value), of: number(of)})
                : L("No event to come takes registrations")
    ]
}

// the forms' pages stand beside the sections, in QuickCreate
const sections = {marketingCampaign: "Campaigns", marketingList: "Audiences", marketingEvent: "Events", marketingSend: "Sends"}

const sitePages = {Marketing: {app: "marketing", label: "Subscribe to news", path: "/Subscribe"}}
const counters = {broadsheets: "Where anyone may ask for the news."}

;({sources, words, sections, sitePages, counters})
