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

const {kept, oneOf} = ec.resource.script("component://mr-three/script/Files.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    words = ec.resource.script("component://mr-three/script/Words.js")
const L = text => words.say(text, WORLD)

/** The town as it is for everybody, {json, hash}: exterior.json with what the mods build. Without that file there is no town, so a fault of it is an
 *  error. */
const whole = () => mods.merge(kept(LAYOUT), WORLD)
/** Its layout, for the server. */
const layout = () => whole().json

/** What is wrong with a room for all who read it; js/pure/room-check.mjs has the rest, for the specs. */
const roomFault = ({zones}) => (Array.isArray(zones) && zones.length ? null : "a room has one zone or more")
/** What of the town the user may be told: isThere(house), isOpen(house), hasMod(id), hasApp(app), and house(id) and room(id), which are what layout() and room()
 *  have of it, or null. Whatever answers a person of a house or a room by its name asks here, as those two have the town of everybody, whoever asks. The
 *  town's own houses are the same in every installation, so each of them may be named, whatever its door is. Of a mod's it is worked out once and only where it
 *  comes to that: by the menus of sri, the calling screen's, or without one by a request to the village, and anybody who may not enter that is told of none. So is a
 *  visitor, and of no patch of a room either. */
function told(sri = null) {
    const {mayEnter, mayVisit} = ec.resource.script("component://mr-three/script/Entry.js"),
        known = {},
        isVisit = () => (known.isVisit ??= mayVisit()),
        said = () =>
            (known.said ||= sri && !isVisit()
                ? modsFor(sri)
                : mayEnter()
                  ? ec.resource.script("component://mr-three/script/Doors.js").asked("mods")
                  : {mods: [], apps: [], houses: [], open: []}),
        isThere = house => !mods.isOfMod(house, WORLD) || said().houses.includes(house),
        hasMod = id => !mods.hangsOnApp(id, WORLD) || said().mods.includes(id)
    return {
        isThere,
        isOpen: house => said().open.includes(house),
        hasMod,
        hasApp: app => said().apps.includes(app),
        house: id => layout().houses.find(house => house.id === id && isThere(id)) || null,
        // of what mods put into it nothing is there of one that is hidden from them
        room: id => (isThere(id) ? room(id, ({mod}) => isVisit() || !hasMod(mod)) : null)
    }
}
/** What `told` asks: the mods that are there for the user (Mods.js, knownTo), their houses, and those of these whose app is open to them. */
function modsFor(sri) {
    const doors = ec.resource.script("component://mr-three/script/Doors.js"),
        all = mods.enabled(WORLD),
        apps = all.some(({manifest}) => manifest.app) ? doors.apps(sri) : null,
        doorOf = ({app}) => (app ? doors.door(app, apps).door : "none"),
        there = mods.knownTo(WORLD, manifest => doorOf(manifest) === "garden"),
        housesOf = some => some.flatMap(({manifest: {houses = []}}) => houses.map(({id}) => id))
    return {
        mods: there.map(({id}) => id),
        apps: there.map(({manifest}) => manifest.app).filter(Boolean),
        houses: housesOf(there),
        open: housesOf(there.filter(({manifest}) => doorOf(manifest) === "open"))
    }
}

/** The file of the room of a house with an app, of the town's own or of a mod, or null where there is none that can be read. */
function roomFile(house) {
    const own = `component://mr-three/mod/${WORLD}/world/${house}.json`,
        location = ec.resource.getLocationReference(own).exists ? own : mods.locate("room", house, WORLD)
    return location ? oneOf(location, roomFault) : null
}
/** The room behind a house's door as it is written, `{json}`, or null for a house that is not in the town, or has none that can be read. isHidden(mod.json)
 *  is for told() alone: without it everything is in it, for what is asked of the room and not of a person's. */
function room(house, isHidden) {
    if (!layout().houses.some(({id, app}) => id === house && app)) return null
    const found = roomFile(house)
    return found && mods.patched(house, found, WORLD, isHidden)
}
/** The room of a meeting as it is written, `{json}`, or null where there is none: a venue's by its id, else the small one behind the meeting door of
 *  a house, which is furnished as that house is. */
function meetingRoom({worldId, placeId}) {
    const own = `${VENUES}/${worldId}`,
        isOwn = !worldId || ec.resource.getLocationReference(`${own}/world.json`).exists,
        location = worldId
            ? `${(!isOwn && mods.locate("venue", worldId, WORLD)) || own}/room.json`
            : `component://mr-three/mod/${WORLD}/world/meeting.json`
    if ((worldId && !venues().some(venue => venue.worldId === worldId)) || !ec.resource.getLocationReference(location).exists)
        return null
    const json = oneOf(location, roomFault)?.json,
        trade = !worldId && placeId && told().isThere(placeId) && room(placeId)?.json.trade
    return json ? {json: trade ? {...json, trade} : json} : null
}
/** The colors that what is drawn is made of. */
const roles = () => kept(PALETTE).json.roles
/** The venues there are, each with its title, what it is and how many seats it has: a directory of mod/venues, or of a mod's, with a world.json that can
 *  be read. */
const venues = (places = [VENUES, ...mods.places("venues", WORLD)]) =>
    places
        .flatMap(place =>
            Array.from(ec.resource.getLocationReference(place).directoryEntries || [], ({fileName}) => ({
                place,
                worldId: String(fileName)
            }))
        )
        // of two of one name the first is there, which is the village's own
        .filter(({worldId}, at, all) => all.findIndex(one => one.worldId === worldId) === at)
        .filter(({place, worldId}) => ec.resource.getLocationReference(`${place}/${worldId}/world.json`).exists)
        .sort((a, b) => (a.worldId < b.worldId ? -1 : 1))
        .flatMap(({place, worldId}) => {
            const found = oneOf(`${place}/${worldId}/world.json`)
            if (!found) return []
            const {title, about, seats} = found.json
            return [{worldId, title: L(title) || worldId, about: L(about) || "", seats}]
        })
/** What of a house's room is there for someone: "whole" with its app, "front" without it where the room has one, or null. No patch changes the zones. */
function roomFor(house, door) {
    const zones = ["garden", "none"].includes(door) ? null : roomFile(house)?.json.zones
    if (!zones) return null
    return door === "open" ? "whole" : zones.some(({access}) => access === "front") ? "front" : null
}

/** How the user wants houses named: both, trade or app (Settings). */
function names() {
    const chosen = ec.user.getPreference("THREE_NAMES")
    return ["trade", "app"].includes(chosen) ? chosen : "both"
}

/** How much of the town is seen through what lies over it, in percent, and how large the small map is; of each the first is where nothing is chosen. */
const CLEARS = ["30", "0", "15", "45", "60"],
    MAP_SIZES = ["medium", "small", "large"]

/** What the user chose about the town in 3D: `view`, whether the village opens as the map or the town; `hud`, how much lies over the
 *  town; `still`, that nothing in it moves by itself; `walk`, that a long way is walked whole; `turns`, that the small map turns with
 *  the view, and `mapSize`, how large it is; `clear`, how much of the town is seen through what lies over it, in percent; `door`, whether a door leads to the app or into the room, where there is one; `paths`, the paths of the business that are
 *  shown, as their ids; `sound`, that what they do is heard; `tour`, the guided walk they are on or left, with its stop ("distribution 3"); `figure`, how they
 *  look, or {chance} for by chance; and of a visitor `showsName`, whether everybody is told their name, and `recordedName`, which that is or null. Settings, the
 *  map and the town's own page write them. */
function choices(isVisit = false) {
    const seen = ec.resource.script("component://mr-three/script/Seen.js"),
        paths = Array.from(layout().paths || [], ({id}) => id),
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
        clear: Number(of("HUD_CLEAR", CLEARS)),
        mapSize: of("MAP_SIZE", MAP_SIZES),
        door: of("DOOR", ["app", "room"]),
        sound: of("SOUND", ["N", "Y"]) === "Y",
        tour: /^[\w-]{1,40} \d{1,2}$/.exec(ec.user.getPreference("THREE_TOUR") || "")?.[0] || "",
        ...seen.chosen(),
        ...(isVisit ? {showsName: !!seen.publicName(), recordedName: seen.recordedName()} : {}),
        paths: paths.filter(id => chosen.has(id))
    }
}

