// The town as the server knows it: its layout, read from the world's own file, and what a browser, the directory and a basket need
// of it for the user. The layout is the only place where a house or a street is written, and it is sent through the village's
// transitions only, so nobody reads it as a file.
// hemp: mr-three:outline/TownDirectory
const WORLD = "millrace"
const LAYOUT = "component://mr-three/mod/millrace/world/exterior.json"
const VENUES = "component://mr-three/mod/venues"
const PALETTE = "component://mr-three/screen/threestatic/kits/palette.json"
const VILLAGE = "component://mr-three/screen/village.xml"
/** How much of a preference that is a list is read. */
const LONG = 400
/** The app at the map table by the gate; it has no house. */
const MAPS = "maps"

const {kept, oneOf} = ec.resource.script("component://mr-three/script/Files.js")
const L = text => (text ? ec.l10n.localize(text) : text)

/** The layout as it is written, for the server: exterior.json parsed. Without it there is no town, so a fault of it is an error. */
const layout = () => kept(LAYOUT).json

/** What is wrong with a room for all who read it; js/pure/room-check.mjs has the rest, for the specs. */
const roomFault = ({zones}) => (Array.isArray(zones) && zones.length ? null : "a room has one zone or more")
/** The room behind a house's door as it is written, `{json}`, or null for a house that is not in the town, or has none that can be read. */
function room(house) {
    if (!layout().houses.some(({id, app}) => id === house && app)) return null
    const location = `component://mr-three/mod/${WORLD}/world/${house}.json`
    return ec.resource.getLocationReference(location).exists ? oneOf(location, roomFault) : null
}
/** The room of a meeting as it is written, `{json}`, or null where there is none: a venue's by its id, else the small one behind the meeting door of
 *  a house, which is furnished as that house is. */
function meetingRoom({worldId, placeId}) {
    const location = `component://mr-three/mod/${worldId ? `venues/${worldId}/room` : `${WORLD}/world/meeting`}.json`
    if ((worldId && !venues().some(venue => venue.worldId === worldId)) || !ec.resource.getLocationReference(location).exists)
        return null
    const json = oneOf(location, roomFault)?.json,
        trade = !worldId && placeId && room(placeId)?.json.trade
    return json ? {json: trade ? {...json, trade} : json} : null
}
/** The colors that what is drawn is made of. */
const roles = () => kept(PALETTE).json.roles
/** The venues there are, each with its title, what it is and how many seats it has: a directory of mod/venues with a world.json that can be read. */
const venues = (place = VENUES) =>
    Array.from(ec.resource.getLocationReference(place).directoryEntries || [])
        .map(entry => String(entry.fileName))
        .filter(name => ec.resource.getLocationReference(`${place}/${name}/world.json`).exists)
        .sort()
        .flatMap(worldId => {
            const found = oneOf(`${place}/${worldId}/world.json`)
            if (!found) return []
            const {title, about, seats} = found.json
            return [{worldId, title: L(title) || worldId, about: L(about) || "", seats}]
        })
/** What of a house's room is there for someone: "whole" with its app, "front" without it where the room has one, or null. */
function roomFor(house, door) {
    const zones = door === "garden" ? null : room(house)?.json.zones
    if (!zones) return null
    return door === "open" ? "whole" : zones.some(({access}) => access === "front") ? "front" : null
}

/** How the user wants houses named: both, trade or app (Settings). */
function names() {
    const chosen = ec.user.getPreference("THREE_NAMES")
    return ["trade", "app"].includes(chosen) ? chosen : "both"
}

/** What the user chose about the town in 3D: `view`, whether the village opens as the map or the town; `hud`, how much lies over the
 *  town; `still`, that nothing in it moves by itself; `walk`, that a long way is walked whole; `turns`, that the small map turns with
 *  the view; `door`, whether a door leads to the app or into the room, where there is one; `paths`, the paths of the business that are
 *  shown, as their ids; `sound`, that what they do is heard; `tour`, the guided walk they are on or left, with its stop ("distribution 3"); `figure`, how they
 *  look, or {chance} for by chance. Settings, the map and the town's own page write them. */
