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
// What a meeting shows in its room: the big screens, the board, a plaque with the camera picture of everybody who has no figure there, and the furniture
// that says how it stands (the quill, the agenda, the sandglass, the pegs of the speakers, the notes). It draws what the room's layout has `places`
// for, reads a Meeting (js/meeting.mjs) and changes nothing of it. A picture is drawn while it is in view, as often and as finely as it is seen, and
// what is not in view is not wished for either. All of it is in the page as text too.
import {THREE} from "./kit.mjs"
import {geometryOf} from "./material.mjs"
import {Plaques, Surface, Videos, hasPicture} from "./meeting-pictures.mjs"
import {buildAgenda, buildNotes, buildOrder, buildQuill, buildRecord, buildSand, sandOf} from "./pure/meeting-things.mjs"
import {
    cornersOf,
    greater,
    handsOf,
    isFacing,
    layerFor,
    meets,
    opensOf,
    seatsOf,
    seenAs,
    shownOn,
    wishOfFlat
} from "./pure/meeting-view.mjs"

/** Milliseconds between two pictures by the level of detail: of the big screen and of the plaques; and in a world that is still. */
const PACE = {high: [66, 90], medium: [100, 140], low: [200, 280]},
    STILL = 1000
/** How large the sheet of the plaques is and how wide the picture of a wall, by the level. */
const FINE = {high: [1, 1024], medium: [1, 1024], low: [0.5, 512]}
/** So many cards over figures at most, besides the plaques at the seats; the nearest to the camera have one. */
const MOST = 6
/** A plaque's width where the layout does not say it, and its shape; and that of the card over a figure. */
const PLAQUE = {wide: 1.08, share: 212 / 256, over: 0.86}
/** How high a card is over the ground whose person stands there or sits, in metres: over any hat. */
const OVER = [2, 1.6]
/** Whoever is so near a board has it live, in metres; it is given up so many milliseconds after they went. */
const NEAR = 5.2,
    LEFT = 4000
/** Milliseconds a wall has to be in view before its board is asked for, and between two pictures of one that is live; and before one that failed is asked for again. */
const LOOKED = 700,
    REDRAWN = 400,
    AGAIN = 30000
/** The quill writes so many milliseconds of so many. */
const WRITES = [1300, 4200]
const AROUND = {agenda: 0.5, sandglass: 0.35, notes: 0.6, quill: 0.5, order: 1.1}

export class MeetingStage {
    /**
     * world: the engine's (world.mjs); space: one of a room with places, {town: readRoom's answer, stage: its RoomStage}. t: the page's
     * translator; board: moqui.board, for the picture of a whiteboard; both are the page's own where they are not given.
     */
    static make(world, space, how = {}) {
        return new MeetingStage(world, space, how)
    }
    constructor(world, {town: room, stage}, {t = window.moqui?.t || String, board = window.moqui?.board} = {}) {
        Object.assign(this, {world, room, stage, t, boards: board, level: world.level || "high"})
        this.group = new THREE.Group()
        this.group.name = "meeting"
        stage.group.add(this.group)
        this.videos = new Videos()
        const of = kind => (room.places || []).filter(place => place.kind === kind)
        this.places = Object.fromEntries(["screen", "board", "plaque", "quill", "agenda", "sandglass", "order", "notes"].map(kind => [kind, of(kind)])) // prettier-ignore
        const [scale, wide] = FINE[this.level] || FINE.high
        this.walls = ["screen", "board"].filter(kind => this.places[kind].length).map(kind => new Wall(kind, this, wide))
        this.seats = []
        this.spoke = new Map()
        this.plaques = null
        if (this.places.plaque.length) this.plaques = new Plaques(this.places.plaque.length + MOST, {group: this.group, scale})
        // the things of the furniture by their kind: {holder, meshes, key}
        this.things = new Map()
        // who is on a plaque by now, and who will be over their figure as soon as there is a picture
        this.faces = []
        this.awaited = []
        this.drawnAt = 0
        this.matrix = new THREE.Matrix4()
    }

