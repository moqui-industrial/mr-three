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
// A room behind a door, for the person who opens it: what of its layout (mod/millrace/world/<house>.json) they are sent, and what a
// reading says. A station holds sections of the app as the app's own menu gives them to this person. A station with none of its
// sections is a plain piece of furniture to them, and the back of a room whose app is not open to them is plain shapes behind the
// glass: what a person may not see is not in the answer, neither its title nor its name.

// hemp: mr-three:outline/HouseRoom
const town = ec.resource.script("component://mr-three/script/Town.js"),
    doors = ec.resource.script("component://mr-three/script/Doors.js"),
    {cut} = ec.resource.script("component://mr-three/script/RoomCut.js")
const L = text => (text ? ec.l10n.localize(text) : text)
// a text with its places filled, translated as it is written
const say = (text, values) => ec.resource.expand(text, "", values)

// ----- The room -----

/** The kinds of station that are no place of a section named by the layout: the index has them all. */
const OPEN_KINDS = ["index", "counter"]

/** The section a form for something new belongs to, where its page stands outside it. */
const SECTION_OF = {
    warehouseNewCount: "Counts",
    accountingNewInvoice: "Receivables",
    accountingNewBill: "Payables",
    accountingNewPayment: "Payments",
    accountingNewEntry: "GeneralLedger",
    workItem: "WorkItems",
    time: "Time",
    project: "Projects"
}

/** The app's sections in the order of its menu, as books. A layout may name a page of a section too (Receiving/Putaway). */
function booksOf(sri, app) {
    const listed = path =>
        Array.from(sri.getMenuItems("/apps/" + path) || [])
            .filter(({disabled, hasRequiredParameters}) => !disabled && !hasRequiredParameters)
            .map(item => ({name: String(item.name), title: doors.titleOf(item), path: `${path}/${item.name}`}))
    const index = listed(app),
        pages = {}
    const find = name => {
        const [section, page] = name.split("/"),
            book = index.find(each => each.name === section)
        if (!book || !page) return book
        pages[section] = pages[section] || listed(book.path)
        const found = pages[section].find(each => each.name === page)
        return found && {...found, name}
    }
    return {index, find}
}

