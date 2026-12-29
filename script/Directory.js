// The directory's rows: the town's view, the baskets and the paths of the business as text, for the user (screen/village/Directory.xml).
const town = ec.resource.script("component://mr-three/script/Town.js")
const words = ec.resource.script("component://mr-three/script/Words.js")
const L = text => words.say(text, town.WORLD),
    fill = (text, values) => words.fill(text, values, town.WORLD)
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

/** The paths of the business there are for the user, as rows: `stops`, each stop of each path in order, and `walks`, what each chain of
 *  paths joins. As pathsOf of js/pure/paths.mjs has it, which a script of the server cannot load: a garden is no stop, nor is a house behind
 *  shut gates, a house that comes twice in a row is one, and a path of less than two stops, or a chain of less than two paths, is not there.
 *  waitsAt(path, stop) answers what waits at a stop, by its place in the plan, to go on, as it is on its handcart in the town. */
function pathRows({layout, houses, names}, waitsAt = () => []) {
    const shut = new Set(town.shutIn({layout, houses}).flatMap(behind => behind.map(({id}) => id))),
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
                    stopDoorText: town.doorWords(house),
                    stopWhat: what,
                    stopWaits: places.flatMap(place => waitsAt(way, place))
                }
            })
        ),
        walks: walks.map(({title, joins}) => ({title, joins: joins.join(L(", ##Town"))}))
    }
}

/** What is of the person's own (get#HudState), as lists of lines: where they work, their day, and their satchel. One with nothing to say is not there. */
function ownRows(hud) {
    if (!hud) return []
    const {scope, tracker, satchel, isSatchelUnread} = hud,
        {overdue, today, others, more} = tracker?.counts || {},
        said = (text, count) => count > 0 && fill(text, {count: number(count)}),
        tasks = [said("${count} overdue", overdue), said("${count} due today", today)].filter(Boolean),
        // as dayWords of js/tracker.mjs has it
        counts = [tasks.length && fill("Tasks: ${counts}", {counts: tasks.join(L(", ##Town"))}), said("Others: ${count}", others)].filter(Boolean) // prettier-ignore
    const scopeLines = [scope.organization, scope.facility]
        .filter(Boolean)
        .map(({text, path, isChosen}) => streetLine({text, path, note: path && L(isChosen ? "Choose another" : "Choose one")}))
    const dayLines = tracker
        ? [
              ...(counts.length ? [streetLine({text: counts.join(" \u00b7 ")})] : []),
              ...Array.from(tracker.lines, ({title, note, path, parameters}) =>
                  streetLine({text: title, note, path, parameters})
              ),
              ...(tracker.lines.length ? [] : [streetLine({text: L("Nothing is due today")})]),
              ...(more ? [streetLine({text: fill("and ${count} more", {count: number(more)}), path: "Commons/Home"})] : []) // prettier-ignore
          ]
        : []
    return [
        {title: L("Where you work"), lines: scopeLines},
        {title: L("Your day"), lines: dayLines},
        {
            title: L("Satchel"),
            lines: isSatchelUnread
                ? [streetLine({text: L("What is in it could not be read.")})]
                : Array.from(satchel || [], ({entity, id, title, kind, path, parameters}) => ({
                      ...streetLine({text: title, note: kind, path, parameters}),
                      record: {entity, id}
                  }))
        }
    ].filter(({lines}) => lines.length)
}

