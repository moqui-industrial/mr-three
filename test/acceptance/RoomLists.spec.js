// Every reading of the rooms (service/ironstone/three/rooms/) against the page it opens, for people who between them have all of them: a sentence
// that is a link says as many as the list has that it opens, with the parameters it gives, and so does its link to those overdue; a figure
// with a link beside it is the figure that page shows, or that of the card on the app's Home which opens the same page. Each way out of a
// reading opens for who is shown it, and nobody who may go in finds a room that says nothing. And each room
// holds the whole of its app for who has it all. What is known of each room is in test/rooms/. The rules of a reading are
// RoomSources.spec's, and those of a room Rooms.spec's.
// Run: ./moq accept mr-three --spec RoomLists
const {call, inside, store, join, rowsOf: rowsOfList} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const VILLAGE = "component://mr-three/screen/village.xml"
const TOWN = ec.resource.script("component://mr-three/script/Town.js"),
    ROOMS = TOWN.layout()
        // the works' houses are gardens where the components for development are not loaded
        .houses.filter(({id, app}) => TOWN.room(id) && ec.screen.pathTarget("", "apps/" + app) === "screen")
        .map(({id, app}) => ({house: id, app, ...ec.resource.script(`component://mr-three/test/rooms/${id}.js`)}))
const sources = ec.resource.script("component://mr-three/service/ironstone/three/RoomSources.js"),
    room = ec.resource.script("component://mr-three/script/Room.js"),
    readState = asked => inside(VILLAGE, () => call("ironstone.three.SpaceServices.get#SpaceState", asked))

const stateOf = asked => {
    const {readings, ...answer} = readState(asked)
    return {...answer, readings: Array.from(readings)}
}

/** The page as the person is sent it for the terminal, or its rows as text. */
function pageOf({path, parameters}, mode = "tui") {
    ec.artifactExecution.enableAuthz()
    try {
        const {output, errorMessages} = screenTest("apps")
            .renderMode(mode)
            .render(path, {...parameters, pageNoLimit: "true"}, null)
        return errorMessages.length ? errorMessages.join() : output
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
/** The first part of a page as the terminal is sent it that is what is asked for. */
function partOf(node, isIt) {
    if (!node || typeof node !== "object") return null
    if (isIt(node)) return node
    for (const part of Object.values(node)) {
        const found = partOf(part, isIt)
        if (found) return found
    }
    return null
}
/** Every part of a page as the terminal is sent it that is what is asked for. */
const partsOf = (node, isIt) =>
    !node || typeof node !== "object"
        ? []
        : [...(isIt(node) ? [node] : []), ...Object.values(node).flatMap(part => partsOf(part, isIt))]
/** What a page shows, for `counts` of a room's file: the rows of one of its lists, each the texts of its cells, the value of one of its cards,
 *  all the cards of a section, and what it says of something: the match of the first of its texts, titles and buttons that has one. */
function shownAt(link) {
    const page = JSON.parse(pageOf(link)),
        textOf = cell =>
            cell && typeof cell === "object" ? (cell.text ?? Object.values(cell).map(textOf).join(" ")) : String(cell ?? "")
    return {
        rows(list) {
            const found = partOf(page, ({t, name}) => t === "formList" && name === list)
            if (!found) throw new Error(`${link.path} has no list ${list}`)
            return found.rows.map(({cells}) => cells.map(textOf))
        },
        card: called => partOf(page, ({t, title}) => t === "numberCard" && title === called)?.value,
        cardsOf: called =>
            partsOf(
                partOf(page, ({t, name}) => t === "section" && name === called),
                ({t}) => t === "numberCard"
            ).map(({title, value}) => ({title, value})),
        said: pattern => {
            const textIn = ({text, title, button}) =>
                    [text, title, button].find(one => typeof one === "string" && pattern.test(one)),
                found = partOf(page, textIn)
            return found && pattern.exec(textIn(found))
        }
    }
}
/** How many rows the first list of a page has that has pages; by its rows as text for one that has none in the terminal. */
function rowsOf(link, byRows = []) {
    if (byRows.includes(link.path)) return pageOf(link, "csv").trim().split("\n").length - 1
    return partOf(JSON.parse(pageOf(link)), ({t, paging}) => t === "formList" && paging)?.paging.count ?? null
}
/** The labels of the forms for something new that the shell offers the user, by app. */
const formsOf = () =>
    Object.fromEntries(
        ec.screen
            .makeTest()
            .rootScreen("component://webroot/screen/webroot.xml")
            .render("shellData", {}, null)
            .jsonObject.apps.map(({name, providers}) => [name, (providers.quickCreate || []).map(({label}) => label).sort()])
    )
/** Run with the rights of the person alone. */
function asPerson(username, run) {
    login(username)
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.artifactExecution.disableAuthz()
    }
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        join(
            Object.fromEntries(
                ROOMS.flatMap(({readers, whole}) => [whole, ...readers.map(([name]) => name)]).map(name => [name, []])
            )
        )
        for (const [entity, fields] of ROOMS.flatMap(({data = []}) => data)) store(entity, fields)
        for (const {prepare} of ROOMS) prepare?.(call)
    },
    cleanupSpec() {
        login("john.doe")
    }
})

