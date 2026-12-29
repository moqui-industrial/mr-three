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
// A room as a space's stage (world.mjs): its floor and walls, what stands in it, the books and slips of its stations, its decorations, its
// character, and a light of its own. It draws what the server sent this person: what is closed to them comes as shapes, and lies under
// one flat tone behind the glass. It knows no person; what it draws comes from js/pure as arrays.
import {THREE, kit} from "./kits.mjs"
import {geometryOf, glowTexture} from "./material.mjs"
import {highOf} from "./pure/cast.mjs"
import {glassOnWall, handsOnWall, lightOnFloor, shadowOnFloor} from "./pure/dial.mjs"
import {buildDecoration, lookOf} from "./pure/decorations.mjs"
import {lay} from "./pure/dressing.mjs"
import {buildCovered, buildFitting, buildShape, laySlips, standBooks} from "./pure/fittings.mjs"
import {meshOf, randomOf} from "./pure/mesh.mjs"
import {loadOutside} from "./pure/outside.mjs"
import {SIDES, WALLS, buildDaylight, buildVeiledFloor, hungAt} from "./pure/room-shell.mjs" // prettier-ignore
import {buildPools} from "./pure/sky.mjs"
import {MILLRACE_ROOMS} from "./pure/theme-millrace-rooms.mjs"
import {RoomMotion} from "./room-motion.mjs"

/** Gives a world the light of a room, or of what lies around it (outside.mjs); answers what the room itself is lit by. */
export function lightRoom({hemisphere, sun, scene}, {dark, level, outside = "", around = null, theme = MILLRACE_ROOMS}) {
    const time = dark ? "dark" : "day",
        own = around
            ? {...theme.merged("light", `${outside}/${time}`), around: around.around(dark)}
            : theme.merged("light", `room/${time}`),
        light = {...own, ...(own.lamps && level === "low" ? theme.merged("light", "room/lampless") : {})}
    hemisphere.color.set(light.sky)
    hemisphere.groundColor.set(light.ground)
    hemisphere.intensity = light.all
    sun.color.set(light.sun)
    sun.intensity = light.strength
    scene.background = new THREE.Color(light.around)
    scene.fog = null
    return light
}
/** How much of what is faded is left to see, and that it is drawn after all that is behind it: the plaques, or they would not be there. */
const GHOST = 0.16,
    LAST = 9
const ADDITIVE = 2

/** A lamp that lights what is around it. The library's build has no PointLight (build/three/main-entry.mjs), only the renderer that draws by
 *  one; this is all that renderer asks of it. */
class Bulb extends THREE.Object3D {
    constructor(color, distance, decay = 2) {
        super()
        Object.assign(this, {isLight: true, isPointLight: true, type: "PointLight", color: new THREE.Color(color), intensity: 0, distance, decay}) // prettier-ignore
    }
}

const say = (id, err) => console.error(`Room: ${id} was not built`, err)
const boxOf = ({min, max}, by = 0) => new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)).expandByScalar(by)
const isIn = ({area: [x, z, wide, deep]}, [px, pz]) => px > x && px < x + wide && pz > z && pz < z + deep
/** The id of what moves by itself among the characters: no character has it, as an id has no space. */
const MOTION = "the motion"
const isBack = ({id, pair}) => !!pair && id.endsWith("-back")

// the pieces of the furniture kit as plain arrays, read once
let pieces = null
const kitArrays = () =>
    (pieces ||= kit("furniture")
        .then(({scene}) => new Map(scene.children.filter(({isMesh}) => isMesh).map(mesh => [mesh.name, arraysOf(mesh)])))
        .catch(err => {
            pieces = null
            throw err
        }))
function arraysOf(mesh) {
    mesh.updateMatrix()
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix),
        read = (name, size) => {
            const attribute = geometry.getAttribute(name),
                list = new Float32Array(attribute.count * size)
            for (let at = 0; at < attribute.count; at++)
                for (let part = 0; part < size; part++) list[at * size + part] = attribute.getComponent(at, part)
            return list
        }
    geometry.computeBoundingBox()
    const {min, max} = geometry.boundingBox,
        indices = Uint32Array.from(geometry.index.array)
    const arrays = {
        positions: read("position", 3),
        normals: read("normal", 3),
        uvs: read("uv", 2),
        indices,
        triangles: indices.length / 3,
        bounds: {min: min.toArray(), max: max.toArray()}
    }
    geometry.dispose()
    return arrays
}