/** The guided walks, the one that is read with its stops. */
function guidedRows(sri, view, open) {
    const [, left, stop] = /^([\w-]+) (\d+)$/.exec(town.choices().tour) || []
    return ec.resource
        .script("component://mr-three/script/Walks.js")
        .view(sri, view)
        .map(({id, title, about, count, stops}) => ({
            id,
            title,
            about,
            left:
                id === left
                    ? stops[stop - 1]?.number
                        ? fill("Go on at stop ${number} of ${count}", {
                              number: stops[stop - 1].number,
                              count
                          })
                        : L("Go on where you left it")
                    : null,
            stops:
                id !== open
                    ? []
                    : stops.map(one => ({
                          // one behind shut gates is told between the others
                          mark: one.number ? one.number + ". " : "",
                          title: one.appTitle ? town.nameOf(one, view.names) : one.title,
                          path: one.path,
                          doorText: town.doorWords(one) || (one.isStationShut ? L("The place for this is not open to you") : ""),
                          say: one.say,
                          tryPath: one.try?.path || null,
                          tryText: one.try ? fill("Try it: ${page}", {page: one.try.title}) : "",
                          tryParameters: one.try?.parameters || {}
                      }))
        }))
}

const streetLine = ({text, note, path, parameters}) => ({
    text,
    note: note || "",
    path: path || null,
    parameters: parameters || {}
})
/** What else stands in the street (get#StreetState) of these houses, which are the person's, as lists of lines with the page that each opens: the job board, the day, the ridge and the
 *  signs, as sectionsOf of js/pure/street-words.mjs has them. A list with nothing to say is not there. */
function streetRows(street, houses) {
    if (!street) return []
    // the house of the app a page is of
    const houseOf = path => houses.find(house => house.path && house.path === String(path).split("/")[0])?.id
    const {jobs, day, terrace, signs} = street,
        {timeOf} = town
    const listLine = list =>
        streetLine({
            ...list,
            text: `${list.title}: ${list.state === "failed" ? L("Reading unavailable") : number(list.count)}`
        })
    const slipLine = slip => ({
        ...streetLine({...slip, text: slip.title, note: [slip.note, slip.late && L("late##Town")].filter(Boolean).join(" \u00b7 ")}),
        // what the act of the page needs, of the house whose app the slip is of
        act: slip.act ? {act: slip.act.act, house: houseOf(slip.path), parameters: JSON.stringify(slip.act.parameters)} : null
    })
    const signLine = sign =>
        streetLine({
            ...sign,
            text: sign.figure == null ? sign.title : `${sign.title}: ${sign.figure}`,
            note: [sign.source, sign.asOf && fill("As of ${time}", {time: timeOf(sign.asOf)})].filter(Boolean).join(" \u00b7 ")
        })
    const more = jobs?.more > 0 ? [streetLine({text: fill("and ${count} more", {count: number(jobs.more)})})] : [] // prettier-ignore
    return [
        {title: L("Job board"), lines: jobs ? [...Array.from(jobs.lists, listLine), ...Array.from(jobs.slips, slipLine), ...more] : []}, // prettier-ignore
        {
            title: L("Today"),
            lines: [
                ...(day.holiday ? [{...day.holiday, title: fill("Your holiday: ${name}", {name: day.holiday.title})}] : []),
                ...Array.from(day.events)
            ].map(one => streetLine({...one, text: one.title}))
        },
        {title: L("Ridge terrace"), lines: [terrace.organization, terrace.month, terrace.checks].filter(Boolean).map(streetLine)},
        {title: L("Signs"), lines: Array.from(signs, signLine)}
    ].filter(({lines}) => lines.length)
}

/** The meeting rooms, as lines: those of the user with how each stands, whatever door they are behind or none, and at every other meeting door of a
 *  house that is there for them that there is one. */
function meetingRows(houses, names) {
    const meetings = ec.resource.script("component://mr-three/script/Meetings.js"),
        houseOf = id => houses.find(house => house.id === id && house.door !== "garden"),
        at = id => (houseOf(id) ? town.nameOf(houseOf(id), names) : "")
    const own = meetings.mine().map(({chatRoomId, title, place, house, text}) => ({
        meetingTitle: title,
        meetingPlace: [at(house), place].filter((part, index, all) => part && all.indexOf(part) === index).join(L(", ##Town")),
        meetingState: text,
        meetingRoom: {chatRoomId},
        meetingKnock: null
    }))
    const others = meetings
        .doors(id => !!houseOf(id))
        .filter(({chatRoomId}) => !chatRoomId)
        .map(({house}) => ({
            meetingTitle: L("Meeting room"),
            meetingPlace: at(house),
            meetingState: L("Closed"),
            meetingRoom: null,
            meetingKnock: {house}
        }))
    return [...own, ...others]
}

