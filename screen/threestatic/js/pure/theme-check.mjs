/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */
// What is wrong with a theme pack, against the village it is worn in: a pack is how the ground looks and never another ground. Each piece that it builds
// is held beside Millrace's own at the same place. build/theme-check.mjs says it to who writes a pack. No page and no three.js here.
//
//   data        a color, a light, a parameter or a sound is none, or the names of two houses are one
//   built       a builder failed, answers what cannot be drawn, or draws nothing for what waits
//   footprint   a building is not as large as its place, or does not say so; a body is broader than somebody can be
//   door        its door or its gate is elsewhere
//   walk        something stands where people walk
//   solid       nothing is drawn where nobody can walk
//   height      it is higher than the house there may be, or somebody with it, or it does not stand on the ground
//   landmark    what one finds the way by is hidden, from the gate or from where the layout says it is seen
//   table       there is no surface under what lies on a station
//   anchor      a station has no place for its books or its slips
//   triangles   a piece, or all of them, are more than a view has room for
//   material    it is not painted with the palette alone
import {memberOf} from "./cast.mjs"
import {START, cameraOf, crosses} from "./camera.mjs"
import {buildDecoration, lookOf} from "./decorations.mjs"
import {buildFitting} from "./fittings.mjs"
import {readLayout, walkGrid} from "./layout.mjs"
import {BONES, CROWD} from "./figures.mjs"
import {LOOKS} from "./looks.mjs"
import {meshOf} from "./mesh.mjs"
import {readPack} from "./pack.mjs"
import {placeTrees} from "./planting.mjs"
import {readRoom, roomGrid} from "./room.mjs"
import {SIDES} from "./room-shell.mjs"
import {
    boxPlaced,
    buildBaskets,
    buildBuilding,
    buildStanding,
    doorOf,
    greatTree,
    placed,
    streetParts,
    structureOf
} from "./scenery.mjs"
import {loadOf} from "./street-states.mjs"
import {Theme} from "./theme.mjs"
import {TOWN} from "./theme-millrace.mjs"
import {ROOMS} from "./theme-millrace-rooms.mjs"

/** The most triangles of a piece by what it is (a body near by, and one of a crowd), and of all buildings and things of the town, and all of a room, beside
 *  those of Millrace. */
export const LIMITS = {
    body: 4500,
    crowd: 600,
    building: 5000,
    moving: 800,
    thing: 3000,
    fitting: 3000,
    look: 3000,
    tree: 1200,
    town: 1.15,
    room: 60000
}
/** What stands between these heights is in the way of somebody, in metres; and how fine it is looked at. */
const KNEE = 0.35,
    HEAD = 2.05,
    CELL = 0.25
/** A house may be so much higher than the plain one of Millrace there. */
const HIGHER = 2.5
/** Within what a body is, in metres: with the arms out to the sides, as it is drawn on its bones. The names stand above it, and people pass each other. */
const BODY = {min: [-0.95, -0.05, -0.75], max: [0.95, 1.95, 0.75]},
    /** So much farther a part of somebody far off may go than Millrace's own. */
    PART = 0.25

// ---- what a piece takes of the ground ----

const cut = (points, axis, at, way) =>
    points.flatMap((point, index) => {
        const next = points[(index + 1) % points.length],
            [a, b] = [point, next].map(one => (one[axis] - at) * way),
            on = () => point.map((value, of) => value + ((next[of] - value) * a) / (a - b))
        return a >= 0 ? (b >= 0 ? [point] : [point, on()]) : b >= 0 ? [on()] : []
    })
/** The cells of the ground as one number each, up to a kilometre each way. */
const SPAN = 8192,
    keyOf = (column, row) => (column + SPAN / 2) * SPAN + row + SPAN / 2,
    cellOf = key => [Math.floor(key / SPAN) - SPAN / 2, (key % SPAN) - SPAN / 2],
    middleOf = key => cellOf(key).map(value => (value + 0.5) * CELL)
