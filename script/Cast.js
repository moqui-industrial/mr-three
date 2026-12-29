// Who of the cast can be asked, and by whom, in one place: the card of a character, the room as text and the directory all ask here. Each
// has a directory of mod/cast with its brief (AGENT.md) and its station.json:
//   agentId   its moqui.agent.AgentDefinition (data/ThreeAgentData.xml)
//   at        where it stands: {space, character}, a character of the room of that house, or {space: "exterior", object}, a thing in the street
//   app       the app whose pages it reads, which must be open to who asks
//   fallback  the page of that app to read instead, where Assist does not open
//   title, place  its name and where it stands, for one in the street; a character has both in the layout of its room
// Where somebody may not ask, nothing is said of it, and what the card leads to without it stays.

// hemp: mr-three:outline/HouseRoom
const town = ec.resource.script("component://mr-three/script/Town.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    words = ec.resource.script("component://mr-three/script/Words.js"),
    {isThemselves} = ec.resource.script("component://mr-three/script/Entry.js"),
    {oneOf} = ec.resource.script("component://mr-three/script/Files.js")
const L = text => words.say(text, town.WORLD)
const CAST = "component://mr-three/mod/cast",
    STREET = "exterior",
    /** The surfaces that an agent serves which names none, as the framework has it. */
    SURFACES = "drawer,tui"

/** The stations of the cast in a directory of them. */
const stationsIn = (place, fault, read = oneOf) =>
    Array.from(
        ec.resource.getLocationReference(place).directoryEntries || [],
        ({fileName}) => `${place}/${fileName}/station.json`
    ) // prettier-ignore
        .filter(location => ec.resource.getLocationReference(location).exists)
        .sort()
        .flatMap(location => read(location, fault)?.json ?? [])
const faultOf = ({agentId, at}) => (agentId && at?.space ? null : "a station has an agentId and a place")
/** A room without what the mods put into it, by which a patch is judged. */
function plainOf(space) {
    const room = town.room(space)
    return room?.plain || room?.json || {}
}
/** The village's own specialists as they are written. */
const own = () => stationsIn(CAST, faultOf)
/** Those and after them those of the mods that are on. One of a mod stands in its own house, or where its patch put it, so that
 *  none speaks in the place of another; and it is of the app of its mod, whatever it says, so that it goes with that. said: for somebody, as Town.js has it
 *  (told): then only the mods are asked that are there for them, as their patches are laid as if there were no others. */
function all(said = null) {
    const on = mods.enabled(town.WORLD),
        some = said ? on.filter(({id}) => said.hasMod(id)) : on,
        isAll = some.length === on.length
    return [
        ...own(),
        ...some.flatMap(({id, place, manifest: {app, houses: [house] = []}}) => {
            const isIts = ({space, character}) =>
            !!character &&
            (space === house?.id || mods.patchesOf(space, plainOf(space), town.WORLD, isAll ? null : some).some(({mod, patch}) => mod === id && patch.characters?.some(one => one.id === character))) // prettier-ignore
            return stationsIn(
                `${place}/cast`,
                one =>
                    faultOf(one) ||
                    (one.fallback != null && typeof one.fallback !== "string" ? "fallback: it is a page of an app" : null) ||
                    (isIts(one.at) ? null : "at: it is no character of its mod's own house or patch"),
                isAll ? oneOf : mods.quietly
            ).map(one => ({...one, app: app || one.app}))
        })
    ]
}

/** Whether Assist is there for the user, as the shell asks for its drawer (webroot's QvtConfig.js). An agent at work asks no other. */
const hasAssist = () => isThemselves() && !!ec.llm?.isEnabled() && ec.user.hasPermission("AgentUse")

/** Whether the user is offered an agent in the browser and the terminal. It is the framework's rule (AgentDef::offered_to), which has no service that
 *  answers it: it is only what is shown, as the framework asks again when Assist opens and at each step of a run. */
function isOffered(agentId) {
    const agent = ec.entity.find("moqui.agent.AgentDefinition").condition("agentId", agentId).useCache(true).disableAuthz().one()
    if (!agent || agent.disabled === "Y") return false
    const serves = String(agent.surfaces || SURFACES).split(",").map(surface => surface.trim()) // prettier-ignore
    return (
        SURFACES.split(",").every(surface => serves.includes(surface)) &&
        (!agent.usePermissionId || ec.user.hasPermission(agent.usePermissionId))
    )
}

/** What the user asks who stands there by, {agentId, fallback}, or null: `space` and `id` as in `at` of its station.json. isOpen(app) is
 *  whether an app is open to them, and said as in all, or those who stand there. */
function askAt(space, id, isOpen, said) {
    const one = (Array.isArray(said) ? said : all(said)).find(({at}) => at.space === space && (at.character || at.object) === id)
    if (!one || (one.app && !isOpen(one.app)) || !hasAssist() || !isOffered(one.agentId)) return null
    return {agentId: one.agentId, fallback: one.fallback || null}
}

/** Those in the street whom the user can ask, each {agentId} by the id of its thing. */
const inStreet = isOpen =>
    Object.fromEntries(
        // none of a mod stands there
        own()
            .filter(({at}) => at.space === STREET)
            .map(({at}, _, there) => [at.object, askAt(STREET, at.object, isOpen, there)])
            .filter(([, ask]) => ask)
            .map(([id, {agentId}]) => [id, {agentId}])
    )

/** Everyone the user can ask, for the directory: {agentId, title, place, house, station}, the street first and then by the numbers of the houses.
 *  view is the town as it is for them (Town.js). */
function list(sri, {houses, names, otherApps = []}) {
    if (!hasAssist()) return []
    const {stationsFor, fileOf} = ec.resource.script("component://mr-three/script/Room.js"),
        menus = new Map(),
        menuOf = path => {
            if (!menus.has(path)) menus.set(path, sri.getMenuItems("/apps/" + path))
            return menus.get(path)
        },
        isOpen = app => [...houses, ...otherApps].some(({path}) => path === app),
        there = all(town.told(sri))
    return there
        .flatMap(({at, title, place}) => {
            const {space, character, object} = at,
                ask = askAt(space, character || object, isOpen, there)
            if (!ask) return []
            const {agentId} = ask
            if (space === STREET) return [{agentId, title: L(title), place: L(place), house: null, station: object, number: 0}]
            const house = houses.find(({id}) => id === space),
                json = house && fileOf(sri, space)?.json,
                one = json?.characters?.find(({id}) => id === character)
            // a mod's may name a room or a character that is not there, or not for them
            if (!one) return []
            // it goes with its station, which is there for who has a section of it
            if (!stationsFor(sri, {app: house.path, json, isOpen: house.door === "open", menuOf}).includes(one.station)) return []
            const station = json.stations.find(({id}) => id === one.station)
            return [
                {
                    ...{agentId, title: L(one.title), house: space, station: station.id, number: house.number},
                    place: [town.nameOf(house, names), L(station.title)].join(L(", ##Town"))
                }
            ]
        })
        .sort((a, b) => a.number - b.number || a.title.localeCompare(b.title))
}

;({plainOf, all, askAt, inStreet, list})
