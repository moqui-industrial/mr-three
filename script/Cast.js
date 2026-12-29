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
    {isThemselves} = ec.resource.script("component://mr-three/script/Entry.js"),
    {oneOf} = ec.resource.script("component://mr-three/script/Files.js")
const L = text => (text ? ec.l10n.localize(text) : text)
const CAST = "component://mr-three/mod/cast",
    STREET = "exterior",
    /** The surfaces that an agent serves which names none, as the framework has it. */
    SURFACES = "drawer,tui"

const faultOf = ({agentId, at}) => (agentId && at?.space ? null : "a station has an agentId and a place")
/** The specialists as they are written, those of the mods too. */
const all = () =>
    [CAST, ...mods.places("cast", town.WORLD)]
        .flatMap(place =>
            Array.from(
                ec.resource.getLocationReference(place).directoryEntries || [],
                ({fileName}) => `${place}/${fileName}/station.json`
            )
        )
        .filter(location => ec.resource.getLocationReference(location).exists)
        .sort()
        .flatMap(location => oneOf(location, faultOf)?.json ?? [])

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
 *  whether an app is open to them. */
function askAt(space, id, isOpen) {
    const one = all().find(({at}) => at.space === space && (at.character || at.object) === id)
    if (!one || (one.app && !isOpen(one.app)) || !hasAssist() || !isOffered(one.agentId)) return null
    return {agentId: one.agentId, fallback: one.fallback || null}
}

/** Those in the street whom the user can ask, each {agentId} by the id of its thing. */
const inStreet = isOpen =>
    Object.fromEntries(
        all()
            .filter(({at}) => at.space === STREET)
            .map(({at}) => [at.object, askAt(STREET, at.object, isOpen)])
            .filter(([, ask]) => ask)
            .map(([id, {agentId}]) => [id, {agentId}])
    )

/** Everyone the user can ask, for the directory: {agentId, title, place, house, station}, the street first and then by the numbers of the houses.
 *  view is the town as it is for them (Town.js). */
function list(sri, {houses, names}) {
    if (!hasAssist()) return []
    const {stationsFor} = ec.resource.script("component://mr-three/script/Room.js"),
        menus = new Map(),
        menuOf = path => {
            if (!menus.has(path)) menus.set(path, sri.getMenuItems("/apps/" + path))
            return menus.get(path)
        },
        isOpen = app => houses.some(({path}) => path === app)
    return all()
        .flatMap(({at, title, place}) => {
            const {space, character, object} = at,
                ask = askAt(space, character || object, isOpen)
            if (!ask) return []
            const {agentId} = ask
            if (space === STREET) return [{agentId, title: L(title), place: L(place), house: null, station: object, number: 0}]
            const house = houses.find(({id}) => id === space),
                {json} = town.room(space),
                one = json.characters.find(({id}) => id === character)
            // it goes with its station, which is there for who has a section of it
            if (!stationsFor(sri, {app: house.path, json, isOpen: true, menuOf}).includes(one.station)) return []
            const station = json.stations.find(({id}) => id === one.station)
            return [
                {
                    ...{agentId, title: L(one.title), house: space, station: station.id, number: house.number},
                    place: [town.nameOf(house, names), L(station.title)].join(", ")
                }
            ]
        })
        .sort((a, b) => a.number - b.number || a.title.localeCompare(b.title))
}

;({all, askAt, inStreet, list})