/** The forms for something new that the app offers the person, each with the section it belongs to. */
function slipsOf(sri, app) {
    const provider = Array.from(sri.getShellProviders("quickCreate")?.apps || []).find(({name}) => String(name) === app)
    return Array.from(provider?.providers?.quickCreate || [], ({kind, label, url}) => {
        const [address, query] = String(url || "").split("?"),
            // under the apps root, whichever client the address is for
            path = address.replace(/^\/?[a-z]*apps\//, "")
        return {
            kind,
            section: SECTION_OF[kind] || path.split("/")[1],
            slip: {
                label,
                path,
                parameters: Object.fromEntries(
                    (query || "").split("&").filter(Boolean).map(pair => pair.split("=").map(decodeURIComponent)) // prettier-ignore
                )
            }
        }
    })
}

/** The pages of the public site that a counter opens, by its app there: which app of the site, and where in it. */
const SITE_PAGES = {
    Billing: {app: "billing", label: "My invoices", path: "/Invoices"},
    "Smithy/Issues": {app: "smithy", label: "Search issues", path: "/-/search?kind=issue"},
    "Smithy/MergeRequests": {app: "smithy", label: "Search merge requests", path: "/-/search?kind=mergeRequest"},
    Smithy: {app: "smithy", label: "Open Smithy", path: ""}
}
const sitePage = ({app, path}) => SITE_PAGES[path ? `${app}/${path}` : app]
/** The counters of a room that lead somewhere: those of the site the installation names (three@pass-site), once it is published, whose app
 *  the site has. */
function countersOf(counters, siteId = ec.factory.getConfValue("three@pass-site")) {
    if (!siteId || !counters?.length || !ec.resource.getLocationReference("component://mr-pass").exists) return []
    const artifacts = ec.artifactExecution,
        already = artifacts.authzLocked() || artifacts.disableAuthz()
    try {
        const site = ec.entity.find("mantle.public.PublicSite").condition("siteId", siteId).one()
        if (site?.statusId !== "PsiPublished") return []
        const {pageUrl} = ec.resource.script("component://mr-mantle/service/mantle/public/PublicApps.js")
        return counters.flatMap(({id, station, app, path}) => {
            const page = sitePage({app, path}),
                url = page && pageUrl(siteId, page.app, page.path)
            return url ? [{id, station, label: L(page.label), url}] : []
        })
    } finally {
        if (!already) artifacts.enableAuthz()
    }
}

/** What the card of a counter says where the installation has a site for it. */
const COUNTERS = {
    cashier: "Where customers ask for their invoices.",
    issues: "Slips for what is broken or missing.",
    proof: "Two leaves side by side: what is, and what is proposed.",
    checks: "A tag for each check, on what is proposed. Open a merge request, then its Checks.",
    smithy: "The repositories anyone may read."
}
/** What the card of a character says, and the pages of the app it knows. */
const CHARACTERS = {
    tallystick: {
        text: "The notched stick by the sling, who keeps count of what is expected and what has come in.",
        pages: ["Receiving", "Home"]
    },
    counterfoil: {text: "The little book on its green ribbon, who knows what a customer can do with an invoice."},
    touchmark: {text: "The proof stamp on the anvil. A mark says that a check has passed; no mark says only that none has yet."}
}

/** The room of a house for the person, or null where there is none for them: a house without one, a garden, and a room that is all
 *  staff room to someone without the app. sri is the calling screen's. */
function view(sri, house) {
    const file = town.room(house)
    if (!file) return null
    const {app, title} = town.layout().houses.find(({id}) => id === house),
        {json} = file,
        {door, appTitle} = doors.door(app, doors.apps(sri)),
        isOpen = door === "open",
        hasFront = json.zones.some(({access}) => access === "front")
    if (door === "garden" || door === "none" || (!isOpen && !hasFront)) return null

    const {index, find} = isOpen ? booksOf(sri, app) : {index: [], find: () => null},
        slips = isOpen ? slipsOf(sri, app) : [],
        keys = isOpen ? ec.resource.script("component://mr-three/service/ironstone/three/Space.js").keysOf(app) : [],
        booksAt = Object.fromEntries(
            (json.stations || []).map(({id, screens}) => [id, (screens || []).map(find).filter(Boolean)])
        ),
        isEmpty = ({id, kind, screens}) => !OPEN_KINDS.includes(kind) && screens?.length && !booksAt[id].length
    const bays = json.zones.filter(({access}) => access === "bay").map(({id}) => id),
        // a bay is open to who has a section that stands in it
        isBayOpen = id => json.stations.some(station => station.zone === id && !isEmpty(station)),
        closed = isOpen
            ? bays.filter(id => !isBayOpen(id))
            : json.zones.filter(({access}) => access === "back").map(({id}) => id),
        counters = countersOf(json.counters)
    const layout = cut(json, {
        closed,
        plain: json.stations.filter(isEmpty).map(({id}) => id),
        isRead: key => keys.includes(key),
        counters,
        titled: thing => (thing.title ? {...thing, title: L(thing.title)} : thing)
    })
    const pages = (json.stations || []).flatMap(({id, screens, create}) => (create ? [{id, screens, create}] : [])),
        fits = ({kind, section}, {screens, create}) =>
            create === true ? screens.includes(section) : Array.from(create).includes(kind)
    const stations = layout.stations.map(({id, zone, kind, title: name}) => {
        const at = pages.find(one => one.id === id),
            here = counters.filter(({station}) => station === id)
        const station = {
            id,
            zone,
            title: name,
            books: booksAt[id],
            slips: at ? slips.filter(slip => fits(slip, at)).map(({slip}) => slip) : [],
            readings: layout.decorations.filter(one => one.station === id).map(({reading}) => reading)
        }
        if (kind === "counter")
            station.card = {
                text: L(here.length ? COUNTERS[id] : "The counter is closed."),
                links: here.map(({label, url}) => ({label, url}))
            }
        return station
    })
    return {
        house,
        title: L(title),
        ...(appTitle ? {appTitle} : {}),
        ...(isOpen ? {path: app} : {}),
        layout,
        zones: {...(hasFront ? {front: true} : {}), back: isOpen ? "open" : "closed"},
        bays: isOpen ? Object.fromEntries(bays.map(id => [id, closed.includes(id) ? "closed" : "open"])) : {},
        stations,
        index,
        counters,
        characters: layout.characters.map(({id, station, title: name}) => {
            const {text, pages: known = []} = CHARACTERS[id] || {}
            return {
                id,
                station: station || null,
                title: name,
                text: L(text) || "",
                links: [
                    ...known
                        .map(find)
                        .filter(Boolean)
                        .map(({title: label, path}) => ({label, path, parameters: {}})),
                    ...counters.filter(one => one.station === station).map(({label, url}) => ({label, url}))
                ]
            }
        })
    }
}

// ----- What a reading says -----

/** By key: its label, and the sentence for none, for one and for many. */
const WORDS = {
    receiving: ["Receipts", "No receipt is expected", "1 receipt is expected", "${count} receipts are expected"],
    putaway: ["Putaway", "Nothing waits to be put away", "1 item waits to be put away", "${count} items wait to be put away"],
    inspection: ["Inspections", "No open inspection", "1 open inspection", "${count} open inspections"],
    quarantine: ["Quarantine", "Nothing is in quarantine", "1 item is in quarantine", "${count} items are in quarantine"],
    onHold: ["On hold", "Nothing is on hold", "1 item is on hold", "${count} items are on hold"],
    transfers: ["Transfers", "No open transfer", "1 open transfer", "${count} open transfers"],
    counts: ["Counts", "No open count", "1 open count", "${count} open counts"],
    picking: ["Picklists", "No open picklist", "1 open picklist", "${count} open picklists"],
    backorder: [
        "Short of stock",
        "No order line is short of stock",
        "1 order line is short of stock",
        "${count} order lines are short of stock"
    ],
    packing: [
        "Shipments to pack",
        "No shipment waits to be packed",
        "1 shipment waits to be packed",
        "${count} shipments wait to be packed"
    ],
    shipping: [
        "Shipments to send",
        "No packed shipment waits to be sent",
        "1 packed shipment waits to be sent",
        "${count} packed shipments wait to be sent"
    ],
    returns: ["Returns", "No approved return", "1 approved return", "${count} approved returns"],
    billsReview: ["Bills to approve", "No bill awaits approval", "1 bill awaits approval", "${count} bills await approval"],
    billsHeld: ["Holds on bills", "No bill is on hold", "1 hold on bills", "${count} holds on bills"],
    unmatched: ["Bank lines", "Every bank line is matched", "1 bank line is not matched", "${count} bank lines are not matched"],
    unposted: [
        "Journal entries",
        "Every journal entry is posted",
        "1 journal entry is not posted",
        "${count} journal entries are not posted"
    ],
    batchesFailed: ["Journal batches", "No journal batch failed to post", "1 journal batch has entries that did not post", "${count} journal batches have entries that did not post"], // prettier-ignore
    myOpen: ["My work items", "You have no open work item", "You have 1 open work item", "You have ${count} open work items"],
    overdue: [
        "Overdue work",
        "None of your work items is overdue",
        "1 of your work items is overdue",
        "${count} of your work items are overdue"
    ],
    dueWeek: ["Due soon", "None of your work items is due in the next 7 days", "1 of your work items is due in the next 7 days", "${count} of your work items are due in the next 7 days"], // prettier-ignore
    reviewsWaiting: ["Reviews", "No review waits for you", "1 review waits for you", "${count} reviews wait for you"],
    timesheetsToApprove: [
        "Timesheets",
        "No week waits for your approval",
        "1 week waits for your approval",
        "${count} weeks wait for your approval"
    ],
    projectsAtRisk: ["Projects at risk", "No project you look after is at risk", "1 project you look after is at risk by its health or its numbers", "${count} projects you look after are at risk by their health or their numbers"], // prettier-ignore
    milestonesSoon: ["Milestones", "No milestone of the projects you look after is due in the next 14 days", "1 milestone of the projects you look after is due in the next 14 days", "${count} milestones of the projects you look after are due in the next 14 days"] // prettier-ignore
}
const LAST_STATEMENTS = "The last statements of the bank accounts in ${currency} come to ${amount}"
/** By key: its label, the sentence for a figure of nothing and that for another. Each is of the organization's own currency, and says so:
 *  what is in another is not in it. */
const AMOUNTS = {
    arOverdue: [
        "Overdue from customers",
        "Nothing in ${currency} is overdue from customers",
        "${amount} is overdue from customers"
    ],
    arDue: ["Due from customers", "Customers owe nothing in ${currency}", "Customers owe ${amount}"],
    apDue: ["Due to suppliers", "Nothing in ${currency} is owed to suppliers", "${amount} is owed to suppliers"],
    // an account without a statement counts as nothing there, so this never says that an account is empty
    bankBalance: ["Bank balance", LAST_STATEMENTS, LAST_STATEMENTS]
}
/** By key: what the others are called, and how they say what they found. */
const OTHERS = {
    racks: ["Racks", ({about}) => about.summary],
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
                      .join(", ")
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
    ],
    hoursWeek: [
        "Hours this week",
        ({value, of}) =>
            of
                ? say("${value} of ${of} hours are logged this week", {value: number(value), of: number(of)})
                : value
                  ? say("${value} hours are logged this week", {value: number(value)})
                  : L("No hours are logged this week")
    ],
    timer: [
        "Timer",
        ({state, value, about}) =>
            state === "zero"
                ? L("No timer is running")
                : say("Your timer runs on ${title}: ${hours} h ${minutes} min so far", {
                      title: about.title,
                      hours: Math.floor(value / 60),
                      minutes: Math.round(value % 60)
                  })
    ]
}
const number = value => ec.l10n.format(value, "#,##0.##")
const labelOf = key => L((WORDS[key] || AMOUNTS[key] || OTHERS[key])[0])