/** Whom the user can ask, each with where they stand and what Assist is told of it. */
const castRows = (sri, view) =>
    ec.resource
        .script("component://mr-three/script/Cast.js")
        .list(sri, view)
        .map(({agentId, title, place, house, station}) => ({
            askAgentId: agentId,
            askTitle: title,
            askPlace: place,
            askHouse: house,
            askText: ec.resource.expand("Ask ${name}", "", {name: title}),
            askState: JSON.stringify({house, station})
        }))

/** The houses that fit the search, as rows of the list, and what is open beside them. find: text, part of a name; waiting, only
 *  houses where something waits. The paths of the business are there whole, and so is what stands in the street, whatever is searched for; hud is
 *  get#HudState's answer, and walk the guided walk that is read. */
function rows(sri, baskets, {text, waiting, street, hud, walk} = {}) {
    const view = town.view(sri),
        waits = new Map(Array.from(baskets || []).map(basket => [basket.house, basket])),
        wanted = plain(text),
        titles = new Map(town.layout().houses.map(({id, title}) => [id, title])),
        // what a house is called in another look is a name somebody else may have told them
        also = wanted ? ec.resource.script("component://mr-three/script/Themes.js").alsoCalled(sri, town.WORLD) : () => [],
        namesOf = house => [
            town.nameOf(house),
            ...(titles.has(house.id) ? [titles.get(house.id), ...also(titles.get(house.id))].map(name => ec.l10n.localize(name)) : []) // prettier-ignore
        ],
        fits = name => !wanted || plain(name).includes(wanted)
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
            houseDoorText: house.door === "open" ? L("Open##Town") : town.doorWords(house),
            housePath: house.path || null,
            // what is behind the door for this person, and one who has only its front is told so there
            houseRoom: house.room || null,
            houseParcels: parcelRows(Array.from(basket?.parcels || [])),
            houseWaiting: basket?.state === "ok",
            houseWaitsNone: basket?.state === "zero",
            // all its names, whichever is shown
            houseNames: [house, ...behind].flatMap(namesOf).join(" ")
        }
    }
    // behind a wall where no house is open there is one closed gate, not a list of what is behind it
    const gates = new Map(),
        hidden = new Set()
    for (const behind of town.shutIn(view)) {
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
    const found = houses.filter(row => fits(row.houseNames) && (!waiting || row.houseWaiting))
    // for a visitor there are the houses and nothing else
    if (view.visit)
        return {houses: found, others: [], stops: [], walks: [], own: [], isDayFailed: false, guided: [], cast: [], meetings: [], street: []}
    const others = [...(view.mapsPath ? [{title: L("Maps"), path: view.mapsPath}] : []), ...view.otherApps]
    // what waits is said at its stop, and by itself where the path is not there for them, as when it has no other house of theirs
    const carts = new Set(street?.handoffs || [])
    const paths = pathRows(view, (way, stop) => {
        const here = [...carts].filter(one => one.way === way && one.stop === stop)
        here.forEach(one => carts.delete(one))
        return here.map(streetLine)
    })
    return {
        houses: found,
        others: waiting ? [] : others.filter(({title}) => fits(title)),
        ...paths,
        own: ownRows(hud),
        isDayFailed: hud?.tracker?.isFailed || false,
        guided: guidedRows(sri, view, walk),
        cast: castRows(sri, view),
        meetings: meetingRows(view.houses, view.names),
        street: [
            ...(carts.size ? [{title: L("Handcarts"), lines: [...carts].map(streetLine)}] : []),
            ...streetRows(street, view.houses)
        ]
    }
}

;({rows})