    /**
     * Draws the meeting as it is at a time (performance.now()) and answers what it wishes to receive for that, {cameras: {[legId]: "none" | "low" |
     * "medium" | "high"}, screen: whether the shared screen is in view}, for Meeting.want. placeOf(figure) → {x, z, gait} where somebody who is
     * there as a figure is by now (PeopleStage): their picture is over them; without it they have a plaque as the others do. isFlat: what is
     * shown lies over the room in the page (flat.mjs), so nothing is drawn here.
     */
    update(meeting, now = performance.now(), level = this.level, {placeOf = null, isFlat = false} = {}) {
        if (this.isDone) return {cameras: {}, screen: false}
        this.level = PACE[level] ? level : "high"
        this.meeting = meeting
        this.now = now
        if (isFlat) {
            clearTimeout(this.timer)
            for (const wall of this.walls) wall.hide()
            this.videos.tidy(now, 0)
            return wishOfFlat(meeting)
        }
        const {camera} = this.world
        camera.updateMatrixWorld()
        this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        // the milliseconds until something of it is another picture by itself, or none
        this.next = Infinity
        const cameras = Object.fromEntries(meeting.people.map(({legId}) => [legId, "none"]))
        for (const {legId, isSpeaking} of meeting.people) if (isSpeaking) this.spoke.set(legId, now)
        this.seat(placeOf)
        for (const {person, seen} of [...this.faces, ...this.awaited]) if (person && seen) cameras[person.legId] = layerFor(seen.high * this.ratio) // prettier-ignore
        let screen = false
        for (const wall of this.walls) {
            const {isSeen, high} = wall.look()
            if (wall.kind !== "screen" || !isSeen) continue
            const {kind, by} = meeting.stage || {}
            screen = kind === "video"
            // whoever speaks fills the wall, and is wished for before their picture is there
            if (kind === "speaker" && by in cameras) cameras[by] = greater(cameras[by], layerFor(high * this.ratio))
        }
        this.drawPlaques()
        for (const wall of this.walls) wall.draw()
        this.furnish()
        this.videos.tidy(now)
        this.wakeIn(this.next)
        return {cameras, screen}
    }
    /** How many pixels of the device one of the window is, as this level draws them. */
    get ratio() {
        return this.world.renderer?.getPixelRatio?.() || 1
    }
    get isStill() {
        return !!this.world.still
    }
    /** A flat piece as the camera has it: {isSeen, wide, high}. `station`: what it stands on, which may be looked through. */
    viewOf(corners, station = "") {
        const {x, y, z} = this.world.camera.position,
            view = seenAs(corners, this.matrix.elements, window.innerWidth, window.innerHeight)
        if (!isFacing(corners, [x, y, z]) || (station && this.stage.isFaded?.(`station ${station}`))) view.isSeen = false
        return view
    }
    /** One more picture in so many milliseconds, unless one comes before. */
    wakeIn(ms) {
        clearTimeout(this.timer)
        if (ms < Infinity && !this.isDone) this.timer = setTimeout(() => this.world.wake(), Math.max(0, ms))
    }
    soon(ms) {
        this.next = Math.min(this.next, ms)
    }

    // ---- the plaques ----