/** The cells over which a piece has something between two heights. parts: [{mesh, at: [x, y, z], turn}]. */
function groundOf(parts, low = KNEE, high = HEAD) {
    const cells = new Set(),
        add = (x, z) => cells.add(keyOf(Math.floor(x / CELL), Math.floor(z / CELL)))
    for (const {mesh, at = [0, 0, 0], turn = 0} of parts) {
        const {positions, indices} = mesh,
            [sin, cos] = [Math.sin(turn), Math.cos(turn)],
            corner = index => {
                const [x, y, z] = [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]]
                return [at[0] + x * cos + z * sin, at[1] + y, at[2] - x * sin + z * cos]
            }
        for (let first = 0; first < indices.length; first += 3) {
            const triangle = [corner(indices[first]), corner(indices[first + 1]), corner(indices[first + 2])],
                [a, b, c] = triangle.map(([, y]) => y)
            if (Math.min(a, b, c) >= high || Math.max(a, b, c) <= low) continue
            const isWithin = Math.min(a, b, c) >= low && Math.max(a, b, c) <= high,
                shape = isWithin ? triangle : cut(cut(triangle, 1, low, 1), 1, high, -1)
            // along its edges, and then each cell whose middle it is over
            shape.forEach(([x, , z], index) => {
                const [nx, , nz] = shape[(index + 1) % shape.length],
                    steps = Math.max(1, Math.ceil(Math.hypot(nx - x, nz - z) / (CELL * 0.7)))
                for (let step = 0; step < steps; step++) add(x + ((nx - x) * step) / steps, z + ((nz - z) * step) / steps)
            })
            const [xs, zs] = [0, 2].map(axis => shape.map(point => point[axis]))
            for (let x = (Math.floor(Math.min(...xs) / CELL) + 0.5) * CELL; x < Math.max(...xs); x += CELL)
                for (let z = (Math.floor(Math.min(...zs) / CELL) + 0.5) * CELL; z < Math.max(...zs); z += CELL) {
                    let [left, right] = [0, 0]
                    shape.forEach(([ax, , az], index) => {
                        const [bx, , bz] = shape[(index + 1) % shape.length]
                        if ((bx - ax) * (z - az) - (bz - az) * (x - ax) > 0) left++
                        else right++
                    })
                    if (!left || !right) add(x, z)
                }
        }
    }
    return cells
}
const isNear = (cells, key) => {
    const [column, row] = cellOf(key)
    return [-1, 0, 1].some(x => [-1, 0, 1].some(z => cells.has(keyOf(column + x, row + z))))
}
/** Whether a cell is among these, or between two of them both ways: within walls that are drawn. */
function within(cells) {
    const [columns, rows] = [new Map(), new Map()],
        reach = (map, line, at) => {
            const [from, to] = map.get(line) || [at, at]
            map.set(line, [Math.min(from, at), Math.max(to, at)])
        }
    for (const key of cells) {
        const [column, row] = cellOf(key)
        reach(columns, column, row)
        reach(rows, row, column)
    }
    const isIn = (map, line, at) => map.has(line) && at >= map.get(line)[0] - 1 && at <= map.get(line)[1] + 1
    return key => {
        const [column, row] = cellOf(key)
        return isIn(columns, column, row) && isIn(rows, row, column)
    }
}

/** The height of what is under a point of a piece's own frame, no higher than `most`, or -Infinity. */
function surfaceUnder({positions, indices}, [x, z], most) {
    let best = -Infinity
    for (let first = 0; first < indices.length; first += 3) {
        const [a, b, c] = [0, 1, 2].map(one => positions.subarray(indices[first + one] * 3, indices[first + one] * 3 + 3)),
            whole = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        if (Math.abs(whole) < 1e-9) continue
        const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / whole,
            v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / whole
        if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue
        const y = u * a[1] + v * b[1] + (1 - u - v) * c[1]
        if (y <= most) best = Math.max(best, y)
    }
    return best
}

const isSame = (a, b) =>
    !!a && !!b && a.triangles === b.triangles && a.positions.length === b.positions.length && a.positions.every((value, at) => value === b.positions[at]) // prettier-ignore
/** Whether the same moves of two buildings, at the same places. */
const isAlike = (mine, theirs) =>
    mine.length === theirs.length &&
    mine.every(({name, mesh, at}, one) => {
        const other = theirs[one]
        return name === other.name && at.every((value, axis) => value === other.at[axis]) && (mesh ? isSame(mesh, other.mesh) : !other.mesh) // prettier-ignore
    })
