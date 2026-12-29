// The town's layout (mod/millrace/world/exterior.json) and its check (js/pure/layout.mjs): the town has no fault, every rule of the
// check finds its own, the builders make houses of the size the layout gives, and the atlas's plan is the one the layout gives.
// No server.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body></body></html>")
        page.evaluate(async at => {
            const js = at + "screen/threestatic/js/pure/"
            const [layout, scenery, drawing, plan] = await Promise.all(
                [...["layout", "scenery", "plan"].map(name => js + name + ".mjs"), at + "build/plan.mjs"].map(
                    path => import(path)
                )
            )
            const read = async path => (await fetch(at + path)).text()
            const [town, {roles}] = await Promise.all([plan.LAYOUT, plan.PALETTE].map(async path => JSON.parse(await read(path))))
            Object.assign(window, {layout, scenery, drawing, plan, read, town, roles})
        }, "/files/component/mr-three/")
    }
})
let page

feature(
    "the town has no fault, its plan is what the layout gives and its houses are as large as their places; every rule of the check finds what breaks it, and names it",
    {
        when() {
            const whole = page.evaluate(async () => {
                // and no farther out before its door than the layout says
                const wrong = town.houses.flatMap(one => {
                    const {id, size, ahead = 0, gate} = one,
                        built = scenery.structureOf(one, {plain: true})
                    const {footprint, ahead: before = 0} = built
                    return [
                        footprint.join() !== size.join() && `${id}: ${footprint} m, not ${size}`,
                        before > ahead && `${id}: ${before} m stand before its front, not ${ahead}`,
                        gate && gate !== built.gate.width && `${id}: a gate of ${built.gate.width} m, not ${gate}`
                    ].filter(Boolean)
                })
                return {faults: layout.checkLayout(town), same: (await read(plan.PLAN)) === plan.drawPlan(town, roles), wrong}
            })
            const checked = page.evaluate(() => {
                // two streets, a wall with one arch and three houses: enough for every rule to be broken in
                const small = () => ({
                    extent: {min: [-24, -20], max: [24, 20]},
                    districts: [{id: "all", title: "All", label: [0, 0]}],
                    streets: [
                        {id: "long", width: 4, line: [[-22, 0], [22, 0]]}, // prettier-ignore
                        {id: "up", width: 4, line: [[0, 18], [0, 0]]} // prettier-ignore
                    ],
                    squares: [],
                    water: [{id: "brook", width: 2, line: [[22, -18], [22, -8]]}], // prettier-ignore
                    houses: [
                        {
                            number: 1,
                            id: "a",
                            app: "A",
                            meeting: "Back room",
                            district: "all",
                            at: [8, -6],
                            size: [7, 5],
                            front: "south",
                            emblem: "coin"
                        },
                        {
                            number: 2,
                            id: "b",
                            app: "B",
                            meeting: "Attic",
                            district: "all",
                            at: [8, 8],
                            size: [7, 5],
                            front: "west",
                            emblem: "tag"
                        },
                        {
                            number: 3,
                            id: "c",
                            app: "C",
                            meeting: "Cellar",
                            district: "all",
                            at: [-18, -6],
                            size: [7, 5],
                            front: "south",
                            emblem: "key"
                        }
                    ],
                    lots: [{id: "L", district: "all", at: [-8, 7], size: [8, 6], front: "east"}],
                    walls: [{id: "wall", line: [[-12, -20], [-12, 20]], arches: [{id: "arch", at: [-12, 0], width: 4}], houses: ["c"]}], // prettier-ignore
                    objects: [
                        {id: "well", at: [-4, -8], size: [1, 1]},
                        {id: "cart", kind: "handcart", mark: "bale", at: [3, -6.5], size: [1.2, 2.2]},
                        {id: "sign", kind: "sign", at: [3.4, 3.4], size: [0.5, 0.5]}
                    ],
                    anchors: [{id: "gate", at: [0, 14]}],
                    paths: [
                        {id: "trade", mark: "bale", stops: [{at: "a", what: "Sell", waits: [{cart: "cart", source: "a.street.goods"}]}, {at: "b", what: "Ship"}]}, // prettier-ignore
                        {id: "craft", stops: [{at: "b", what: "Take"}, {at: "a", what: "Make"}]}, // prettier-ignore
                        {id: "chain", of: ["trade", "craft"]}
                    ],
                    views: [{from: "gate", to: "a"}]
                })
                const broken = [
                    ["districts", "no id", t => delete t.districts[0].id],
                    ["a", "there twice", t => (t.lots[0].id = "a")],
                    ["arch", "there twice", t => t.walls[0].arches.push({...t.walls[0].arches[0]})],
                    ["a", "at is not a point", t => (t.houses[0].at = [8])],
                    ["all", "label is not a point", t => delete t.districts[0].label],
                    ["long", "not a line", t => t.streets[0].line.pop()],
                    ["long", "not a line", t => delete t.streets[0].line],
                    ["wall", "not a line", t => delete t.walls[0].line],
                    ["brook", "no width", t => delete t.water[0].width],
                    ["yard", "area is not", t => t.squares.push({id: "yard"})],
                    ["well", "size is not", t => delete t.objects[0].size],
                    ["extent", "not points", t => delete t.extent],
                    ["ridge", "not a number", t => (t.ridge = "north")],
                    ...["districts", "streets", "houses", "anchors"].map(list => [list, "one or more", t => delete t[list]]),
                    ["a", "not a side", t => (t.houses[0].front = "up")],
                    ["a", "door toString is not a side", t => (t.houses[0].door = "toString")],
                    ["a", "size is not", t => (t.houses[0].size = [7, 1])],
                    ["up", "narrower than 3 m", t => (t.streets[1].width = 2.5)],
                    ["b", "number 1 is a's", t => (t.houses[1].number = 1)],
                    ["b", "emblem coin is a's", t => (t.houses[1].emblem = "coin")],
                    ["b", "it has no emblem", t => delete t.houses[1].emblem],
                    ["b", "no meeting room's name", t => delete t.houses[1].meeting],
                    ["b", "meeting Back room is a's", t => (t.houses[1].meeting = "Back room")],
                    ["b", "app A is a's", t => (t.houses[1].app = "A")],
                    ["b", "faces north", t => (t.houses[1].front = "north")],
                    ["b", "no district", t => (t.houses[1].district = "none")],
                    ["b", "outside the town", t => (t.houses[1].at = [22, 8])],
                    ["a", "from the middle of long", t => (t.houses[0].at = [8, -5])],
                    ["a", "stands in brook", t => (t.houses[0].at = [18, -12])],
                    ["a", "less than 1 m from b", t => (t.houses[1].at = [10, -12])],
                    ["L", "no room for a house", t => (t.lots[0].size = [8, 4])],
                    ["arch", "does not stand in the wall", t => (t.walls[0].arches[0].at = [-11, 0])],
                    ["arch", "no street leads through", t => (t.walls[0].arches[0].at = [-12, 3])],
                    ["arch", "3 m wide and long is 4 m", t => (t.walls[0].arches[0].width = 3)],
                    ["long", "where there is no arch", t => (t.walls[0].arches = [])],
                    ["wall", "no house d", t => t.walls[0].houses.push("d")],
                    ["b", "it is not behind the wall", t => t.walls[0].houses.push("b")],
                    ["b", "which does not say so", t => (t.walls[0].houses = ["a"])],
                    ["wall", "neither north to south nor", t => t.walls[0].line.push([-6, 14])],
                    // with corners it holds what is between them, and no more
                    ["c", "it is not behind the wall", t => t.walls[0].line.push([4, 20], [4, -20])],
                    ["b", "which does not say so", t => (t.walls = [{id: "yard", line: [[3, 20], [3, 5], [14, 5], [14, 20]], houses: ["c"]}])], // prettier-ignore
                    ["yard", "seen from its first corner", t => t.squares.push({id: "yard", area: [[4, 14], [8, 14], [8, 18], [6, 15], [4, 18]]})], // prettier-ignore
                    ["trade", "two stops or more", t => t.paths[0].stops.pop()],
                    ["trade", "what is done at b", t => delete t.paths[0].stops[1].what],
                    ["chain", "no path sale to chain", t => (t.paths[2].of = ["trade", "sale"])],
                    ["chain", "two paths or more", t => t.paths[2].of.pop()],
                    ["chain", "chains trade after craft", t => t.paths[2].of.reverse()],
                    ["trade", "no house L with an app", t => (t.paths[0].stops[1].at = "L")],
                    ["trade", "no source of the street", t => (t.paths[0].stops[0].waits[0].source = "a.door.goods")],
                    ["trade", "no handcart sack at a", t => (t.paths[0].stops[0].waits[0].cart = "sack")],
                    ["cart", "at two stops", t => (t.paths[0].stops[1].waits = t.paths[0].stops[0].waits)],
                    ["cart", "that of trade is wheel", t => (t.paths[0].mark = "wheel")],
                    ["cart", "more than 6 m from a", t => (t.objects[1].at = [-6, -6])],
                    ["cart", "stands in a house", t => (t.objects[1].at = [6, -6])],
                    ["cart", "to the door of a", t => (t.objects[1].at = [8, -2.2])],
                    ["cart", "stands in long", t => (t.objects[1].at = [3, -2])],
                    // its foot is beside the street, and its board over it
                    ["sign", "stands in long", t => (t.objects[2].at = [3.4, 2.8])],
                    ["cart", "no stop has anything", t => delete t.paths[0].stops[0].waits],
                    ["bunting", "no fountain or lantern well", t => (t.bunting = [["well", "well"]])],
                    ["anchors", "no gate", t => (t.anchors[0].id = "door")],
                    ["c", "no way leads to its door", t => (t.walls[0].arches = [])],
                    ["far", "no way leads there", t => t.anchors.push({id: "far", at: [22, -14]})],
                    ["b", "m from any street", t => Object.assign(t.houses[1], {at: [15, 15], front: "east"})],
                    ["views", "names what is not there", t => (t.views[0].to = "d")],
                    ["views", "b stands between", t => Object.assign(t.houses[1], {at: [6, 6], front: "south"})],
                    // no house stands there yet, and one will
                    ["views", "L stands between", t => (t.lots[0].at = [3.2, 6])]
                ]
                const missed = broken.flatMap(([id, words, breaks]) => {
                    const layoutOf = small()
                    breaks(layoutOf)
                    const faults = layout.checkLayout(layoutOf)
                    return faults.some(fault => fault.startsWith(id + ": ") && fault.includes(words)) ? [] : [{id, words, faults}]
                })
                // a town may do without these, and is drawn without them
                const bare = small()
                for (const list of ["squares", "water", "lots", "walls", "objects", "paths", "views"]) delete bare[list]
                const drawn = drawing.drawTown(layout.readLayout(bare), drawing.inksOf(roles))
                return {
                    good: [...layout.checkLayout(small()), ...layout.checkLayout(bare)],
                    missed,
                    nothing: layout.checkLayout({}),
                    drawn
                }
            })
            return {...whole, ...checked}
        },
        then({faults, same, wrong, good, missed, nothing, drawn}) {
            assert.deepEqual(faults, [])
            assert.ok(same, "plan/millrace-plan.svg is not what the layout gives: run node build/plan.mjs")
            assert.deepEqual(wrong, [])

            assert.deepEqual(good, [])
            assert.deepEqual(missed, [])
            nothing.length == 5
            drawn.includes("<path")
        }
    }
)