/** What is behind a wall whose gates are shut for the user, as they may enter no house there: [[house]], a list for each such wall. */
const shutIn = ({layout, houses}) =>
    Array.from(layout.walls || [])
        .map(wall => houses.filter(({id, door}) => door !== "garden" && wall.houses?.includes(id)))
        .filter(behind => behind.length && behind.every(({door}) => door === "shuttered"))

/** When something was read, as the suite writes a time of day. */
const timeOf = time => ec.l10n.format(new Date(time), ec.l10n.localize("h:mm a##Town"))

/** What is said of a door whose app is shut to the user, which may have a front that is there for all, else "": as doorWords of
 *  js/pure/places.mjs. */
const doorWords = ({door, room}) => (door !== "shuttered" ? "" : L(room ? "Its front is open to you" : "Not open to you"))

/** A house's name as one text; one with no app has only its own. */
const nameOf = ({title, appTitle}, how = "both") =>
    !appTitle || how === "trade" ? title : how === "app" ? appTitle : `${title} · ${appTitle}`

/** What a browser needs of the town for the user, in the user's language; sri is the calling screen's. */
function view(sri) {
    // a look that was just chosen is the one of this answer
    words.forget()
    const isVisit = ec.resource.script("component://mr-three/script/Entry.js").mayVisit(),
        doors = ec.resource.script("component://mr-three/script/Doors.js"),
        apps = doors.apps(sri),
        // of what mods build nothing is there for a visitor
        isHidden = ({app}) => isVisit || (!!app && doors.door(app, apps).door === "garden"),
        // all below is of this one, its version too: nothing says that a mod's house is hidden
        file = mods.shownTo(whole(), isHidden, WORLD),
        palette = kept(PALETTE)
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
    // no app, no meeting and no path of the business is named to a visitor
    if (isVisit) Object.assign(plan, {paths: [], houses: plan.houses.map(({app, component, meeting, ...house}) => house)})
    const common = {
        world: WORLD,
        title: L(file.json.title),
        version: ec.resource.digestText(file.hash + palette.hash).slice(0, 12),
        layout: plan,
        roles: palette.json.roles,
        names: names(),
        choices: choices(isVisit),
        districts: file.json.districts.map(({id, title}) => ({id, title: L(title)})),
        houses,
        theme: ec.resource.script("component://mr-three/script/Themes.js").forUser(sri, WORLD, isVisit ? ({app}) => !!app : isHidden)
    }
    if (isVisit) return {...common, visit: true, mods: [], asks: {}, mapsPath: null, otherApps: []}
    return {
        ...common,
        mods: mods.forUser(sri, WORLD, isHidden),
        // whom of the cast in the street they can ask, by the id of its thing
        asks: ec.resource.script("component://mr-three/script/Cast.js").inStreet(app => apps.open.has(app)),
        mapsPath: apps.open.has(MAPS) ? MAPS : null,
        otherApps: Array.from(apps.open.values())
            .filter(item => !housed.has(item.name) && item.name !== MAPS && item.location !== VILLAGE)
            .map(item => ({title: doors.titleOf(item), path: String(item.name)}))
    }
}

;({WORLD, kept, layout, told, modsFor, room, meetingRoom, venues, roles, view, names, choices, CLEARS, MAP_SIZES, nameOf, doorWords, timeOf, shutIn})