const trianglesOf = parts => parts.reduce((sum, {mesh}) => sum + mesh.indices.length / 3, 0)

// ---- the check ----

/**
 * pack: {id, data: its theme.json, town, rooms: the slots its modules answer (slotsOf of pack.mjs)}; village: {town: the layout of its streets, rooms:
 * those of its rooms, as {name: layout}}. Answers {problems: [{rule, id, text}], missing: [the pieces it does not build itself, so that they look as in
 * Millrace, with only its colors and its parameters]}.
 */
export function checkTheme(
    {id: packId = "pack", data = {}, town: townSlots = null, rooms: roomSlots = null},
    {town: layout, rooms = {}}
) {
    const problems = [],
        told = new Set(),
        missing = new Set()
    const say = (rule, id, text) => {
        const key = `${rule} ${id}`
        if (!told.has(key)) problems.push({rule, id, text})
        told.add(key)
    }
    let at = ""
    const {slots, faults} = readPack(data),
        [base, worn] = [0, 1].map(() => new Theme((id, err) => say("built", at || id, `${id}: ${err.message}`)))
    for (const {id, text} of faults) say("data", id, text)
    for (const theme of [base, worn]) {
        theme.add("base", TOWN, "millrace")
        theme.add("base", ROOMS, "millrace")
    }
    for (const brought of [slots, townSlots, roomSlots]) if (brought) worn.add("pack", brought, packId)
    const isOwn = (slot, ...keys) => worn.all(slot, ...keys)[0]?.place === 0,
        painted = (id, made) =>
            made?.colors && say("material", id, "it has colors of its own, and is not painted with the palette"),
        built = (id, build) => {
            at = id
            try {
                const made = build()
                for (const one of [made, made?.shape, made?.mesh]) painted(id, one)
                return made
            } catch (err) {
                say("built", id, err.message)
                return null
            }
        },
        note = (id, slot, ...keys) => isOwn(slot, ...keys) || missing.add(id)

    /** One piece where it stands, beside Millrace's there. isFree(at): whether somebody can stand there; box: what nobody can walk on for it. */
    const compare = (id, mine, theirs, {isFree = () => true, most, box = null}) => {
        const [ground, before] = [mine, theirs].map(parts => groundOf(parts)),
            inWay = [...ground].find(key => !isNear(before, key) && isFree(middleOf(key)))
        if (inWay)
            say(
                "walk",
                id,
                `it stands where people walk, at ${middleOf(inWay)
                    .map(value => value.toFixed(1))
                    .join(", ")}`
            )
        if (box) {
            const isIn = within(groundOf(mine, 0.04)),
                had = [...groundOf(theirs, 0.04)].filter(key =>
                    middleOf(key).every((value, axis) => value > box.min[axis] && value < box.max[axis])
                ),
                part = had.filter(isIn).length / (had.length || 1)
            if (had.length && part < 0.5) say("solid", id, `nobody can walk there, and there is something on ${Math.round(100 * part)} % of it`) // prettier-ignore
        }
        const count = trianglesOf(mine)
        if (count > most) say("triangles", id, `it has ${count} of them, and ${most} are the most`)
    }

    // ----- the town -----

    const town = readLayout(layout),
        doors = new Map(town.houses.map(({id, app}) => [id, app ? "open" : "none"])),
        grid = walkGrid(town, {trees: placeTrees(town)}),
        isFree = at => grid.isFree(...grid.cellOf(at)),
        tops = {mine: new Map(), theirs: new Map()},
        counts = {mine: 0, theirs: 0}
    const names = new Map()
    for (const {id, title} of town.houses) {
        const name = data.words?.[title] ?? title
        if (typeof name !== "string" || !name.trim() || name.length > 60)
            say("data", `words ${title}`, "it is no name of up to 60 letters")
        else if (names.has(name)) say("data", `words ${title}`, `${name} is what ${names.get(name)} is called too`)
        names.set(name, id)
    }
    for (const house of town.houses) {
        const {id, size, turn, emblem} = house,
            kind = house.build?.kind || "house",
            how = {door: "open"}
        note(`house ${id}`, "building", id, isOwn("plan", id) || isOwn("plan", "*") ? "house" : kind)
        const [mine, theirs] = [worn, base].map(theme => built(`house ${id}`, () => ({shape: structureOf(house, {doorState: "open"}, theme), whole: buildBuilding(house, {...how, theme, report: (_, err) => say("built", `house ${id}`, err.message)})}))) // prettier-ignore
        if (!mine || !theirs) continue
        for (const [name, {whole}] of Object.entries({mine, theirs})) {
            tops[name].set(id, whole.top)
            counts[name] += trianglesOf([{mesh: whole.mesh}])
        }
        if (isSame(mine.whole.mesh, theirs.whole.mesh) && isAlike(mine.whole.moving, theirs.whole.moving)) continue
        const {footprint, door, gate} = mine.shape,
            was = theirs.shape
        if (!footprint || footprint.some((value, axis) => Math.abs(value - size[axis]) > 0.01)) say("footprint", `house ${id}`, footprint ? `it is ${footprint.join(" by ")} m, and its place ${size.join(" by ")}` : "it does not say how large it is") // prettier-ignore
        if (was.door) {
            // beside where the layout has it, or farther out before it than Millrace's own
            const {at: goal, facing} = doorOf(house),
                off = (from, way) => (door ? [0, 2].reduce((sum, axis) => sum + (door.at[axis] - from[axis]) * way[axis], 0) : 0),
                beside = Math.abs(off(goal, [facing[2], 0, -facing[0]]))
            if (!door) say("door", `house ${id}`, "it says of none")
            else if (beside > 0.05) say("door", `house ${id}`, `it is ${beside.toFixed(2)} m beside where one comes to it`)
            else if (off(goal, facing) < -0.05 || off(was.door.at, facing) > 0.05) say("door", `house ${id}`, "it does not stand where its front is") // prettier-ignore
        }
        if (was.gate && gate?.width !== was.gate.width) say("door", `house ${id}`, `its gate is ${gate?.width ?? 0} m wide, and not ${was.gate.width}`) // prettier-ignore
        const partsOf = ({mesh, moving}) => [
            {mesh, at: placed(house, [0, 0, 0]), turn},
            // the hoist's sling hangs so far below the point it turns on
            ...moving.filter(({mesh}) => mesh).map(({mesh, at: [x, y, z], drop = 0}) => ({mesh, at: placed(house, [x, y - drop, z]), turn})) // prettier-ignore
        ]
        const moved = trianglesOf(partsOf(mine.whole).slice(1))
        compare(`house ${id}`, partsOf(mine.whole), partsOf(theirs.whole), {
            isFree,
            most: LIMITS.building + moved,
            box: house.box
        })
        if (moved > LIMITS.moving) say("triangles", `house ${id}`, `what moves of it has ${moved} of them, and ${LIMITS.moving} are the most`) // prettier-ignore
        const plain = built(`house ${id}`, () => buildBuilding(house, {plain: true, theme: base}))?.top || 0,
            most = Math.max(plain + HIGHER, theirs.whole.top) + 0.05
        if (mine.whole.top > most) say("height", `house ${id}`, `it is ${mine.whole.top.toFixed(1)} m high, and ${most.toFixed(1)} m are the most`) // prettier-ignore
        if (isOwn("front", id, emblem) || isOwn("emblem", emblem)) continue
        if (isOwn("building", id, kind)) missing.add(`the sign of ${id}`)
    }
    // what one finds the way by: as it was seen over the houses of Millrace, it is over those of the pack
    const hiderOf = (which, eye, house) => {
        const all = tops[which],
            mark = placed(house, [0, (all.get(house.id) || 0) - 0.6, 0])
        return town.houses.find(other => {
            if (other === house || other.gate || !all.has(other.id)) return false
            const [w, d] = other.size.map(value => value / 2)
            return crosses(eye, mark, boxPlaced(other, {min: [-w, 0, -d], max: [w, all.get(other.id), d]}))
        })
    }
    const eyeOf = (at, yaw) => cameraOf({target: [at[0], 0, at[1]], distance: START.distance, yaw}).position,
        anchorOf = id => town.anchors.find(one => one.id === id)
    for (const [from, house, yaw] of [
        ...town.houses.filter(({landmark}) => landmark).map(house => ["gate", house, START.yaw]),
        ...(town.views || []).map(({from, to}) => [from, town.houseOf(to)])
    ]) {
        const anchor = anchorOf(from)
        if (!anchor || !house) continue
        const eye = eyeOf(anchor.at, yaw ?? Math.atan2(anchor.at[0] - house.at[0], anchor.at[1] - house.at[1])),
            hider = hiderOf("mine", eye, house)
        if (hider && !hiderOf("theirs", eye, house)) say("landmark", `house ${house.id}`, `${hider.id} hides it from ${from}`)
    }
    const partsOf = theme => new Map((built("the streets", () => streetParts(town, doors, theme)) || []).map(part => [`${part.kind} ${part.id}`, part])) // prettier-ignore
    const own = partsOf(worn)
    for (const [id, theirs] of partsOf(base)) {
        const part = own.get(id)
        note(id, ["wall", "garden"].includes(theirs.kind) ? "ground" : "object", theirs.kind)
        const [mine, was] = [part, theirs].map(one => built(id, () => one.build()))
        if (!mine || !was) continue
        counts.mine += trianglesOf([mine])
        counts.theirs += trianglesOf([was])
        if (isSame(mine.mesh, was.mesh)) continue
        const object = town.objects.find(one => one.id === theirs.id),
            around = object && [-1, 1].map(way => object.at.map((value, axis) => value + (way * object.size[axis]) / 2))
        compare(id, [mine], [was], {isFree, most: LIMITS.thing, box: around && {min: around[0], max: around[1]}})
        const most = Math.max(1, was.at[1] + was.mesh.bounds.max[1]) + 0.6
        if (mine.at[1] + mine.mesh.bounds.max[1] > most) say("height", id, `it is ${mine.mesh.bounds.max[1].toFixed(1)} m high, and ${most.toFixed(1)} m are the most`) // prettier-ignore
    }
    for (const [name, slot, ...args] of [
        ...["land", "ways", "ridges"].map(name => [name, name, town, ...(name === "ways" ? [{doors}] : [])]),
        ...[1, 2, 3].map(seed => [`tree ${seed}`, "tree", {seed}]),
        ["tree of the woods", "tree", {seed: 4, far: "woods"}],
        ["tuft", "tuft"]
    ]) {
        note(name, "ground", slot)
        if (!isOwn("ground", slot)) continue
        const [mine, was] = [worn, base].map(theme => built(name, () => theme.build("ground", [slot], ...args)))
        if (!mine || !was) continue
        const isTree = slot === "tree"
        compare(name, [{mesh: mine}], [{mesh: was}], {isFree: isTree ? () => true : isFree, most: isTree ? LIMITS.tree : Math.max(60, was.triangles * LIMITS.town)}) // prettier-ignore
        if (isTree && mine.bounds.max.some((value, axis) => value > was.bounds.max[axis] + 0.6)) say("height", name, "it is larger than the camera keeps clear of") // prettier-ignore
    }
    if (isOwn("ground", "greatTree")) {
        const [mine, was] = [worn, base].map(theme => built("the great tree", () => greatTree(town, theme)))
        if (mine && was) compare("the great tree", ...[mine, was].map(({mesh, places: [{at, turn}]}) => [{mesh, at: [at[0], 0, at[1]], turn}]), {isFree, most: LIMITS.building}) // prettier-ignore
    }
    // what waits, where nobody may see nothing: a builder that draws none of it is passed over in the town, and named here
    const some = {state: "ok", value: 9},
        street = {
            ...{handoffs: [{...some, cart: "it"}], signs: [{...some, place: "it"}]},
            jobs: {lists: [some], slips: [{late: false}, {late: false}], more: 2},
            terrace: {organization: {name: "Millrace"}, month: some, checks: some}
        }
    for (const kind of Object.keys(TOWN.standing))
        if (isOwn("standing", kind))
            built(`standing ${kind}`, () => buildStanding({objects: [{id: "it", kind, at: [0, 0], size: [1, 1]}]}, street, worn))
    if (isOwn("ground", "basket") && town.houses.length)
        built("ground basket", () => buildBaskets(town, new Map([[town.houses[0].id, {count: 3, stale: true}]]), worn))
    if (isOwn("ground", "load")) built("ground load", () => loadOf(worn, some))
    if (counts.mine > counts.theirs * LIMITS.town) say("triangles", "the town", `it has ${counts.mine} of them, and ${Math.round(counts.theirs * LIMITS.town)} are the most`) // prettier-ignore

    // ----- the rooms -----

    for (const [name, json] of Object.entries(rooms)) checkRoomOf(name, readRoom(json), json)
    function checkRoomOf(name, room, json) {
        const grid = roomGrid(room),
            isFree = at => grid.isFree(...grid.cellOf(at)),
            fits = theme => thing => buildFitting(thing, null, room.trade, theme)
        let count = 0
        const things = [...room.stations, ...room.furniture.map((thing, at) => ({...thing, name: `furniture ${at}`}))]
        for (const thing of things) {
            const {build, shape, at, turn} = thing,
                id = `${name}: ${thing.name || thing.id}`
            note(id, "fitting", build, `shape:${shape}`)
            const [mine, was] = [worn, base].map(theme => built(id, () => fits(theme)(thing)))
            if (!mine || !was) continue
            count += mine.mesh.triangles
            for (const what of ["books", "slips"]) if (was[what] && was[what].length && !mine[what]?.length) say("anchor", id, `it has no place for its ${what}`) // prettier-ignore
            if (isSame(mine.mesh, was.mesh)) continue
            compare(id, ...[mine, was].map(({mesh}) => [{mesh, at: [at[0], 0, at[1]], turn}]), {
                isFree,
                most: LIMITS.fitting,
                box: thing.box
            })
            for (const {kind, look, at: spot} of thing.name ? [] : json.decorations.filter(({station}) => station === thing.id)) {
                const [x, y, z] = spot,
                    gapOf = ({mesh}) => y - surfaceUnder(mesh, [x, z], y + 0.06)
                // what hangs, lies on the floor or has none in Millrace either
                if (y < 0.06 || lookOf(kind, look, worn)?.hang || gapOf(was) > 0.06) continue
                const gap = gapOf(mine)
                if (gap > 0.06) say("table", id, `${kind} ${look || ""} lies at ${y} m, and ${Number.isFinite(gap) ? `${gap.toFixed(2)} m above it` : "nothing is under it"}`) // prettier-ignore
            }
        }
        const {trade} = room,
            shell = (part, theme, ...args) => theme.build("shell", [`${part}/${trade}`, part], room, ...args),
            solid = theme => [
                ...room.partitions.map((_, at) => shell("partition", theme, at, {theme}).solid),
                ...room.portals.map(portal => shell("door", theme, portal, {theme}))
            ],
            around = theme => [
                shell("floor", theme, null, {theme}),
                ...(room.open ? [] : SIDES.flatMap(side => [shell("foot", theme, side, {theme}), shell("wall", theme, side, {theme}).wall])) // prettier-ignore
            ],
            [mine, was] = [worn, base].map(theme => built(`${name}: the room`, () => [solid(theme), around(theme)].map(all => all.map(mesh => ({mesh}))))) // prettier-ignore
        for (const part of ["floor", "wall", "partition", "door"]) note(`${name}: ${part}`, "shell", `${part}/${trade}`, part)
        if (!mine || !was) return
        const isOther = mine.flat().some(({mesh}, at) => !isSame(mesh, was.flat()[at]?.mesh))
        count += trianglesOf(mine.flat())
        if (isOther) {
            compare(`${name}: the doors`, mine[0], was[0], {isFree, most: LIMITS.room})
            compare(`${name}: the floor and walls`, mine[1], was[1], {isFree, most: LIMITS.room})
        }
        if (count > LIMITS.room) say("triangles", name, `it has ${count} of them, and ${LIMITS.room} are the most`)
    }
    for (const [kind, looks] of roomSlots?.look ? Object.entries(LOOKS) : [])
        for (const look of Object.keys(looks)) {
            const id = `look ${kind}/${look}`
            note(id, "look", `${kind}/${look}`, kind)
            if (!isOwn("look", `${kind}/${look}`, kind)) continue
            const reading = {kind, look, state: "ok", value: 40, of: 50, other: 4, before: 31, rows: []},
                [mine, was] = [worn, base].map(theme => built(id, () => buildDecoration(reading, theme)))
            for (const state of [{state: "zero", value: 0}, {late: 3}])
                built(id, () => buildDecoration({...reading, ...state}, worn))
            if (!mine || !was) continue
            compare(id, [{mesh: mine}], [{mesh: was}], {isFree: () => false, most: LIMITS.look})
            const isLarger = [0, 2].some(axis => mine.bounds.max[axis] > was.bounds.max[axis] + 0.25 || mine.bounds.min[axis] < was.bounds.min[axis] - 0.25) // prettier-ignore
            if (isLarger) say("footprint", id, "it is larger than what lies there in Millrace")
        }
    for (const slot of ["cast", "motion"])
        for (const [name, build] of Object.entries(roomSlots?.[slot] || {})) {
            const made = built(`${slot} ${name}`, () => memberOf(worn, slot, name) && build())
            if (made && !made.moving?.positions) say("built", `${slot} ${name}`, "it answers nothing that moves")
        }
    const brought = slot => Object.entries({...townSlots?.[slot], ...roomSlots?.[slot]})
    for (const [name, draw] of brought("hat")) {
        const mesh = built(`hat ${name}`, () => meshOf(draw))
        if (mesh && mesh.triangles > 400)
            say("triangles", `hat ${name}`, `it has ${mesh.triangles} of them, and 400 are the most`)
    }
    for (const [name, made] of brought("body")) checkBody(`body ${name}`, made)
    /** Somebody in the look's own body: near by it hangs on the bones of the kit, far off its parts are turned as Millrace's are. Where one of the two is not
     *  there the village's own is drawn. */
    function checkBody(id, made) {
        const {bones, parts} = made || {},
            namesOf = (all, known, what) => {
                const other = Object.keys(all || {}).find(name => !known.includes(name))
                if (other) say("built", id, `there is no ${what} ${other}`)
                return Object.entries(all || {}).filter(([name]) => name !== other)
            },
            near = namesOf(bones, BONES, "bone").flatMap(([bone, draw]) => built(id, () => ({mesh: meshOf(draw), bone})) || []),
            far = namesOf(parts, Object.keys(CROWD), "part").flatMap(([part, draw]) => built(id, () => ({mesh: meshOf(draw), was: CROWD[part](), part})) || []) // prettier-ignore
        if (!bones && !parts) return say("built", id, "it has neither bones nor parts")
        const isEmpty = [bones && near, parts && far].some(all => all && !all.some(({mesh}) => mesh.triangles))
        if (isEmpty) return say("built", id, "it draws nothing")
        const reach = (all, side) => [0, 1, 2].map(axis => Math[side](...all.map(({mesh}) => mesh.bounds[side][axis]))),
            drawn = near.filter(({mesh}) => mesh.triangles)
        if (drawn.length) {
            const [min, max] = [reach(drawn, "min"), reach(drawn, "max")]
            if (max[1] > BODY.max[1]) say("height", id, `it is ${max[1].toFixed(2)} m high, and ${BODY.max[1]} m are the most`)
            if (min[1] < BODY.min[1] || min[1] > 0.1)
                say("height", id, `its feet are at ${min[1].toFixed(2)} m, and the ground at 0`)
            if ([0, 2].some(axis => min[axis] < BODY.min[axis] || max[axis] > BODY.max[axis]))
                say("footprint", id, "it is broader than somebody can be")
        }
        for (const {mesh, was, part} of far)
            if (
                mesh.triangles &&
                [0, 1, 2].some(
                    axis =>
                        mesh.bounds.min[axis] < was.bounds.min[axis] - PART || mesh.bounds.max[axis] > was.bounds.max[axis] + PART
                )
            )
                // prettier-ignore
                say("footprint", id, `its ${part} for far off is not where that of somebody is`)
        for (const [all, most, where] of [
            [near, LIMITS.body, "near by"],
            [far, LIMITS.crowd, "far off"]
        ])
            // prettier-ignore
            if (trianglesOf(all) > most) say("triangles", id, `it has ${trianglesOf(all)} of them ${where}, and ${most} are the most`)
    }
    return {problems, missing: [...missing]}
}
