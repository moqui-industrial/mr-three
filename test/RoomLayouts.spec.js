// The layouts of the rooms (mod/millrace/world/<house>.json) against the apps they are of: what a decoration reads is a reading of that app
// and of that kind, each once and none left out; it stands where whoever may read it has a station; and the sections of a station and the page
// of a counter are there, and so are the pages that the guided walks have to try. Without this a wrong name is only an empty place in a room. How a layout is drawn and walked is client/Rooms.spec's.
// Run: ./moq test mr-three --spec RoomLayouts
const {sitePage} = ec.resource.script("component://mr-three/script/Room.js"),
    {layout, room} = ec.resource.script("component://mr-three/script/Town.js"),
    {find} = ec.resource.script("component://mr-three/script/Acts.js"),
    {kinds} = ec.resource.script("component://mr-three/service/ironstone/three/RoomSources.js")
/** What the specs know of a room: test/rooms/<house>.js. */
const known = house => ec.resource.script(`component://mr-three/test/rooms/${house}.js`)

const isFile = path =>
    ["mr-boss", "tools"].some(from => ec.resource.getLocationReference(`component://${from}/screen/${path}.xml`).exists)

/** What a layout and its app say of each other, by house. */
function compared({id, app}) {
    const found = room(id)
    if (!found) return []
    const {space, of, stations, decorations, counters} = found.json,
        read = kinds(app),
        // these stand at another page than the one that guards them: who has the one has the other too
        {elsewhere = []} = known(id),
        // a file among the app's screens is one of them, and is not read for it; what has none there is looked up as an address is
        isThere = path =>
            isFile(`${app[0].toUpperCase()}${app.slice(1)}/${path}`) ||
            ec.screen.pathTarget("", `apps/${app}/${path}`) === "screen",
        isHeld = ({station, reading}) =>
            stations
                .find(one => one.id === station)
                .screens.some(path => `${read[reading]?.screen}/`.startsWith(`${app}/${path}/`))
    return [
        {
            named: [space, of],
            house: [id, app],
            drawn: decorations.map(({reading, kind}) => `${reading} ${kind}`).sort(),
            readings: Object.entries(read).map(([key, {kind}]) => `${key} ${kind}`).sort(), // prettier-ignore
            astray: decorations.filter(one => !elsewhere.includes(one.reading) && !isHeld(one)).map(({reading}) => reading),
            // what is offered at a station is an act of this app that is taken there
            lost: [
                ...stations.flatMap(({acts: names = []}) => names).filter(name => !find(name, app)),
                ...stations.flatMap(({screens}) => screens).filter(path => !isThere(path)),
                ...(counters || []).filter(counter => !sitePage(app, counter)).map(({id: counter}) => counter)
            ]
        }
    ]
}

spec({
    setupSpec() {
        login("john.doe")
    }
})

feature("what a layout names of its app is there, and each reading of the app has its place where it is found", {
    when() {
        const houses = layout().houses.filter(({id}) => room(id)),
            isInstalled = ({app}) => ec.screen.pathTarget("", "apps/" + app) === "screen"
        return {
            rooms: houses.filter(isInstalled).flatMap(compared),
            gardens: houses.filter(house => !isInstalled(house)).map(({app}) => app)
        }
    },
    then({rooms, gardens}) {
        rooms.length > 0
        // of the components for development, which an installation may be without; any other app has to be there
        assert.deepEqual(
            gardens.filter(app => !["dev", "gallery"].includes(app)),
            []
        )
        for (const {named, house, drawn, readings, astray, lost} of rooms)
            assert.deepEqual([named, drawn, astray, lost], [house, readings, [], []])
    }
})

feature("every page that a guided walk has to try is there", {
    when() {
        const {written} = ec.resource.script("component://mr-three/script/Walks.js"),
            pages = written().flatMap(({stops}) => stops.flatMap(stop => stop.try?.screen ?? []))
        return {pages, lost: pages.filter(path => ec.screen.pathTarget("", "apps/" + path) !== "screen")}
    },
    then({pages, lost}) {
        pages.length > 20
        lost == []
    }
})