    /** Where the plaques are and who is on them: at the seats who has no figure, over the figure of who has one and shows a camera. */
    seat(placeOf) {
        const {plaques, meeting, places, world} = this
        if (!plaques) return
        const at = new Map()
        for (const person of placeOf ? meeting.people : []) {
            const spot = person.figure && placeOf(person.figure)
            if (spot) at.set(person.legId, spot)
        }
        this.seats = seatsOf(meeting.people, places.plaque.length, {was: this.seats, spoke: this.spoke, hasFigure: ({legId, figure, isMe}) => at.has(legId) || (isMe && !!figure && !!placeOf)}) // prettier-ignore
        const {elements: m} = world.camera.matrixWorld,
            [right, up] = [m.slice(0, 3), m.slice(4, 7)],
            byLeg = new Map(meeting.people.map(person => [person.legId, person]))
        /** A piece that faces the camera, on the middle of its lower edge. */
        const facing = ([x, y, z], wide) => {
            const high = wide * PLAQUE.share
            return [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([side, top]) => [x, y, z].map((value, axis) => value + right[axis] * side * wide + up[axis] * top * high)) // prettier-ignore
        }
        const seated = this.seats.map((seat, index) => {
            if (!seat) return null
            const place = places.plaque[index]
            return {person: byLeg.get(seat.legId), more: seat.more, corners: facing(place.at, place.size?.[0] || PLAQUE.wide)}
        })
        const {x: ex, z: ez} = world.camera.position,
            over = [...at]
                .map(([legId, spot]) => ({person: byLeg.get(legId), spot, away: Math.hypot(spot.x - ex, spot.z - ez)}))
                .filter(({person}) => !person.isMe)
                .sort((a, b) => a.away - b.away)
                .slice(0, MOST)
                .map(({person, spot: {x, z, gait}}) => ({
                    person,
                    isOver: true,
                    corners: facing([x, OVER[gait === 3 ? 1 : 0], z], PLAQUE.over)
                }))
        for (const face of [...seated, ...over])
            if (face) {
                const view = this.viewOf(face.corners)
                face.seen = view.isSeen ? view : null
            }
        // only a camera has a card there, and it is wished for before its picture comes
        this.awaited = over.filter(({person}) => !person.camera)
        this.faces = [...seated, ...over.filter(({person}) => person.camera)]
        plaques.place(this.faces.map(face => face && face.corners))
        this.faces.forEach((face, index) => face && (face.cell = index))
        this.faces = this.faces.filter(Boolean)
    }
    /** Draws the cells that are another picture by now: at once where who is on them changed, with the pace of the level where a camera moves. */
    drawPlaques() {
        const {plaques, now} = this
        if (!plaques) return
        const pace = this.isStill ? STILL : (PACE[this.level] || PACE.high)[1],
            isDue = now - this.drawnAt >= pace
        let isMoving = false
        for (const {person, more, seen, cell} of this.faces) {
            if (!seen) continue
            const one = person?.camera && this.videos.of(person.camera, now),
                video = one && hasPicture(one.video) ? one.video : null,
                {legId = "", name, isMuted, isSpeaking, hand, connection, isMe} = person || {},
                what = [legId, name, more, !!isMuted, !!isSpeaking, !!hand, connection, !!isMe, !!video].join()
            isMoving ||= !!one
            const isOther = plaques.drawn[cell] !== what,
                isFresh = video && isDue && (one.isFresh || one.isAlways)
            if (!isOther && !isFresh) continue
            if (one) one.isFresh = false
            plaques.draw(cell, {person, more}, video, what)
        }
        if (isDue) this.drawnAt = now
        plaques.send()
        if (isMoving) this.soon(pace - (now - this.drawnAt))
    }
    /** Who is on a plaque and where, for the names of the page: [{legId, name, more, at: [x, y, z]}], over its middle. */
    get labels() {
        return this.faces.map(({person, more, corners: [, , a, b]}) => ({
            legId: person?.legId || null,
            name: person?.name || "",
            more: more || 0,
            at: a.map((value, axis) => (value + b[axis]) / 2)
        }))
    }

    // ---- the furniture ----