// what a town offers of its paths, what a choice of them draws, and that each keeps to the streets
feature(
    "the paths of the business: a garden is no stop, the full walk goes with all it chains, and each runs from door to door in a lane of its own",
    {
        when() {
            return page.evaluate(async () => {
                const [rules, {smooth}] = await Promise.all(["paths", "ground"].map(name => import(`${location.origin}/files/component/mr-three/screen/threestatic/js/pure/${name}.mjs`))), // prettier-ignore
                    place = layout.readLayout(town),
                    {pathsOf, chosenOf, toggled, shownOf, stopsAt, laid, along, drawPaths} = rules
                const all = pathsOf(place),
                    full = toggled([], "full", all),
                    numbers = shown =>
                        shown.map(({mark, stops}) => `${mark} ${stops.map(({number}) => number).join(" ")}`.trim()),
                    walk = laid(shownOf(all, full), place),
                    noMill = pathsOf(
                        place,
                        Object.fromEntries(["wheelmill", "proofyard", "drawing", "repair"].map(id => [id, "garden"]))
                    ),
                    noStore = pathsOf(place, {markethall: "garden", mending: "shuttered"})
                // for someone who may enter none of the works, and then one of them
                const guest = layout.readLayout(town),
                    works = guest.walls[0].houses,
                    doorsOf = (...open) => Object.fromEntries(town.houses.map(({id}) => [id, works.includes(id) && !open.includes(id) ? "shuttered" : "open"])), // prettier-ignore
                    gates = [guest.walls[0].isShut]
                gates.push(layout.setDoors(guest, doorsOf()), guest.walls[0].isShut, layout.setDoors(guest, doorsOf()))
                const shut = {
                    stops: pathsOf(guest, doorsOf())
                        .find(({id}) => id === "improvement")
                        .stops.map(({at}) => at),
                    before: ["winding", "proofyard"].map(id => layout.shutGate(guest, guest.houseOf(id).at)?.at || null),
                    behind: laid(shownOf(pathsOf(guest, doorsOf()), full), guest)
                        .flatMap(({legs}) => legs.flatMap(({parts}) => parts.flatMap(({line}) => line)))
                        .filter(at => layout.shutGate(guest, at)).length
                }
                gates.push(layout.setDoors(guest, doorsOf("winding")))
                shut.before.push(layout.shutGate(guest, guest.houseOf("winding").at))
                shut.gates = gates
                // the ways are found again as gates open: with the drawing office comes the way to it
                shut.legs = [doorsOf(), doorsOf("winding")].map(doors => (layout.setDoors(guest, doors), laid(shownOf(pathsOf(guest, doors), ["improvement"]), guest)[0].legs.length)) // prettier-ignore
                const streets = place.streets.map(({line, width}) => ({line, width}))
                const legs = walk.flatMap(({legs}) => legs)
                // one that goes the same way twice is drawn there once: two lines of dashes on each other look like none
                const spotsOf = part => Array.from({length: Math.ceil(part.long) + 1}, (_, at) => along(part.line, at / Math.ceil(part.long))) // prettier-ignore
                const isOn = (a, b) => Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 0.8 && a.way[0] * b.way[0] + a.way[1] * b.way[1] > 0.8 // prettier-ignore
                const doubled = walk.flatMap(({id, legs}) =>
                    legs
                        .filter(({parts}, at) => {
                            const earlier = legs.slice(0, at).flatMap(({parts}) => parts.flatMap(spotsOf))
                            return parts.flatMap(spotsOf).filter(spot => earlier.some(other => isOn(spot, other))).length > 3
                        })
                        .map(({from, to}) => `${id} ${from} ${to}`)
                )
                // as a map draws them, at the size of the streets, on a phone and with the whole town small, for all of them and for each two: a line takes no sharp turn away
                // from the doors, runs into no house, and lies on none of another path, but for where the two cross
                const waysOf = points => points.slice(1).map((at, index) => ({at, way: Math.atan2(at[1] - points[index][1], at[0] - points[index][0])})) // prettier-ignore
                // a point each half metre, from the corners a curve is drawn by
                const spotsIn = curve => {
                    const points = curve.match(/-?[\d.]+,-?[\d.]+/g).map(point => point.split(",").map(Number))
                    return waysOf(smooth([points[0], ...points.filter((_, index) => index % 2), points.at(-1)], 0.5))
                }
                const steps = place.houses.map(({step}) => step),
                    walls = place.houses.filter(({gate}) => !gate).map(({box}) => box),
                    isNear = (a, b, by) => Math.abs(a[0] - b[0]) < by && Math.hypot(a[0] - b[0], a[1] - b[1]) < by,
                    turnsAt = ({at, way}, index, spots) => index && Math.cos(way - spots[index - 1].way) < 0.7 && !steps.some(step => isNear(step, at, 2)), // prettier-ignore
                    wrong = new Set()
                for (const chosen of [
                    full,
                    ["procurement", "improvement"],
                    ["procurement", "distribution"],
                    ["improvement", "distribution"]
                ]) {
                    // prettier-ignore
                    const paths = laid(shownOf(all, chosen), place),
                        say = (id, what, spot) => spot && wrong.add(`${id} ${what} at ${spot.at.map(Math.round)}`)
                    for (const {id, legs} of paths)
                        for (const {parts} of legs) for (const {line} of parts) say(id, "turns", waysOf(line).find(turnsAt))
                    for (const wider of [1, 1.5, 2.1]) {
                        const half = (rules.WIDE * wider) / 2,
                            lines = [...drawPaths(paths, {town: place, wider}).matchAll(/data-path="(\w+)" d="([^"]+)"/g)].map(([, id, curve]) => ({id, spots: spotsIn(curve)})) // prettier-ignore
                        for (const {id, spots} of lines) {
                            const isInside = ({at}) => walls.some(({min, max}) => at.every((value, axis) => value > min[axis] - half && value < max[axis] + half)) // prettier-ignore
                            say(id, `${wider} times as wide is in a house`, spots.find(isInside))
                            // so far from the town the lanes are narrower beside the houses, and lines may touch
                            if (wider > 2) continue
                            say(id, `${wider} times as wide turns`, spots.find(turnsAt))
                            for (const other of lines) {
                                if (id >= other.id) continue
                                const isOn = ({at, way}) => other.spots.some(one => isNear(one.at, at, half) && Math.abs(Math.cos(one.way - way)) > 0.8) // prettier-ignore
                                const on = spots.map(isOn)
                                say(id, `${wider} times as wide covers ${other.id}`, spots.find((_, index) => on[index] && on[index - 1] && on[index - 2])) // prettier-ignore
                            }
                        }
                    }
                }
                return {
                    wrong: [...wrong],
                    doubled,
                    full,
                    less: toggled(full, "improvement", all),
                    none: toggled(full, "full", all),
                    brought: chosenOf("full", all),
                    unknown: chosenOf("sale,improvement", all),
                    one: numbers(shownOf(all, ["distribution"])),
                    chained: numbers(walk),
                    joins: walk[0].legs.map(({from, to}) => `${from} ${to}`),
                    // a path that begins where the one before ends
                    unjoined: shownOf(
                        [
                            {id: "a", mark: "bale", stops: [{at: "barn"}, {at: "seal"}]},
                            {id: "b", mark: "wheel", stops: [{at: "seal"}, {at: "barn"}]},
                            {id: "ab", of: ["a", "b"]}
                        ],
                        ["a", "b", "ab"]
                    )[0].legs.length,
                    barn: stopsAt(shownOf(all, full)).barn.map(({path, number}) => `${path} ${number}`),
                    noMill: noMill.map(({id, of}) => [id, ...(of || [])].join(" ")),
                    shut,
                    noStore: noStore.find(({id}) => id === "distribution").stops.map(({at}) => at),
                    // half of each leg at least is on a street or the square, and none is shorter than the way a bird has
                    astray: legs.filter(({from, to, line, long}) => {
                        const [a, b] = [from, to].map(id => place.houseOf(id).step),
                            points = line.slice(1, -1),
                            on = points.filter(
                                at =>
                                    streets.some(({line, width}) => layout.distanceTo(at, line) <= width / 2 + 0.6) ||
                                    place.squares.some(({area}) => layout.inArea(at, area))
                            )
                        return long < Math.hypot(a[0] - b[0], a[1] - b[1]) - 1 || on.length < points.length / 2
                    }),
                    drawn: ["", "dark"].map(dark => drawPaths(walk, {dark: !!dark}).match(/data-path/g).length),
                    parts: legs.flatMap(({parts}) => parts).length
                }
            })
        },
        then({
            full,
            less,
            none,
            brought,
            unknown,
            one,
            chained,
            joins,
            unjoined,
            barn,
            noMill,
            shut,
            noStore,
            astray,
            drawn,
            doubled,
            wrong,
            parts
        }) {
            assert.deepEqual(full, ["procurement", "improvement", "distribution", "full"])
            assert.deepEqual(less, ["procurement", "distribution"])
            assert.deepEqual(none, [])
            assert.deepEqual(brought, full)
            assert.deepEqual(unknown, ["improvement"])
            assert.deepEqual(one, ["order 1 2 3 4 5 6"])
            assert.deepEqual(chained, ["walk", "bale 1 2 3 4", "wheel 5 6 7 8 9 10", "order 11 12 13 14 15 16"])
            assert.deepEqual(joins, ["counting proofyard", "repair printyard"])
            unjoined == 0
            assert.deepEqual(barn, ["procurement 3", "improvement 7", "improvement 9", "distribution 14"])
            assert.deepEqual(noMill, ["procurement", "distribution", "full procurement distribution"])
            // the gates of the works are shut for who may enter none of them: no path leads through, and nobody gets behind the wall
            assert.deepEqual(shut, {
                stops: ["proofyard", "barn", "wheelmill", "barn", "repair"],
                gates: [false, true, true, false, true],
                before: [[5.5, -24.5], null, null],
                behind: 0,
                legs: [4, 5]
            })
            assert.deepEqual(noStore, ["printyard", "bargain", "barn", "counting", "mending"])
            assert.deepEqual(astray, [])
            assert.deepEqual(doubled, [])
            assert.deepEqual(wrong, [])
            assert.deepEqual(drawn, [parts, parts])
        }
    }
)