function choices() {
    const paths = Array.from(layout().paths || [], ({id}) => id),
        // written by the shell too, with whatever text it is sent
        chosen = new Set(
            String(ec.user.getPreference("THREE_PATHS") || "")
                .slice(0, LONG)
                .split(",")
        )
    const of = (name, all) => {
        const chosen = ec.user.getPreference("THREE_" + name)
        return all.includes(chosen) ? chosen : all[0]
    }
    return {
        view: of("VIEW", ["map", "town"]),
        hud: of("HUD", ["full", "minimal", "off"]),
        still: of("STILL", ["N", "Y"]) === "Y",
        walk: of("WALK", ["N", "Y"]) === "Y",
        turns: of("MAP_ROTATE", ["N", "Y"]) === "Y",
        door: of("DOOR", ["app", "room"]),
        sound: of("SOUND", ["N", "Y"]) === "Y",
        tour: /^[\w-]{1,40} \d{1,2}$/.exec(ec.user.getPreference("THREE_TOUR") || "")?.[0] || "",
        ...ec.resource.script("component://mr-three/script/Seen.js").chosen(),
        paths: paths.filter(id => chosen.has(id))
    }
}

/** What is behind a wall whose gates are shut for the user, as they may enter no house there: [[house]], a list for each such wall. */
const shutIn = ({layout, houses}) =>
    Array.from(layout.walls || [])
        .map(wall => houses.filter(({id, door}) => door !== "garden" && wall.houses?.includes(id)))
        .filter(behind => behind.length && behind.every(({door}) => door === "shuttered"))

/** When something was read, as the suite writes a time of day. */
const timeOf = time => ec.l10n.format(new Date(time), "h:mm a")

/** What is said of a door whose app is shut to the user, which may have a front that is there for all, else "": as doorWords of
 *  js/pure/places.mjs. */
const doorWords = ({door, room}) => (door !== "shuttered" ? "" : L(room ? "Its front is open to you" : "Not open to you"))

/** A house's name as one text; one with no app has only its own. */
const nameOf = ({title, appTitle}, how = "both") =>
    !appTitle || how === "trade" ? title : how === "app" ? appTitle : `${title} · ${appTitle}`

/** What a browser needs of the town for the user, in the user's language; sri is the calling screen's. */
function view(sri) {
    const doors = ec.resource.script("component://mr-three/script/Doors.js"),
        file = kept(LAYOUT),
        palette = kept(PALETTE),
        apps = doors.apps(sri)
    const houses = file.json.houses.map(({number, id, title, district, app}) => {
        const {door, appTitle} = doors.door(app, apps)
        if (door === "garden") return {id, number, district, door}
        const house = {id, number, title: L(title), district, door}
        if (appTitle) house.appTitle = appTitle
        if (door === "open") house.path = app
        const inside = roomFor(id, door)
        if (inside) house.room = inside
        return house
    })
    const gardens = new Set(houses.filter(({door}) => door === "garden").map(({id}) => id)),
        housed = new Set(file.json.houses.map(({app}) => app).filter(Boolean))
    // the layout itself in the user's language, less what is asked for the handcarts, which is the server's (Street.js). A garden keeps the lot
    // alone: its id, number, place, size and district, which are the same in every installation and so do not say whether an app is there
    const plan = {...file.json}
    for (const [list, items] of Object.entries(plan))
        if (Array.isArray(items)) plan[list] = items.map(item => (item?.title ? {...item, title: L(item.title)} : item))
    plan.paths = (plan.paths || []).map(path =>
        path.stops ? {...path, stops: path.stops.map(({waits, ...stop}) => ({...stop, what: L(stop.what)}))} : path
    )
    plan.houses = plan.houses.map(house => {
        if (!gardens.has(house.id)) return house
        const {title, meeting, app, component, emblem, landmark, build, ahead, ...lot} = house
        return lot
    })
    return {
        world: WORLD,
        title: L(file.json.title),
        version: ec.resource.digestText(file.hash + palette.hash).slice(0, 12),
        layout: plan,
        roles: palette.json.roles,
        names: names(),
        choices: choices(),
        districts: file.json.districts.map(({id, title}) => ({id, title: L(title)})),
        houses,
        // whom of the cast in the street they can ask, by the id of its thing
        asks: ec.resource.script("component://mr-three/script/Cast.js").inStreet(app => apps.open.has(app)),
        mapsPath: apps.open.has(MAPS) ? MAPS : null,
        otherApps: Array.from(apps.open.values())
            .filter(item => !housed.has(item.name) && item.name !== MAPS && item.location !== VILLAGE)
            .map(item => ({title: doors.titleOf(item), path: String(item.name)}))
    }
}

;({kept, layout, room, meetingRoom, venues, roles, view, names, choices, nameOf, doorWords, timeOf, shutIn})