    furnish() {
        const {meeting, now} = this,
            {isRecorded, isCaptioned, event, notes, people} = meeting,
            isWritten = !!(isRecorded || isCaptioned),
            hands = handsOf(people).length,
            // the end is a time of the clock and not of the page
            sand = sandOf(event?.thru ? +new Date(event.thru) - Date.now() : null)
        this.thing("agenda", !!event, () => buildAgenda(!!event))
        this.thing("notes", !!notes, () => buildNotes(!!notes))
        this.thing("order", hands, () => buildOrder(hands))
        this.thing("sandglass", sand, () => (sand === null ? null : buildSand(sand)))
        this.thing("quill", isWritten, () => buildRecord(isWritten), true)
        if (sand) this.soon(30000)
        const quill = this.things.get("quill")
        if (!quill) return
        const {pen} = quill
        if (!isWritten) {
            // it lies beside the sheet
            pen.position.set(0.34, 0.02, -0.02)
            pen.rotation.set(-0.3, 0.5, -1.25)
            return
        }
        const [writes, every] = WRITES,
            isMoving = !this.isStill && this.world.isAwake !== false,
            time = isMoving ? now % every : 0,
            part = Math.min(1, time / writes)
        pen.position.set(-0.16 + part * 0.3 + Math.sin(part * 50) * 0.012, 0.1 + Math.abs(Math.sin(part * 25)) * 0.012, -0.03)
        pen.rotation.set(0, 0, Math.sin(part * 50) * 0.07)
        if (isMoving) this.soon(time < writes ? 50 : every - time)
    }
    /** Puts what a kind of thing is by now at its places; key: what it depends on. */
    thing(kind, key, build, hasPen = false) {
        const places = this.places[kind]
        if (!places.length) return
        let one = this.things.get(kind)
        if (one && one.key === key) return
        if (!one) {
            const holders = places.map(({at, turn, station}) => {
                const holder = new THREE.Group()
                holder.position.set(...at)
                holder.rotation.y = turn
                // it fades with what it stands on
                ;(station && this.stage.solid ? this.stage.solid(`station ${station}`).group : this.group).add(holder)
                return holder
            })
            one = {holders, meshes: [], key: undefined}
            if (hasPen) {
                one.pen = this.meshOf(buildQuill())
                holders[0].add(one.pen)
            }
            this.things.set(kind, one)
        }
        this.clear(one.meshes)
        one.key = key
        const arrays = build()
        one.meshes = arrays
            ? one.holders.map(holder => {
                  const mesh = this.meshOf(arrays)
                  holder.add(mesh)
                  return mesh
              })
            : []
        this.world.wake()
    }
    meshOf(arrays) {
        const mesh = new THREE.Mesh(geometryOf(arrays), this.stage.material || this.world.material)
        mesh.castShadow = mesh.receiveShadow = true
        return mesh
    }
    clear(meshes) {
        for (const mesh of meshes) {
            mesh.parent?.remove(mesh)
            mesh.geometry.dispose()
        }
    }

    // ---- the pointer ----

    /** The first thing of the meeting that a line of sight meets, {origin, direction} of three.js or as lists: {kind, station, legId, distance, opens}, opens
     *  what choosing it leads to (opensOf); or null. */
    pick(ray) {
        const listOf = point => (Array.isArray(point) ? point : [point.x, point.y, point.z]),
            line = {origin: listOf(ray.origin), direction: listOf(ray.direction)}
        let best = null
        const take = (distance, what) => {
            if (distance !== null && (!best || distance < best.distance)) best = {...what, distance}
        }
        for (const {kind, surface} of this.walls)
            surface.places.forEach(({corners, station = ""}, at) => {
                if (surface.meshes[at].visible) take(meets(corners, line), {kind, station, legId: ""})
            })
        for (const {person, corners} of this.faces) take(meets(corners, line), {kind: "plaque", station: "", legId: person?.legId || ""}) // prettier-ignore
        const [origin, direction] = [line.origin, line.direction].map(list => new THREE.Vector3(...list)),
            sight = new THREE.Raycaster(origin, direction.normalize()).ray,
            [box, hit] = [new THREE.Box3(), new THREE.Vector3()]
        for (const [kind, reach] of Object.entries(AROUND))
            for (const {at, station = ""} of this.places[kind]) {
                if (this.stage.isFaded?.(`station ${station}`)) continue
                box.setFromCenterAndSize(new THREE.Vector3(at[0], at[1] + 0.2, at[2]), new THREE.Vector3(reach, 0.6, reach))
                if (sight.intersectBox(box, hit)) take(hit.distanceTo(origin), {kind, station, legId: ""})
            }
        return best && {...best, opens: this.meeting ? opensOf(this.meeting, best.kind, best.legId) : null}
    }

