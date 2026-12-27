// The directory's rows: the town's view, the baskets and the paths of the business as text, for the user (screen/village/Directory.xml).
const town = ec.resource.script("component://mr-three/script/Town.js")
const L = text => ec.l10n.localize(text)
const number = value => ec.l10n.format(value, "#,##0.##")
// hemp: mr-three:outline/TownDirectory

// a name as it is searched for: without case or accents
const plain = text =>
    String(text || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[\u2018\u2019]/g, "'")
        .toLowerCase()
        .trim()

/** What waits at a house as lines, each with the list it opens: a parcel's label with its number, or that it could not be read. A list
 *  where nothing waits has no line, and all that wait for a choice have one between them: what to choose, as the source says it (its
 *  note), with the page where it is chosen. */
function parcelRows(parcels) {
    const line = (text, note, path, parameters) => ({text, note: note || "", path, parameters: parameters || {}})
    const lines = parcels.flatMap(({label, state, value, late, note, path, parameters}) => {
        if (state === "failed") return [line(`${label}: ${L("Reading unavailable")}`, note, null)]
        if (state !== "ok" && state !== "stale") return []
        const said = {label, value: number(value), late: number(late || 0)}
        // whole, as another language may have the words around the number in another order
        const text = late ? ec.resource.expand("${label}: ${value} (${late} late)", "", said) : `${label}: ${said.value}`
        return [line(text, note, path, parameters)]
    })
    const unchosen = parcels.find(({state}) => state === "missing")
    return unchosen
        ? [...lines, line(unchosen.note || L("Choose a facility or organization to see it"), "", unchosen.path)]
        : lines
}

/** What is behind a wall whose gates are shut for the user, as they may enter no house there: [[house]], a list for each such wall. */
const shutIn = ({layout, houses}) =>
    Array.from(layout.walls || [])
        .map(wall => houses.filter(({id, door}) => door !== "garden" && wall.houses?.includes(id)))
        .filter(behind => behind.length && behind.every(({door}) => door === "shuttered"))

/** The paths of the business there are for the user, as rows: `stops`, each stop of each path in order, and `walks`, what each chain of
 *  paths joins. As pathsOf of js/pure/paths.mjs has it, which a script of the server cannot load: a garden is no stop, nor is a house behind
 *  shut gates, a house that comes twice in a row is one, and a path of less than two stops, or a chain of less than two paths, is not there. */
function pathRows({layout, houses, names}) {
    const shut = new Set(shutIn({layout, houses}).flatMap(behind => behind.map(({id}) => id))),
        houseOf = id => houses.find(house => house.id === id && house.door !== "garden" && !shut.has(id)),
        all = Array.from(layout.paths || [])
    const paths = all
        .filter(({stops}) => stops)
        .map(path => ({
            ...path,
            stops: path.stops.filter(({at}) => houseOf(at)).filter(({at}, index, there) => at !== there[index - 1]?.at)
        }))
        .filter(({stops}) => stops.length > 1)
    const walks = all
        .filter(({of}) => of)
        .map(({title, of}) => ({title, joins: of.map(one => paths.find(({id}) => id === one)?.title).filter(Boolean)}))
        .filter(({joins}) => joins.length > 1)
    return {
        stops: paths.flatMap(({title, stops}) =>
            stops.map(({at, what}, index) => {
                const house = houseOf(at)
                return {
                    pathTitle: title,
                    stopNumber: String(index + 1),
                    stopHouse: town.nameOf(house, names),
                    stopPath: house.path || null,
                    stopDoorText: house.door === "shuttered" ? L("Not open to you") : "",
                    stopWhat: what
                }
            })
        ),
        walks: walks.map(({title, joins}) => ({title, joins: joins.join(", ")}))
    }
}

/** The houses that fit the search, as rows of the list, and what is open beside them. find: text, part of a name; waiting, only
 *  houses where something waits. The paths of the business are there whole, whatever is searched for. */
function rows(sri, baskets, {text, waiting} = {}) {
    const view = town.view(sri),
        waits = new Map(Array.from(baskets || []).map(basket => [basket.house, basket])),
        wanted = plain(text),
        fits = name => !wanted || plain(name).includes(wanted),
        doors = {open: L("Open"), shuttered: L("Not open to you"), none: ""}
    const rowOf = (house, behind = [house]) => {
        const basket = waits.get(house.id),
            first = behind[0].number,
            last = behind[behind.length - 1].number
        return {
            houseId: house.id,
            houseNumber: first === last ? String(first) : `${first}\u2013${last}`,
            houseName: town.nameOf(house, view.names),
            houseDistrict: view.districts.find(({id}) => id === house.district).title,
            houseDoor: house.door,
            houseDoorText: doors[house.door],
            housePath: house.path || null,
            // what is behind the door for this person, and one who has only its front is told so there
            houseRoom: house.room || null,
            houseParcels: parcelRows(Array.from(basket?.parcels || [])),
            houseWaiting: basket?.state === "ok",
            houseWaitsNone: basket?.state === "zero",
            // both names, whichever is shown
            houseNames: [house, ...behind].map(each => town.nameOf(each)).join(" ")
        }
    }
    // behind a wall where no house is open there is one closed gate, not a list of what is behind it
    const gates = new Map(),
        hidden = new Set()
    for (const behind of shutIn(view)) {
        gates.set(behind[0].id, behind)
        behind.forEach(({id}) => hidden.add(id))
    }
    const houses = view.districts.flatMap(({id: district, title}) =>
        view.houses
            .filter(house => house.district === district && house.door !== "garden")
            .flatMap(house => {
                const behind = gates.get(house.id)
                if (behind) return [rowOf({id: district, district, title, door: "shuttered"}, behind)]
                return hidden.has(house.id) ? [] : [rowOf(house)]
            })
    )
    const others = [...(view.mapsPath ? [{title: L("Maps"), path: view.mapsPath}] : []), ...view.otherApps]
    return {
        houses: houses.filter(row => fits(row.houseNames) && (!waiting || row.houseWaiting)),
        others: waiting ? [] : others.filter(({title}) => fits(title)),
        ...pathRows(view)
    }
}

;({rows})