/** What a reading says that was read, whenever that was. */
function saidOf(reading) {
    const {key, value, late, currencyUomId} = reading
    if (OTHERS[key]) return OTHERS[key][1](reading)
    if (AMOUNTS[key]) {
        const [, none, some] = AMOUNTS[key]
        return say(value ? some : none, {amount: ec.l10n.formatCurrency(value, currencyUomId), currency: currencyUomId})
    }
    const [, none, one, many] = WORDS[key],
        said = !value ? L(none) : value === 1 ? L(one) : say(many, {count: number(value)})
    if (!late) return said
    return key === "putaway"
        ? say("${said}, ${late} since before today", {said, late: number(late)})
        : say("${said}, ${late} overdue", {said, late: number(late)})
}

/** The one sentence of a reading, in the user's language: its card, its label, what is read aloud and the text twin all say it. */
function sentenceOf(reading) {
    const {key, state, note, asOf} = reading,
        label = labelOf(key)
    if (state === "failed") return say("${label}: Reading unavailable", {label})
    if (state === "withheld") return say("${label}: not shown to you", {label})
    if (state === "missing") return note ? `${label}: ${note}` : say("${label}: nothing to read", {label})
    const said = saidOf(reading)
    return state === "stale" ? say("${said} (last known, ${time})", {said, time: timeOf(asOf)}) : said
}
const timeOf = asOf => ec.l10n.format(new Date(asOf), "HH:mm")

