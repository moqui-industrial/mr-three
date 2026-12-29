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
    cast = ec.resource.script("component://mr-three/script/Cast.js"),
    words = ec.resource.script("component://mr-three/script/Words.js"),
    {mayVisit} = ec.resource.script("component://mr-three/script/Entry.js"),
    {cut} = ec.resource.script("component://mr-three/script/RoomCut.js"),
    help = ec.resource.script("component://mr-three/script/Help.js"),
    {ofApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomSources.js"),
    {say, number} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")
const L = text => words.say(text, town.WORLD)

// ----- The room -----

/** The kinds of station that are no place of a section named by the layout: the index has them all. */
const OPEN_KINDS = ["index", "counter"]

/** The app's sections in the order of its menu, as books. A layout may name a page of a section too (Receiving/Putaway). menuOf answers the menu
 *  below a page of the apps, for who has asked for it already. */
function booksOf(sri, app, menuOf = path => sri.getMenuItems("/apps/" + path)) {
    const listed = path =>
        Array.from(menuOf(path) || [])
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

/** The pages of a room by their names, find(name, of): of the room's own app, or of that of a mod which has a station there (ModPatch.js); none of an app that
 *  is not open to the person. */
function finderOf(sri, {app, json, isOpen, menuOf}, own = isOpen ? booksOf(sri, app, menuOf).find : () => null) {
    const guests = {}
    const isTheirs = of => doors.door(of, (guests.apps ||= doors.apps(sri))).door === "open"
    return (name, of) => {
        if (!of || of === app) return own(name)
        if (!json.guests?.includes(of)) return null
        guests[of] ||= isTheirs(of) ? booksOf(sri, of, menuOf) : {find: () => null}
        return guests[of].find(name)
    }
}

/** The forms for something new that the app offers the person, each with the section it belongs to. */
function slipsOf(sri, app) {
    const {sections} = ofApp(app),
        provider = Array.from(sri.getShellProviders("quickCreate")?.apps || []).find(({name}) => String(name) === app)
    return Array.from(provider?.providers?.quickCreate || [], ({kind, label, url}) => {
        const [address, query] = String(url || "").split("?"),
            // under the apps root, whichever client the address is for
            path = address.replace(/^\/?[a-z]*apps\//, "")
        return {
            kind,
            section: sections[kind] || path.split("/")[1],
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

/** The page of the public site that a counter of an app's room opens: which app of the site, and where in it. */
const sitePage = (of, {app, path}) => ofApp(of).sitePages[path ? `${app}/${path}` : app]
/** The counters of a room that lead somewhere: those of the site the installation names (three@pass-site), once it is published, whose app
 *  the site has. Whether mr-pass is here is not asked: the site is Mantle's, and another server may be the one that serves it. */
function countersOf(of, counters, siteId = ec.factory.getConfValue("three@pass-site")) {
    if (!siteId || !counters?.length) return []
    const artifacts = ec.artifactExecution,
        already = artifacts.authzLocked() || artifacts.disableAuthz()
    try {
        const site = ec.entity.find("mantle.public.PublicSite").condition("siteId", siteId).one()
        if (site?.statusId !== "PsiPublished") return []
        const {pageUrl} = ec.resource.script("component://mr-mantle/service/mantle/public/PublicApps.js")
        return counters.flatMap(({id, station, app, path}) => {
            const page = sitePage(of, {app, path}),
                url = page && pageUrl(siteId, page.app, page.path)
            return url ? [{id, station, label: L(page.label), url}] : []
        })
    } finally {
        if (!already) artifacts.enableAuthz()
    }
}

/** What of a room is not for the person: `closed`, the zones they may not enter, a bay among them where none of its sections is theirs, and
 *  `plain`, the stations that have sections and none of theirs. find is finderOf's; it finds nothing for who has not the app. */
function shutOf(json, isOpen, find) {
    const stations = json.stations || [],
        isEmpty = ({kind, screens, app}) =>
            !OPEN_KINDS.includes(kind) && screens?.length && !screens.some(name => find(name, app)),
        isClosed = isOpen
            ? ({id, access}) => access === "bay" && !stations.some(station => station.zone === id && !isEmpty(station))
            : ({access}) => access === "back"
    return {
        closed: json.zones.filter(isClosed).map(({id}) => id),
        plain: stations.filter(isEmpty).map(({id}) => id)
    }
}
/** The stations of a room that are there for the person, by their ids. */
function stationsFor(sri, {app, json, isOpen, menuOf}) {
    const {closed, plain} = shutOf(json, isOpen, finderOf(sri, {app, json, isOpen, menuOf}))
    return cut(json, {closed, plain}).stations.map(({id}) => id)
}

/** The room of a house as it is written, for the person: with what the mods put into it that they may know of, and null for a house that they may not. */
const fileOf = (sri, house) => town.told(sri).room(house)
/** The house of a room that is there for the person, and what of it is theirs: `isOpen`, whether they have its app, and `hasFront`. Null where
 *  there is no room for them: a house without one, a garden, and a room that is all staff room to someone without the app. */
function roomOf(sri, house) {
    const said = town.told(sri),
        file = said.room(house)
    if (!file) return null
    const {app, title} = said.house(house),
        {json} = file,
        {door, appTitle} = doors.door(app, doors.apps(sri)),
        isOpen = door === "open",
        hasFront = json.zones.some(({access}) => access === "front")
    if (door === "garden" || door === "none" || (!isOpen && !hasFront)) return null
    return {app, title, json, appTitle, isOpen, hasFront}
}

/** The zones of a room for who may stand where and who sees whom there (Presence.js), or null where there is no room for the person: each with
 *  its area, whether they may enter it, and how they see those in it. The front is seen in full by all; the back in full with the app, and
 *  through the glass without it; a bay by nobody but those who may enter it. The first that holds a place is its zone, so a bay comes before
 *  the back it is in, and the line of the glass is the back's. A bay that the room as it is sent has not (RoomCut.js) is not here either. A visitor
 *  is told nothing of who is behind the glass, though those see them (`seen`). */
function zonesOf(sri, house) {
    const found = roomOf(sri, house)
    if (!found) return null
    const {app, json, isOpen} = found,
        {closed, plain} = shutOf(json, isOpen, finderOf(sri, {app, json, isOpen})),
        there = cut(json, {closed, plain}).zones.map(({id}) => id),
        ORDER = ["bay", "back", "front"],
        isVisit = mayVisit(),
        // how those in a zone are seen by who may not enter it
        through = access => (access !== "back" ? {sees: "none"} : isVisit ? {sees: "none", seen: true} : {sees: "veiled"})
    return {
        size: json.size,
        zones: json.zones
            .filter(({id}) => there.includes(id))
            .sort((a, b) => ORDER.indexOf(a.access) - ORDER.indexOf(b.access))
            .map(({id, access, area}) => {
                const enters = access === "front" || (isOpen && !closed.includes(id))
                return {id, access, area, enters, ...(enters ? {sees: "full"} : through(access))}
            })
    }
}

/** The room of a house for the person, or null where there is none for them (roomOf). sri is the calling screen's. */
function view(sri, house) {
    const found = roomOf(sri, house)
    if (!found) return null
    const {app, title, json, appTitle, isOpen, hasFront} = found,
        said = town.told(sri),
        isVisit = mayVisit()

    const {index, find: own} = isOpen ? booksOf(sri, app) : {index: [], find: () => null},
        find = finderOf(sri, {app, json, isOpen}, own),
        slips = isOpen ? slipsOf(sri, app) : [],
        keys =
            isOpen || json.guests
                ? ec.resource.script("component://mr-three/service/ironstone/three/Space.js").keysOf(app, json.guests)
                : [],
        booksAt = Object.fromEntries(
            (json.stations || []).map(({id, screens, app: of}) => [
                id,
                (screens || []).map(name => find(name, of)).filter(Boolean)
            ])
        )
    const bays = json.zones.filter(({access}) => access === "bay").map(({id}) => id),
        {closed, plain} = shutOf(json, isOpen, find),
        // what waits there for who is signed in themselves, whoever they are (FrontSources.js), and the page of the village a counter opens in, if any
        front = ec.resource.script("component://mr-three/service/ironstone/three/FrontSources.js"),
        counters = countersOf(app, json.counters).map(one => {
            const page = front.pageOf(house, one.id)
            return page ? {...one, page} : one
        }),
        linkOf = ({label, url, page}) => ({label, url, ...(page ? {page} : {})}),
        cards = ofApp(app),
        offered = isVisit ? help.offer() : null,
        // a character that a mod put here is of its app
        appOf = id => (json.characters || []).find(one => one.id === id)?.app || app
    const layout = cut(json, {
        closed,
        plain,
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
        if (kind === "counter") station.readings.push(...front.keysAt(house, id))
        if (kind === "counter")
            station.card = {
                text: L(here.length ? cards.counters[id] : "The counter is closed."),
                links: here.map(linkOf)
            }
        return station
    })
    return {
        house,
        title: L(title),
        // said to every visitor, whether anybody is there or not, so that it tells nothing of that
        ...(isVisit ? {visit: true, notice: L("Whoever works here can see you from behind the glass.")} : {}),
        ...(appTitle ? {appTitle} : {}),
        ...(isOpen ? {path: app} : {}),
        layout,
        zones: {...(hasFront ? {front: true} : {}), back: isOpen ? "open" : "closed"},
        bays: isOpen ? Object.fromEntries(bays.map(id => [id, closed.includes(id) ? "closed" : "open"])) : {},
        stations,
        index,
        counters,
        characters: layout.characters.map(({id, station, title: name}) => {
            const of = appOf(id),
                {text, pages: known = []} = (of === app ? cards : ofApp(of)).characters[id] || {},
                asked = !isVisit && cast.askAt(house, id, name => (name === app ? isOpen : doors.door(name, doors.apps(sri)).door === "open"), said), // prettier-ignore
                other = asked?.fallback && find(asked.fallback.slice(asked.fallback.indexOf("/") + 1), of)
            return {
                id,
                station: station || null,
                title: name,
                text: L(text) || "",
                // how they are asked, and the page to read where Assist does not open
                ask: asked ? {agentId: asked.agentId, other: other ? {title: other.title, path: other.path} : null} : null,
                // what a visitor asks, of the one who answers them; where that is off nothing says that it could be on
                ...(offered && help.isAt(house, id) ? {help: offered} : {}),
                links: [
                    ...known
                        .map(name => find(name, of))
                        .filter(Boolean)
                        .map(({title: label, path}) => ({label, path, parameters: {}})),
                    ...counters.filter(one => one.station === station).map(linkOf)
                ]
            }
        })
    }
}

// ----- What a reading says -----

/** What the app has for a key; a source of a mod may answer one for which it has none, which is then called by its key and says its figure. */
const wordsFor = (app, key) => ofApp(app).words[key] || [key]
const labelOf = (app, key) => L(wordsFor(app, key)[0])

/** What a reading says that was read, whenever that was. A sentence is a function of the reading, or one for none, for one and for many,
 *  or one for a figure of nothing and one for another: a balance and a trend say both of theirs, and a trend has a third for a figure alone,
 *  as the time before is not always known. */
function saidOf(app, reading) {
    const {kind, value, late, unit, currencyUomId, other, before, of} = reading,
        isTrend = kind === "trend",
        [, none, one, many, ofLate] = wordsFor(app, reading.key)
    if (none === undefined) return `${labelOf(app, reading.key)}: ${number(value)}`
    if (typeof none === "function") return none(reading)
    if (isTrend || !many) {
        const written = each =>
            each == null
                ? ""
                : unit === "money" || currencyUomId
                  ? ec.l10n.formatCurrency(each, currencyUomId)
                  : unit === "share"
                    ? ec.l10n.format(each, "#,##0%")
                    : number(each)
        const figures = {
            amount: written(value),
            other: written(other),
            before: written(before),
            of: written(of),
            currency: currencyUomId
        }
        return say(isTrend && before == null ? many : value || other || before ? one : none, figures)
    }
    const said = !value ? L(none) : value === 1 ? L(one) : say(many, {count: number(value)})
    return late ? say(ofLate || "${said}, ${late} overdue", {said, late: number(late)}) : said
}

/** The one sentence of a reading of an app's room, in the user's language: its card, its label, what is read aloud and the text twin all
 *  say it. */
function sentenceOf(app, reading) {
    const {key, state, note, asOf} = reading,
        label = labelOf(app, key)
    if (state === "failed") return say("${label}: Reading unavailable", {label})
    if (state === "withheld") return say("${label}: not shown to you", {label})
    if (state === "missing") return note ? `${label}: ${note}` : say("${label}: nothing to read", {label})
    const said = saidOf(app, reading)
    return state === "stale" ? say("${said} (last known, ${time})", {said, time: town.timeOf(asOf)}) : said
}

const wordsOf = (app, reading) => ({
    label: labelOf(app, reading.key),
    text: sentenceOf(app, reading),
    rows: Array.from(reading.rows || [], row => ({...row, text: rowText(row)}))
})

/** The scope of a room's readings with its words: whose they are, or what has to be chosen and where. */
const scopeText = ({note, screen, ...scope}) => ({
    ...scope,
    text: scope.facilityName || scope.organizationName || note || null,
    path: screen || null
})

/** The keys of an app that have words, for what checks the sources. */
const worded = app => Object.keys(ofApp(app).words)

// ----- The room as text -----

/** What a check of the close says beside its name, where it is not clear. */
const CHECKS = {blocked: "blocks the close", warning: "to review##Town", unavailable: "could not be run"}
const rowText = ({title, state}) => (CHECKS[state] ? `${title}: ${L(CHECKS[state])}` : title)
/** The lines below a reading's sentence: its first items, those overdue, each aisle, or each check that is not clear. */
const rowsOf = ({rows}) =>
    Array.from(rows || []).flatMap(({title, state, isSaid, path, parameters}) =>
        state === "clear" || isSaid ? [] : [{text: rowText({title, state}), path, parameters}]
    )

const isSamePage =
    ({open, openPath, parameters}) =>
    other =>
        !!open &&
        other.open === open &&
        other.openPath === openPath &&
        JSON.stringify(other.parameters) === JSON.stringify(parameters)

/** The room as the page of screen/village/Room.xml has it: by zone, its stations in walking order, each with its sentences and their ways,
 *  its books and its blank slips. room is view()'s answer; readings are those that were read, with `scope`, for which what has to be
 *  chosen first is said once, above them all; acts are what can be done at its stations by now. */
function text(room, {readings, scope, acts} = {}) {
    const byKey = new Map(Array.from(readings || []).map(reading => [reading.key, reading])),
        isSaidAbove = ({state, note}) => state === "missing" && !!scope?.path && note === scope.text
    const lineOf = reading => ({
        text: reading.text,
        path: reading.open || reading.state === "missing" ? null : reading.path,
        parameters: reading.parameters,
        open: reading.open || (reading.state === "missing" && reading.path ? L("Open it") : null),
        openPath: reading.path,
        // out of the apps, on the public site
        url: (["ok", "zero"].includes(reading.state) && reading.url) || null,
        rows: rowsOf(reading)
    })
    const station = ({id, title, books, slips, readings: keys, card}) => {
        const read = keys.map(key => byKey.get(key)).filter(Boolean),
            lines = read.filter(reading => !isSaidAbove(reading)).map(lineOf)
        return {
            title,
            text: card?.text || "",
            // one page that several of them lead to is named after the last
            lines: lines.map((line, at) => (lines.slice(at + 1).some(isSamePage(line)) ? {...line, open: null} : line)),
            acts: Array.from(acts || [])
                .filter(offer => offer.station === id)
                .map(({act, parameters, title: name, note, confirm}) => ({
                    act,
                    title: name,
                    note: note || "",
                    confirm,
                    json: JSON.stringify(parameters)
                })),
            books,
            slips,
            links: card?.links || []
        }
    }
    const {facilityId, organizationPartyId} = scope || {}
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
            ...characters(id).map(({title: name, text: said, station: at, ask, help: offered, links}) => ({
                title: name,
                text: said,
                ask: ask && {
                    agentId: ask.agentId,
                    title: say("Ask ${name}", {name}),
                    // what Assist is told of where they ask
                    json: JSON.stringify({house: room.house, station: at, facilityId, organizationPartyId})
                },
                help: offered || null,
                lines: [],
                acts: [],
                books: links.filter(({path}) => path).map(({label, path}) => ({title: label, path})),
                slips: [],
                links: links.filter(({url}) => url)
            }))
        ]
    }))
}

;({view, fileOf, zonesOf, stationsFor, countersOf, sitePage, text, sentenceOf, wordsOf, labelOf, scopeText, worded})