    dispose() {
        if (this.isDone) return
        this.isDone = true
        clearTimeout(this.timer)
        for (const wall of this.walls) wall.dispose()
        this.plaques?.dispose()
        for (const {holders, meshes, pen} of this.things.values()) {
            this.clear(pen ? [...meshes, pen] : meshes)
            for (const holder of holders) holder.parent?.remove(holder)
        }
        this.things.clear()
        this.videos.dispose()
        this.group.parent?.remove(this.group)
        this.meeting = null
    }
}

/** The big screen, or the board: what it has by now and when that is drawn again. */
class Wall {
    constructor(kind, stage, wide) {
        Object.assign(this, {kind, stage, view: {isSeen: false, wide: 0, high: 0}, seenSince: 0, drawnAt: -Infinity})
        this.surface = new Surface(stage.places[kind], {group: stage.group, wide})
        this.shared = new Shared(stage)
    }
    /** Where the camera has it best. */
    look() {
        const {stage, surface} = this
        const views = surface.places.map(({corners, station}, at) => {
            const isThrough = !!station && !!stage.stage.isFaded?.(`station ${station}`)
            surface.meshes[at].visible = !isThrough
            return stage.viewOf(corners, station)
        })
        const seen = views.filter(({isSeen}) => isSeen)
        this.view = seen.sort((a, b) => b.wide - a.wide)[0] || {isSeen: false, wide: 0, high: 0}
        if (!this.view.isSeen) this.seenSince = 0
        else this.seenSince ||= stage.now
        return this.view
    }
    /** Nobody sees it by now. */
    hide() {
        this.view = {isSeen: false, wide: 0, high: 0}
        this.seenSince = 0
        this.shared.leaveLive()
    }
    get shown() {
        const {meeting} = this.stage
        if (this.kind === "screen") return shownOn(meeting)
        const {board} = meeting
        return board?.address ? {what: "board", address: board.address, title: board.title || ""} : {what: "none"}
    }
    draw() {
        const {stage, surface, view, shown} = this,
            {now, t, videos} = stage
        if (shown.what !== "board") this.shared.leave()
        if (!view.isSeen) {
            this.shared.rest()
            return
        }
        if (shown.what === "picture") {
            const one = videos.of(shown.stream, now),
                pace = stage.isStill ? STILL : PACE[stage.level][0],
                {video} = one,
                isThere = hasPicture(video),
                isDue = now - this.drawnAt >= pace - 4
            if (isThere && isDue && (one.isFresh || one.isAlways || surface.drawn !== "picture")) {
                one.isFresh = false
                this.drawnAt = now
                surface.picture(video, [video.videoWidth, video.videoHeight], {what: "picture", isWhole: shown.isWhole})
            } else if (!isThere) this.card({sign: "screen"})
            stage.soon(Math.max(10, pace - (now - this.drawnAt)))
            return
        }
        if (shown.what === "board") {
            const {picture, isEmpty, version} = this.shared.of(shown.address, {isLive: this.kind === "screen" || this.isNear, isLooked: now - this.seenSince > LOOKED && (stage.level !== "low" || this.kind === "screen" || this.isNear)}) // prettier-ignore
            if (picture && !isEmpty) {
                const what = `board ${shown.address} ${version}`
                if (surface.drawn !== what) surface.picture(picture, [picture.width, picture.height], {what, color: "#FFFFFF", margin: 14}) // prettier-ignore
            } else this.card({title: shown.title, sign: "board", isLight: true})
            return
        }
        if (shown.what === "follow") this.card({title: shown.title, button: t("Open here"), sign: "window"})
        else if (shown.what === "title") this.card({title: shown.title, line: shown.line, sign: "lantern"})
        else if (shown.what === "wait") this.card({sign: "screen"})
        else this.card({sign: "board", isLight: true})
    }
    /** A card, drawn again as its words or its size in the window change. */
    card(words) {
        const {surface, view} = this,
            // by steps of a fifth, so that it is not drawn with every picture as one comes nearer
            step = Math.round(Math.log(Math.max(1, view.wide)) / Math.log(1.2)),
            what = JSON.stringify([words, step])
        if (surface.drawn !== what) surface.card(words, 1.2 ** step / surface.metres, what)
    }
    get isNear() {
        const {world} = this.stage,
            [x, z] = world.followed?.at || [Infinity, Infinity]
        return this.surface.places.some(({at}) => Math.hypot(at[0] - x, at[2] - z) < NEAR)
    }
    dispose() {
        this.shared.end()
        this.surface.dispose()
    }
}