const wordsOf = reading => ({
    label: labelOf(reading.key),
    text: sentenceOf(reading),
    rows: Array.from(reading.rows || [], row => ({...row, text: rowText(row)}))
})

/** The scope of a room's readings with its words: whose they are, or what has to be chosen and where. */
const scopeText = ({note, screen, ...scope}) => ({
    ...scope,
    text: scope.facilityName || scope.organizationName || note || null,
    path: screen || null
})

/** The keys that have words, for what checks the sources. */
const worded = () => [WORDS, AMOUNTS, OTHERS].flatMap(Object.keys)

// ----- The room as text -----

/** What a check of the close says beside its name, where it is not clear. */
const CHECKS = {blocked: "blocks the close", warning: "to review", unavailable: "could not be run"}
const rowText = ({title, state}) => (CHECKS[state] ? `${title}: ${L(CHECKS[state])}` : title)
/** The lines below a reading's sentence: its first items, those overdue, each aisle, or each check that is not clear. */
const rowsOf = ({rows}) =>
    Array.from(rows || []).flatMap(({title, state, path, parameters}) =>
        state === "clear" ? [] : [{text: rowText({title, state}), path, parameters}]
    )

/** The room as the page of screen/village/Room.xml has it: by zone, its stations in walking order, each with its sentences and their ways,
 *  its books and its blank slips. room is view()'s answer; readings are those that were read, with `scope`, for which what has to be
 *  chosen first is said once, above them all. */
function text(room, {readings, scope} = {}) {
    const byKey = new Map(Array.from(readings || []).map(reading => [reading.key, reading])),
        isSaidAbove = ({state, note}) => state === "missing" && !!scope?.path && note === scope.text
    const lineOf = reading => ({
        text: reading.text,
        path: reading.open || reading.state === "missing" ? null : reading.path,
        parameters: reading.parameters,
        open: reading.open || (reading.state === "missing" && reading.path ? L("Open it") : null),
        openPath: reading.path,
        rows: rowsOf(reading)
    })
    const station = ({title, books, slips, readings: keys, card}) => {
        const read = keys.map(key => byKey.get(key)).filter(Boolean)
        return {
            title,
            text: card?.text || "",
            lines: read.filter(reading => !isSaidAbove(reading)).map(lineOf),
            books,
            slips,
            links: card?.links || []
        }
    }
    const characters = zone =>
            room.layout.characters.flatMap(({id, zone: of}) => (of === zone ? room.characters.filter(one => one.id === id) : [])),
        zones = room.layout.zones.filter(({title}) => title)
    return zones.map(({id, title, access}) => ({
        id,
        title,
        // a bay that says nothing to them has its books alone
        isReadOnEntry: access === "bay" && room.stations.some(({zone, readings: keys}) => zone === id && keys.length > 0),
        stations: [
            ...room.stations
                .filter(({zone}) => zone === id)
                // a bay is called as the one station in it
                .map(one => (one.title === title ? {...one, title: ""} : one))
                .map(one =>
                    station(
                        room.layout.stations.find(each => each.id === one.id).kind === "index" ? {...one, books: room.index} : one
                    )
                ),
            ...characters(id).map(({title: name, text: said, links}) => ({
                title: name,
                text: said,
                lines: [],
                books: links.filter(({path}) => path).map(({label, path}) => ({title: label, path})),
                slips: [],
                links: links.filter(({url}) => url)
            }))
        ]
    }))
}

;({view, countersOf, sitePage, text, sentenceOf, wordsOf, labelOf, scopeText, timeOf, worded})