export class RoomStage {
    /**
     * room: readRoom(view.layout) (pure/room.mjs); view: the server's answer for the room; level: high, medium or low; theme: who builds what
     * (pure/theme.mjs); report(id, err): what was not built. The furniture kit is asked for here; where it does not come, plain blocks stand for its pieces.
     */
    static async make(world, {room, view = {}, level = "high", theme = MILLRACE_ROOMS, report = say}) {
        const [kit, outside] = await Promise.all([
            kitArrays().catch(err => (report("the furniture kit", err), new Map())),
            loadOutside(room.outside, theme).catch(err => (report(`the ${room.outside} around`, err), null))
        ])
        return new RoomStage(world, {room, view, level, theme, report, kit, outside})
    }
    constructor(world, {room, view, level, theme = MILLRACE_ROOMS, report, kit, outside = null}) {
        Object.assign(this, {world, room, level, theme, report, kit, outside})
        this.group = new THREE.Group()
        this.owned = new Set() // what is to be given back: geometries, materials, textures
        this.solids = new Map() // by the id of its block (pure/room.mjs): {group, fade}
        this.walls = new Map() // by side: {group, high: how much of it stands, goal}
        this.decorated = new Map() // by decoration: {pivot, swing, mesh, stamp}
        this.fitted = new Map() // by station: {books, slips}: where they go
        this.highs = new Map() // by the id of its block: how high something is whose builder says so
        this.shelved = [] // the meshes of the books and slips
        this.members = new Map() // by character: {swing, box}
        this.readings = null
        this.motion = new RoomMotion(
            () => world.wake(),
            () => world.isAwake
        )
        this.material = this.own(world.material.clone())
        this.material.emissiveMap = this.own(glowTexture())
        this.material.emissive = new THREE.Color("#FFFFFF")
        this.material.emissiveIntensity = 0
        this.pane = this.own(world.material.clone())
        Object.assign(this.pane, {transparent: true, opacity: 0.5, depthWrite: false})
        // the light behind the windows is none of the room's
        this.sky = this.own(new THREE.MeshBasicMaterial({color: "#FFFFFF"}))
        this.pooled = this.own(new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false}))
        this.pooled.blending = ADDITIVE
        // what has its own color and is lit by nothing here: the glass of a dial and a city far below
        this.far = this.own(new THREE.MeshBasicMaterial({vertexColors: true}))
        this.shadowed = this.own(new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false}))
        this.changing = {} // by name: the meshes that are another by day, in the evening or with the minute
        this.build()
        this.setView(view)
        this.setDark(!!world.dark)
    }
    own(thing) {
        this.owned.add(thing)
        return thing
    }
    free(...things) {
        for (const thing of things) if (thing && this.owned.delete(thing)) thing.dispose()
    }
    add(arrays, {casts = true, takes = true, to = this.group, material = this.material, name = ""} = {}) {
        const mesh = new THREE.Mesh(this.own(geometryOf(arrays)), material)
        mesh.castShadow = casts
        mesh.receiveShadow = takes
        mesh.name = name
        to.add(mesh)
        return mesh
    }
    drop(mesh) {
        if (!mesh) return
        if (mesh.parent) mesh.parent.remove(mesh)
        this.free(mesh.geometry)
    }
    /** What cannot be built is said by its name, and the rest goes on. */
    try(id, what) {
        try {
            return what()
        } catch (err) {
            this.report(id, err)
            return null
        }
    }

    // ---- building ----

    /** A part of the room itself, by who has it in the theme for its trade or for all. */
    shell(part, ...args) {
        return this.theme.build("shell", [`${part}/${this.room.trade}`, part], ...args)
    }
    build() {
        const {room, kit, theme} = this
        this.add(this.shell("floor", room, this.outside, {theme}), {casts: false, name: "floor"})
        for (const side of room.open ? [] : SIDES) this.try(side, () => this.raise(side))
        room.partitions.forEach((_, at) => {
            const {solid, pane} = this.shell("partition", room, at, {theme}),
                {group} = this.solid(`partition ${at}`)
            this.add(solid, {to: group, name: "partition"})
            if (pane) this.add(pane, {to: group, casts: false, material: this.pane, name: "glass"})
        })
        const closed = room.zones.filter(({title}) => !title)
        for (const portal of room.portals.filter(one => !isBack(one))) {
            const isShut = closed.some(({id}) => id === portal.to),
                // a door fades with the partition it is in
                at = room.partitions.findIndex(({line: [a, b]}) => Math.abs((b[0] - a[0]) * (portal.at[1] - a[1]) - (b[1] - a[1]) * (portal.at[0] - a[0])) < 0.01) // prettier-ignore
            const to = portal.lands && at >= 0 ? this.solid(`partition ${at}`).group : this.group
            this.add(this.shell("door", room, portal, {isShut, theme}), {casts: !!portal.lands, to, name: "door " + portal.id})
        }
        if (closed.length) this.veil(closed)
        for (const shape of room.shapes)
            if (!closed.some(zone => isIn(zone, shape.at))) this.add(buildCovered(shape), {name: "covered"})
        for (const station of room.stations) {
            const made = this.fit(station, `station ${station.id}`)
            if (made) this.fitted.set(station.id, made)
        }
        room.furniture.forEach((thing, at) => thing.shape !== "seat" && this.fit(thing, `furniture ${at}`))
        this.seat(room.furniture.filter(({shape}) => shape === "seat"))
        const lying = room.dressing.filter(({wall}) => !wall)
        if (lying.length)
            this.add(meshOf(mesh => {
                for (const thing of lying)
                    this.try(thing.piece, () => mesh.at(...thing.at, ((thing.turn || 0) * Math.PI) / 180, () => lay(mesh, thing, {theme, kit, random: randomOf(thing.piece + thing.at)}))) // prettier-ignore
            }), {name: "dressing"}) // prettier-ignore
        for (const one of room.characters) this.try(one.id, () => this.cast(one, this.theme.build("cast", [one.build])))
        const {motion} = room
        if (motion) this.try(motion.build, () => this.cast({...motion, id: MOTION}, this.theme.build("motion", [motion.build])))
        this.lamps()
        this.motion.set(() => this.perform())
    }
    raise(side) {
        const {room, kit, theme} = this
        this.add(this.shell("foot", room, side, {theme}), {casts: false, name: side + " foot"})
        const {wall, sky} = this.shell("wall", room, side, {kit, theme}),
            group = new THREE.Group()
        group.position.y = WALLS.foot
        this.group.add(group)
        this.add(wall, {casts: false, to: group, name: side})
        if (sky) this.add(sky, {casts: false, takes: false, to: group, material: this.sky, name: side + " windows"})
        this.walls.set(side, {group, high: 1, goal: 1})
        const dial = room.dressing.find(({wall, piece}) => wall === side && piece === "dial")
        if (dial) this.setDial(dial, group)
    }
    /** The glass of a dial, its hands, which show the time of the person as those of the street do, and what falls through it on the floor. */
    setDial({wall, at: [along, up], size = 3}, to) {
        const {at, turn} = hungAt(this.room.size, wall, along),
            face = new THREE.Group()
        face.position.set(at[0], up - WALLS.foot, at[1])
        face.rotation.y = turn
        to.add(face)
        const {dial: area} = this.room.zones.map(({floor}) => floor || {}).find(({dial}) => dial) || {}
        this.dial = {radius: size, face, area, minute: -1}
        if (area) this.change("light", lightOnFloor(area), {material: this.pooled, order: 1})
        // it is looked at again with the next minute; a room without one has nothing to be looked at for
        this.due = () => 60050 - (Date.now() % 60000)
        this.tick()
    }
    tick() {
        const {dial} = this,
            now = new Date(),
            minute = now.getHours() * 60 + now.getMinutes()
        if (!dial || dial.minute === minute) return
        dial.minute = minute
        this.change("hands", handsOnWall(dial.radius, minute), {to: dial.face, material: this.material})
        if (dial.area) this.change("shadow", shadowOnFloor(dial.area, minute), {material: this.shadowed, order: 2})
    }
    /** Puts another mesh in the place of the one of this name. */
    change(name, arrays, {to = this.group, material = this.far, order = 0} = {}) {
        this.drop(this.changing[name])
        const mesh = this.add(arrays, {casts: false, takes: false, to, material, name})
        mesh.renderOrder = order
        this.changing[name] = mesh
    }
    fit(thing, id) {
        const made = this.try(thing.id || thing.build, () => buildFitting(thing, this.kit, this.room.trade, this.theme))
        if (!made) return null
        if (made.tall) this.highs.set(id, made.tall)
        const mesh = this.add(made.mesh, {to: this.solid(id).group, name: thing.id || thing.build})
        mesh.position.set(thing.at[0], 0, thing.at[1])
        mesh.rotation.y = thing.turn
        return made
    }
    /** All seats as one: they are low, and none of them is ever in the way. */
    seat(seats) {
        if (!seats.length) return
        const made = meshOf(whole => {
            for (const seat of seats)
                this.try(seat.build, () => whole.at(seat.at[0], 0, seat.at[1], seat.turn, () => whole.append(buildFitting(seat, this.kit, this.room.trade, this.theme).mesh))) // prettier-ignore
        })
        this.add(made, {name: "seats"})
    }
    /** What is closed: plain shapes on a plain floor, and one tone over all of it, which the glass is the front of. */
    veil(zones) {
        const plain = this.own(new THREE.MeshLambertMaterial({color: "#93A3A4"}))
        this.haze = this.own(new THREE.MeshBasicMaterial({transparent: true, opacity: 0.7, depthWrite: false}))
        for (const {area} of zones) {
            const [x, z, wide, deep] = area
            this.add(buildVeiledFloor(area), {casts: false, material: plain, name: "closed"})
            const box = meshOf(mesh => mesh.box(x + wide / 2, 0.02, z + deep / 2, wide - 0.02, WALLS.high - 0.06, deep - 0.24, ["foam", 4], {skip: "bottom back"})) // prettier-ignore
            const over = this.add(box, {casts: false, takes: false, material: this.haze, name: "veil"})
            over.renderOrder = 1
        }
        const behind = this.room.shapes.filter(({at}) => zones.some(zone => isIn(zone, at)))
        if (behind.length)
            this.add(
                meshOf(mesh => behind.forEach(shape => mesh.append(buildShape(shape)))),
                {casts: false, material: plain, name: "shapes"}
            )
    }
    /** A character, or what moves by itself: made is what stands of it and what moves. */
    cast(one, made) {
        const {still, moving, hang = 0, top = 0, act = one.build} = made,
            place = new THREE.Group(),
            pivot = new THREE.Group(),
            swing = new THREE.Group()
        place.position.set(...one.at)
        place.rotation.y = ((one.turn || 0) * Math.PI) / 180
        pivot.position.y = top + hang
        const solid = one.station ? this.solid(`station ${one.station}`).group : this.group
        solid.add(place)
        place.add(pivot)
        pivot.add(swing)
        if (still) this.add(still, {to: place, name: one.id})
        this.add(moving, {to: swing, name: one.id}).position.y = -hang
        const [x, y, z] = one.at,
            high = highOf(made)
        this.members.set(one.id, {
            swing,
            high,
            act,
            box: boxOf({min: [x - 0.35, y, z - 0.35], max: [x + 0.35, y + high, z + 0.35]})
        })
    }
    /** The daylight on the floor, and in the evening the lamps: pools on the floor, and a few lights where a graphics card has room for them. */
    lamps() {
        const {room} = this,
            {lights = []} = room,
            daylight = buildDaylight(room)
        if (daylight) this.daylight = this.add(daylight, {casts: false, takes: false, material: this.pooled, name: "daylight"})
        this.bulbs = lights.map(({at, reach = 7, strength = 1}) => {
            const bulb = new Bulb("#FFB765", reach * 1.7, 1.7)
            bulb.position.set(...at)
            bulb.strength = strength
            this.group.add(bulb)
            return bulb
        })
        if (!lights.length) return
        const pools = buildPools(
            lights.map(({at: [x, , z], reach = 7}) => ({at: [x, z], reach: reach * 0.62, solid: 0.2, y: 0.055}))
        )
        // none of it falls through a wall
        for (let at = 0; at < pools.positions.length; at++) {
            const end = at % 3 === 1 ? Infinity : room.size[at % 3 ? 1 : 0]
            pools.positions[at] = Math.min(end, Math.max(0, pools.positions[at]))
        }
        this.pools = this.add(pools, {casts: false, takes: false, material: this.pooled, name: "pools"})
    }
    solid(id) {
        if (!this.solids.has(id)) {
            const group = new THREE.Group()
            this.group.add(group)
            this.solids.set(id, {group, fade: null})
        }
        return this.solids.get(id)
    }

    // ---- what the page tells it ----

    /** The server's answer for the room: which books and slips stand where, whether the bay is open, and which counters are there. */
    setView(view) {
        this.view = view || {}
        this.shelved.forEach(mesh => this.drop(mesh))
        this.shelved = []
        this.books = []
        for (const station of this.room.stations) this.try(`the books of ${station.id}`, () => this.shelve(station))
        const {bays} = this.view
        if (bays) for (const {id} of this.room.bays) this.latch(id, bays[id] === "open")
        this.describe()
        this.world.wake()
    }
    shelve(station) {
        const made = this.fitted.get(station.id),
            told = (this.view.stations || []).find(({id}) => id === station.id)
        if (!made || !told) return
        const list = station.kind === "index" ? this.view.index || told.books || [] : told.books || [],
            to = this.solid(`station ${station.id}`).group
        if (list.length && made.books.length) {
            const {mesh, books} = standBooks(station, made.books, list.length)
            this.shelved.push(this.add(mesh, {to, name: `${station.id} books`}))
            books.forEach((box, at) =>
                this.books.push({id: list[at].name || list[at].path, station: station.id, box: boxOf(box, 0.03)})
            )
        }
        if ((told.slips || []).length && made.slips)
            this.shelved.push(this.add(laySlips(station, made.slips, told.slips.length).mesh, {to, name: `${station.id} slips`}))
    }
    /** The readings by their key, or null before the first answer: a decoration without one is not there. */
    setReadings(byKey) {
        const isFirst = !this.readings
        this.readings = byKey instanceof Map ? Object.fromEntries(byKey) : byKey
        let changed = 0
        for (const decoration of this.room.decorations)
            this.try(decoration.id, () => (changed += this.decorate(decoration, isFirst) ? 1 : 0))
        if (isFirst && changed) this.perform()
        this.describe()
        this.world.wake()
    }
    /** Draws a decoration as its reading is by now; true when it is another than before. */
    decorate(decoration, isFirst) {
        const {id, at, turn, station, kind, look, reading: key} = decoration,
            reading = (this.readings || {})[key] || null,
            stamp =
                reading &&
                JSON.stringify([
                    reading.state,
                    reading.value,
                    reading.of,
                    reading.other,
                    reading.before,
                    reading.normal,
                    reading.late,
                    reading.rows
                ]),
            old = this.decorated.get(id)
        if (old ? old.stamp === stamp : !stamp) return false
        if (old) {
            this.drop(old.mesh)
            old.pivot.parent.remove(old.pivot)
            this.decorated.delete(id)
        }
        const arrays = reading && buildDecoration({...reading, kind, look}, this.theme)
        if (!arrays) return !!old
        const pivot = new THREE.Group(),
            swing = new THREE.Group(),
            // what covers or stands for a sling does not hang
            hang = ["ok", "zero", "stale"].includes(reading.state) ? lookOf(kind, look, this.theme).hang || 0 : 0
        pivot.position.set(at[0], at[1] + hang, at[2])
        pivot.rotation.y = turn
        pivot.add(swing)
        this.solid(`station ${station}`).group.add(pivot)
        const mesh = this.add(arrays, {to: swing, name: id})
        mesh.position.y = -hang
        this.decorated.set(id, {pivot, swing, mesh, stamp, hang})
        if (!isFirst) this.motion.play(hang ? "sling" : kind === "bell" && reading.value && reading.state === "ok" ? "ring" : "arrive", swing) // prettier-ignore
        return true
    }
    /** The lock on the door of a secured bay: whether it stands open to this person. */
    latch(id, isOpen) {
        this.latches ||= new Map()
        const old = this.latches.get(id),
            portal = this.room.portals.find(one => one.to === id && !isBack(one))
        if (!portal || (old && old.isOpen === isOpen)) return
        if (old) this.drop(old.mesh)
        const at = this.room.partitions.findIndex(({line: [a, b]}) => Math.abs((b[0] - a[0]) * (portal.at[1] - a[1]) - (b[1] - a[1]) * (portal.at[0] - a[0])) < 0.01), // prettier-ignore
            to = at >= 0 ? this.solid(`partition ${at}`).group : this.group
        this.latches.set(id, {isOpen, mesh: this.add(this.shell("latch", portal, isOpen), {to, name: "latch"})})
    }
    /** A station that is picked answers with what moves on it. */
    nudge(station) {
        for (const {id, station: at} of this.room.decorations) {
            const made = at === station && this.decorated.get(id)
            if (made && made.hang) this.motion.play("sling", made.swing)
        }
        for (const {id, station: at} of this.movers) if (at === station) this.act(id)
    }
    /** All that has a movement of its own: the characters, and the one thing that has. */
    get movers() {
        const {characters, motion} = this.room
        return motion ? [...characters, {...motion, id: MOTION}] : characters
    }
    act(id) {
        const member = this.members.get(id)
        if (member) this.motion.play(member.act === "tallystick" ? "sway" : member.act, member.swing)
    }
    /** The room's own small comedy. */
    perform() {
        const sling = [...this.decorated.values()].find(({hang}) => hang)
        if (sling) this.motion.play("sling", sling.swing)
        for (const {id} of this.movers) this.act(id)
    }

    /** Where the names go and what can be picked: the stations, what stands on them, the doors and the characters. */
    describe() {
        const {room, view} = this,
            known = Array.isArray(view.stations) ? new Set(view.stations.map(({id}) => id)) : null,
            here = room.stations.filter(({id}) => !known || known.has(id))
        this.stations = here.map(({id, at, box, high: told}) => {
            const high = this.highs.get(`station ${id}`) ?? told
            return {
                id,
                nameAt: [at[0], high + 0.55, at[1]],
                box: boxOf({min: [box.min[0], 0, box.min[1]], max: [box.max[0], Math.min(high, 1.9), box.max[1]]})
            }
        })
        const targets = this.stations.map(({id, box}) => ({kind: "station", id, box}))
        for (const {id, station, box} of this.books || []) targets.push({kind: "book", id, station, box})
        for (const {id, station} of room.decorations) {
            const made = this.decorated.get(id)
            if (!made) continue
            // where it stands at rest, not where it swings to
            const box = new THREE.Box3().copy(made.mesh.geometry.boundingBox || (made.mesh.geometry.computeBoundingBox(), made.mesh.geometry.boundingBox)) // prettier-ignore
            box.translate(new THREE.Vector3(0, -made.hang, 0)).applyMatrix4(made.pivot.matrixWorld.compose(made.pivot.position, made.pivot.quaternion, made.pivot.scale)) // prettier-ignore
            targets.push({kind: "decoration", id, station, box: box.expandByScalar(0.06)})
        }
        for (const {id, at, face, lands} of room.portals) {
            const [x, z] = at,
                isAcross = face === "north" || face === "south",
                [w, d] = isAcross ? [0.7, 0.2] : [0.2, 0.7]
            targets.push({
                kind: "portal",
                id,
                box: boxOf({min: [x - w, 0, z - (lands ? d : 1.3)], max: [x + w, lands ? 2 : 0.5, z + d]})
            })
        }
        for (const {id, station} of room.characters) {
            const member = this.members.get(id)
            if (member) targets.push({kind: "character", id, station, box: member.box})
        }
        const counters = new Set((view.counters || []).map(({id}) => id))
        for (const {id, station} of room.counters.filter(({id}) => counters.has(id))) {
            const at = this.stations.find(one => one.id === station)
            if (at) targets.push({kind: "counter", id, station, box: at.box.clone().expandByScalar(0.02)})
        }
        this.all = targets
    }
    /** What of it can be picked: not what is faded, which is looked through. */
    get targets() {
        return this.all.filter(({id, station}) => !this.isFaded(`station ${station || id}`))
    }
    isFaded(id) {
        const solid = this.solids.get(id)
        return !!(solid && solid.fade)
    }

    // ---- what is in the way ----

    /** These and no others, by the ids of their blocks, let what is behind them be seen through them. */
    fade(ids) {
        const wanted = new Set(ids)
        for (const [id, solid] of this.solids) {
            if (wanted.has(id) && !solid.fade) solid.fade = {seen: 1}
            if (solid.fade) solid.fade.goal = wanted.has(id) ? GHOST : 1
        }
        this.world.wake()
    }
    haunt(seconds, still) {
        let moving = false
        for (const solid of this.solids.values()) {
            const {group, fade} = solid
            if (!fade) continue
            const step = still ? 1 : seconds * 4.5
            fade.seen = fade.goal < fade.seen ? Math.max(fade.goal, fade.seen - step) : Math.min(fade.goal, fade.seen + step)
            if (fade.seen !== fade.goal) moving = true
            const meshes = group.getObjectsByProperty("isMesh", true)
            if (fade.seen >= 1) {
                for (const mesh of meshes)
                    if (mesh.whole) Object.assign(mesh, {material: mesh.whole, whole: null, renderOrder: 0})
                this.free(...(fade.materials || new Map()).values())
                solid.fade = null
                continue
            }
            fade.materials ||= new Map()
            for (const mesh of meshes) {
                mesh.whole ||= mesh.material
                if (!fade.materials.has(mesh.whole)) {
                    const thin = this.own(mesh.whole.clone())
                    thin.transparent = true
                    fade.materials.set(mesh.whole, thin)
                }
                mesh.material = fade.materials.get(mesh.whole)
                mesh.renderOrder = LAST
                mesh.material.opacity = fade.seen * (mesh.whole.transparent ? mesh.whole.opacity : 1)
            }
        }
        return moving
    }
    /** A wall that the camera stands behind sinks to its foot, and what hangs on it with it. */
    sink(seconds, still) {
        const {camera} = this.world,
            [wide, deep] = this.room.size
        if (!camera) return false
        const {x, z} = camera.position,
            isBehind = {north: z < 0, south: z > deep, west: x < 0, east: x > wide}
        let moving = false
        for (const [side, wall] of this.walls) {
            wall.goal = isBehind[side] ? 0 : 1
            if (wall.high !== wall.goal) {
                const step = still ? 1 : seconds * 3.2
                wall.high = wall.goal > wall.high ? Math.min(1, wall.high + step) : Math.max(0, wall.high - step)
                if (wall.high !== wall.goal) moving = true
            }
            const soft = wall.high * wall.high * (3 - 2 * wall.high)
            wall.group.visible = wall.high > 0
            wall.group.scale.y = Math.max(0.001, soft)
        }
        return moving
    }

    // ---- light, detail and motion ----

    setDark(dark) {
        this.dark = !!dark
        this.light()
    }
    setLevel(level) {
        this.level = level
        this.light()
    }
    /** The lamps light what is around them at high and medium; at low there are their pools on the floor, and a warmer light over all. */
    light() {
        const {world, dark, level} = this,
            {outside, room} = this,
            {window, glow, lamps} = lightRoom(world, {dark, level, outside: room.outside, around: outside, theme: this.theme})
        this.material.emissiveIntensity = glow
        this.sky.color.set(window)
        if (this.haze) this.haze.color.set(dark ? "#33434C" : "#B9C6C3")
        if (this.daylight) this.daylight.visible = !glow
        if (this.pools) this.pools.visible = glow > 0
        // the evening is another one, and only then
        if (this.evening !== dark) {
            this.evening = dark
            if (this.dial) this.change("glass", glassOnWall(this.dial.radius, dark), {to: this.dial.face})
            if (outside) {
                const {ground, lights} = outside.build(room.size, {dark})
                this.change("outside", ground)
                this.change("outside lights", lights, {material: this.pooled, order: -1})
            }
        }
        for (const bulb of this.bulbs) {
            bulb.visible = lamps > 0
            bulb.intensity = lamps * bulb.strength
        }
        world.wake()
    }
    /** Moves what moves by so many seconds; true while anything still does. In a still world what changes does so at once. */
    update(seconds, {still = false} = {}) {
        this.tick()
        const moving = [this.sink(seconds, still), this.haunt(seconds, still), this.motion.update(seconds, still)]
        return moving.includes(true)
    }
    dispose() {
        this.closed = true
        this.motion.stop()
        this.free(...this.owned)
        this.group.clear()
    }
}
