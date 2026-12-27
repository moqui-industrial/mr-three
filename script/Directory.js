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
 *  shut gates, a house that comes twice in a row is one, and a path of less than two stops, or a chain of less than two paths, is not there.
 *  waitsAt(path, stop) answers what waits at a stop, by its place in the plan, to go on, as it is on its handcart in the town. */
function pathRows({layout, houses, names}, waitsAt = () => []) {
    const shut = new Set(shutIn({layout, houses}).flatMap(behind => behind.map(({id}) => id))),
        houseOf = id => houses.find(house => house.id === id && house.door !== "garden" && !shut.has(id)),
        all = Array.from(layout.paths || [])
    const paths = all
        .filter(({stops}) => stops)
        .map(path => ({
            ...path,
            // one that is left out here as its house comes twice in a row leaves what waits there to the first
            stops: path.stops
                .map((stop, index) => ({...stop, places: [index]}))
                .filter(({at}) => houseOf(at))
                .reduce((there, stop) => {
                    const last = there[there.length - 1]
                    if (last?.at === stop.at) last.places.push(...stop.places)
                    else there.push(stop)
                    return there
                }, [])
        }))
        .filter(({stops}) => stops.length > 1)
    const walks = all
        .filter(({of}) => of)
        .map(({title, of}) => ({title, joins: of.map(one => paths.find(({id}) => id === one)?.title).filter(Boolean)}))
        .filter(({joins}) => joins.length > 1)
    return {
        stops: paths.flatMap(({id: way, title, stops}) =>
            stops.map(({at, what, places}, index) => {
                const house = houseOf(at)
                return {
                    pathTitle: title,
                    stopNumber: String(index + 1),
                    stopHouse: town.nameOf(house, names),
                    stopPath: house.path || null,
                    stopDoorText: house.door === "shuttered" ? L("Not open to you") : "",
                    stopWhat: what,
                    stopWaits: places.flatMap(place => waitsAt(way, place))
                }
            })
        ),
        walks: walks.map(({title, joins}) => ({title, joins: joins.join(", ")}))
    }
}

const streetLine = ({text, note, path, parameters}) => ({
    text,
    note: note || "",
    path: path || null,
    parameters: parameters || {}
})
/** What else stands in the street (get#StreetState), as lists of lines with the page that each opens: the job board, the day, the ridge and the
 *  signs, as sectionsOf of js/pure/street-words.mjs has them. A list with nothing to say is not there. */
function streetRows(street) {
    if (!street) return []
    const {jobs, day, terrace, signs} = street,
        timeOf = time => ec.l10n.format(new Date(time), "HH:mm")
    const listLine = list =>
        streetLine({
            ...list,
            text: `${list.title}: ${list.state === "failed" ? L("Reading unavailable") : number(list.count)}`
        })
    const slipLine = slip =>
        streetLine({...slip, text: slip.title, note: [slip.note, slip.late && L("late")].filter(Boolean).join(" \u00b7 ")})
    const signLine = sign =>
        streetLine({
            ...sign,
            text: sign.figure == null ? sign.title : `${sign.title}: ${sign.figure}`,
            note: [sign.source, sign.asOf && ec.resource.expand(L("As of ${time}"), "", {time: timeOf(sign.asOf)})]
                .filter(Boolean)
                .join(" \u00b7 ")
        })
    const more = jobs?.more > 0 ? [streetLine({text: ec.resource.expand(L("and ${count} more"), "", {count: number(jobs.more)})})] : [] // prettier-ignore
    return [
        {title: L("Job board"), lines: jobs ? [...Array.from(jobs.lists, listLine), ...Array.from(jobs.slips, slipLine), ...more] : []}, // prettier-ignore
        {
            title: L("Today"),
            lines: [
                ...(day.holiday
                    ? [{...day.holiday, title: ec.resource.expand(L("Your holiday: ${name}"), "", {name: day.holiday.title})}]
                    : []),
                ...Array.from(day.events)
            ].map(one => streetLine({...one, text: one.title}))
        },
        {title: L("Ridge terrace"), lines: [terrace.organization, terrace.month, terrace.checks].filter(Boolean).map(streetLine)},
        {title: L("Signs"), lines: Array.from(signs, signLine)}
    ].filter(({lines}) => lines.length)
}

/** The houses that fit the search, as rows of the list, and what is open beside them. find: text, part of a name; waiting, only
 *  houses where something waits. The paths of the business are there whole, and so is what stands in the street, whatever is searched for. */
function rows(sri, baskets, {text, waiting, street} = {}) {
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
    // what waits is said at its stop, and by itself where the path is not there for them, as when it has no other house of theirs
    const carts = new Set(street?.handoffs || [])
    const paths = pathRows(view, (way, stop) => {
        const here = [...carts].filter(one => one.way === way && one.stop === stop)
        here.forEach(one => carts.delete(one))
        return here.map(streetLine)
    })
    return {
        houses: houses.filter(row => fits(row.houseNames) && (!waiting || row.houseWaiting)),
        others: waiting ? [] : others.filter(({title}) => fits(title)),
        ...paths,
        street: [...(carts.size ? [{title: L("Handcarts"), lines: [...carts].map(streetLine)}] : []), ...streetRows(street)]
    }
}

;({rows})