/** What the readings of a room say against their pages: which of them had something to compare, and what does not agree. */
function compared({
    app,
    house,
    readers,
    parts = {},
    shown = {},
    counts = {},
    cards = {},
    uncompared = [],
    byRows,
    lists = {},
    without = {}
}) {
    const seen = {},
        wrong = [],
        opened = {},
        bayOf = key => Object.keys(parts).find(part => parts[part].includes(key))
    for (const [username, asked] of readers) {
        login(username)
        const {readings, refreshSeconds} = readState({room: house, ...asked})
        // a house of books alone has nothing to say
        if (!readings.length && Object.keys(sources.kinds(app)).length) wrong.push({username, says: "nothing"})
        // a bay's are read as a part, and once
        if (!!asked.part !== (refreshSeconds == null)) wrong.push({asked, refreshSeconds})
        for (const reading of Array.from(readings)) {
            const {key, value, late, open, path, rows} = reading
            // the ways out of it, each page once: any of its records stands for the others
            for (const link of [reading, ...Array.from(rows).filter(({path: to}) => to)]) {
                const page = `${username} ${link.path}`
                opened[page] = opened[page] ?? pageOf(link)
                if (!opened[page].startsWith("{")) wrong.push({key, page, answers: opened[page].slice(0, 300)})
            }
            if (asked.part !== bayOf(key)) wrong.push({asked, key})
            // a list with a row for one of them at least
            seen[key] = seen[key] || (uncompared.includes(key) && !!open) || !!value
            const check = (what, says, shows) => says === shows || wrong.push({username, key, what, says, shows})
            if (shown[key]) {
                const text = shown[key](reading)
                if (value != null && !pageOf(reading).includes(text)) wrong.push({username, key, text})
            }
            if (counts[key] && value != null) check("page", value, counts[key](shownAt, reading))
            if (open && ![shown, counts, cards].some(known => known[key]) && !uncompared.includes(key))
                wrong.push({key, says: "a figure with its page beside it, which nothing compares"})
            if (cards[key]) {
                const {path: at, title: called, says} = cards[key],
                    home = JSON.parse(pageOf({...reading, path: at})),
                    card = partOf(home, ({t, title}) => t === "numberCard" && title === called)
                check("card", says(reading), card?.value)
                check("card's page", "/apps/" + path, card?.url.split("?")[0])
                check("page has rows", true, rowsOf(reading, byRows) > 0)
            }
            // one that has nothing to count for says why
            check("without", (without[username] || []).includes(key), value == null)
            if (open || value == null) continue
            check("rows", value, lists[key] ? rowsOfList({...reading, key: lists[key]}) : rowsOf(reading, byRows))
            if (late != null && rows.length) check("late", late, rowsOf(Array.from(rows).find(row => row.path === path), byRows)) // prettier-ignore
        }
    }
    return {seen, wrong}
}

feature("each reading of a room is what the page it opens shows", {
    when() {
        return {rooms: ROOMS.map(({empty = [], ...known}) => ({app: known.app, empty, ...compared(known)}))}
    },
    then({rooms}) {
        assert.deepEqual(
            rooms.flatMap(({wrong}) => wrong),
            []
        )
        for (const {app, empty, seen} of rooms) {
            // none is left out, each list had a row to count, and each reading has its words
            const keys = Object.keys(sources.kinds(app)).sort()
            assert.deepEqual(Object.keys(seen).sort(), keys)
            assert.deepEqual([app, Object.keys(seen).filter(key => !seen[key] && !empty.includes(key))], [app, []])
            assert.deepEqual(room.worded(app).sort(), keys)
        }
    }
})

feature("a room has every section and every form of its app at a station, for one who has all of them", {
    when() {
        return {
            rooms: ROOMS.map(({house, app, whole}) =>
                asPerson(whole, () => ({
                    ...{house, forms: formsOf()[app] || []},
                    answer: screenTest("apps/village").render("Town/room", {house}, null).jsonObject,
                    door: screenTest("apps")
                        .render("village/Map/town", {}, null)
                        .jsonObject.houses.find(({id}) => id === house)
                }))
            )
        }
    },
    then({rooms}) {
        const idsOf = list => list.map(({id}) => id)
        // the shell's list is there: without it a room without a form would agree
        rooms.some(({forms}) => forms.length > 4)
        for (const {house, forms, answer, door} of rooms) {
            const {stations, index, layout, path} = answer
            assert(door.room === "whole" && path === door.path, house)
            assert.deepEqual(idsOf(stations), idsOf(TOWN.room(house).json.stations))
            const held = stations.flatMap(({books}) => books.map(({path: to}) => to.split("/")[1]))
            assert.deepEqual(index.map(({name}) => name).filter(name => !held.includes(name)), [], house) // prettier-ignore
            assert(layout.shapes.length === 0, house)
            assert.deepEqual(stations.flatMap(({slips}) => slips.map(({label}) => label)).sort(), forms, house)
        }
    }
})

feature(
    "in Sales nothing is to be chosen: its stations read over all of the person's organizations as its Home does, or in the one asked for",
    {
        when() {
            const ORGANIZATION = "ORG_ZIZI_RETAIL"
            login("sales.rep")
            const {organizationPartyIds} = call("ironstone.sales.ContextServices.get#SharedContext"),
                {counters} = call("mantle.sales.SalesWorkspaceServices.get#SalesHome")
            return {
                organizations: organizationPartyIds.length,
                home: Object.fromEntries(Array.from(counters, ({counterKey, count}) => [counterKey, Number(count)])),
                all: stateOf({room: "bargain"}),
                one: stateOf({room: "bargain", organizationPartyId: ORGANIZATION})
            }
        },
        then({organizations, home, all, one}) {
            organizations > 1
            assert.deepEqual(Object.fromEntries(all.readings.map(({key, value}) => [key, value])), home)
            assert.deepEqual(all.scope, {organizationName: "Your organizations", text: "Your organizations", path: null})
            const asked = ({readings}) => [...new Set(readings.map(({parameters}) => parameters.organizationPartyId))]
            assert.deepEqual([asked(all), asked(one)], [[undefined], ["ORG_ZIZI_RETAIL"]])
            all.readings.concat(one.readings).every(({state}) => ["ok", "zero"].includes(state))
            one.scope.text !== all.scope.text
        }
    }
)