/** The picture of a whiteboard: as it was saved, and live while somebody is near it. */
class Shared {
    constructor(stage) {
        this.stage = stage
        this.address = ""
    }
    /** {picture: a canvas or null, isEmpty, version} of a board; it is asked for once somebody has looked at the wall for a moment. */
    of(address, {isLive, isLooked}) {
        const {stage} = this,
            {boards, now} = stage
        if (address !== this.address) {
            this.end()
            Object.assign(this, {address, picture: document.createElement("canvas"), hasPicture: false, isEmpty: false, version: 0, failedAt: 0, isAsked: false, paintedAt: -Infinity, isChanged: false}) // prettier-ignore
        }
        const mayAsk = !!boards && isLooked && !(this.failedAt && now - this.failedAt < AGAIN)
        if (isLive && mayAsk) {
            this.nearAt = now
            if (!this.unwatch) this.watch()
        } else if (this.unwatch) {
            if (now - this.nearAt > LEFT) this.leaveLive()
            else stage.soon(LEFT - (now - this.nearAt) + 20)
        }
        if (mayAsk && (!this.isAsked || (this.isChanged && now - this.paintedAt >= REDRAWN))) this.paint()
        else if (this.isChanged) stage.soon(Math.max(20, REDRAWN - (now - this.paintedAt)))
        else if (!isLooked) stage.soon(LOOKED)
        return {picture: this.hasPicture ? this.picture : null, isEmpty: this.isEmpty, version: this.version}
    }
    async paint() {
        const {stage, address, picture} = this
        const turn = (this.turn = (this.turn || 0) + 1)
        Object.assign(this, {isAsked: true, isChanged: false, paintedAt: stage.now})
        try {
            const {isEmpty} = (await stage.boards.paint(address, picture, {width: 1024})) || {}
            // a picture that was asked for before the board was closed to the page comes too late
            if (turn !== this.turn || stage.isDone) return
            Object.assign(this, {hasPicture: picture.width > 0, isEmpty: !!isEmpty, version: this.version + 1, failedAt: 0})
        } catch {
            if (turn === this.turn) this.fail()
        }
        stage.world.wake()
    }
    /** It cannot be read, or no longer may be: its picture is taken down. */
    fail() {
        this.turn = (this.turn || 0) + 1
        Object.assign(this, {hasPicture: false, isAsked: false, failedAt: this.stage.now || 1})
        this.leaveLive()
    }
    watch() {
        const {address, stage} = this
        // what is told before the way to end it is there is told of this board still
        this.unwatch = () => {}
        const unwatch = stage.boards.watch(address, ({live}) => {
            if (address !== this.address || stage.isDone) return
            if (live) this.isChanged = true
            else this.fail()
            stage.world.wake()
        })
        if (this.unwatch) this.unwatch = unwatch || (() => {})
        else unwatch?.()
    }
    leaveLive() {
        const {unwatch} = this
        this.unwatch = null
        unwatch?.()
    }
    /** The wall is not in view: nothing is live that nobody sees. */
    rest() {
        const {stage} = this
        if (!this.unwatch) return
        if (stage.now - this.nearAt > LEFT) this.leaveLive()
        else stage.soon(LEFT - (stage.now - this.nearAt) + 20)
    }
    leave() {
        if (this.address) this.end()
    }
    end() {
        this.leaveLive()
        this.turn = (this.turn || 0) + 1
        this.address = ""
        if (this.picture) this.picture.width = this.picture.height = 0
        this.picture = null
        this.hasPicture = false
    }
}
