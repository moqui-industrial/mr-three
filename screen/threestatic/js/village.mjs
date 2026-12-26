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
// The village behind the shell: the world with the town in it, the person who walks there, and what the page is told of both.
// three-boot.js opens it once and keeps it in step with the page; the town's own page and what lies over the town (screen/village/
// Town.qvue, hud.mjs) read `state`, listen with `on` and call the methods here.
import {World} from "./world.mjs"
import {blocksOf} from "./pure/blocks.mjs"
import {facing} from "./pure/camera.mjs"
import {TURN, readLayout, walkGrid} from "./pure/layout.mjs"
import {placeTrees} from "./pure/planting.mjs"
import {whereIs} from "./pure/walk.mjs"
import {TownStage} from "./town-stage.mjs"
import {TownData} from "./town-data.mjs"
import {Walker} from "./walker.mjs"
import {figureMaker} from "./figures.mjs"
import {walkingKeys} from "./keys.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** A person stands at a door or a thing when it is this near, in metres. */
const REACH = 2.6
/** The view turns to a door's front so many metres before it. */
const AHEAD = 5
/** Behind a page that opens nobody runs farther than this, and nobody runs at all where a frame takes so many milliseconds: the page
 *  would wait for each. */
const BEHIND = 14,
    SLOW = 40
/** The view of whoever arrives at the gate, turned a little to the right, so that the wheel and the hoist are in it with the clock. */
const START = {distance: 12, yaw: -0.2}
/** What hangs on the barn's hoist: the source of the number, and the house it is asked for. */
const SLING = {house: "barn", source: "warehouse.street.sling"}
/** Milliseconds a frame may take, in the middle of a second's drawing, for a level to be kept. */
const MOST = {high: 22, medium: 34}

const refusal = () => Object.assign(new Error("The village is not open to this user"), {code: "refused"})

/** Opens the village: resolves when there is a town to see and to walk in. The rest of it, and the person's body, come after.
 *  isWanted(): false once the person went elsewhere, and then nothing is made. */
export async function open(three, isWanted = () => true) {
    const wanted = () => {
        if (!isWanted()) throw new Error("The village was left")
    }
    wanted()
    const shell = window.moqui.webrootVue
    let village = null,
        hear = null
    const answered = new Promise((done, fail) => {
        hear = what =>
            what === "town"
                ? done()
                : what === "refused"
                  ? fail(refusal())
                  : what !== "baskets" && fail(new Error("The town was not answered"))
    })
    const data = new TownData({shell, changed: what => (village ? village.heard(what) : hear(what))})
    try {
        data.load(three.asked || undefined)
        await answered
        wanted()
        village = new Village(three, shell, data)
        await village.build()
        return village
    } catch (err) {
        if (village) village.close()
        else data.stop()
        throw err
    }
}

class Village {
    constructor(three, shell, data) {
        const kept = three.store.read(),
            view = data.town,
            town = readLayout(view.layout),
            {choices = {}} = view
        Object.assign(this, {three, shell, data, view, town, choices})
        this.baskets = {}
        this.listeners = new Set()
        this.onFrame = null
        // where the focus goes back to when a screen over the town closes: a house, or "" for none; null while there is no such way back
        this.left = null
        this.byId = new Map(view.houses.map(house => [house.id, house]))
        const isPoint = Array.isArray(kept.at) && kept.at.length === 2 && kept.at.every(Number.isFinite),
            gate = town.anchors.find(({id}) => id === "gate"),
            entry = {at: gate.at, heading: TURN[gate.face] ?? Math.PI}
        this.space = {
            id: town.space,
            town,
            grid: walkGrid(town, {trees: (this.trees = placeTrees(town))}),
            entry,
            stage: null,
            blocks: []
        }
        this.world = new World({
            roles: view.roles,
            level: three.level() || three.measured() || "high",
            dark: document.body.classList.contains("body--dark"),
            onSelect: target => this.choose(target),
            onGround: at => this.goTo(at),
            onFrame: now => this.framed(now),
            onLost: isLost => this.lost(isLost)
        })
        this.person = this.walker = new Walker(this.space)
        if (isPoint) this.walker.stand(kept.at, Number.isFinite(kept.heading) ? kept.heading : entry.heading)
        // a change of place at once: the view goes with it, and turns to the door while nobody sees it turn
        this.walker.cut = change =>
            this.world.change(() => {
                change()
                this.front(true)
            })
        this.walker.onArrive = () => {
            this.front()
            this.where(true)
            this.keep()
        }
        this.state = {
            at: this.walker.at,
            heading: this.walker.heading,
            yaw: 0,
            space: this.space.id,
            house: null,
            street: null,
            district: null,
            near: [],
            action: null,
            looking: null,
            moving: false,
            still: false,
            reduced: false,
            level: this.world.level,
            screenOpen: false,
            names: view.names
        }
        this.walker.whole = !!choices.walk
        this.world.actors.add(this.walker)
        this.world.followed = this.walker
        this.world.look({distance: kept.distance || START.distance, yaw: (kept.yaw ?? START.yaw) % (2 * Math.PI)}, true)
        this.quiet()
        this.watch()
        this.where(true)
    }

    /** What stands in the town, plain first; then what takes longer, while the person can walk already. */
    async build() {
        const {view, town, world, space} = this
        const report = (id, err) => console.error(`Village: ${id} was not built`, err)
        const stage = await TownStage.make(world, {view, town, level: world.level, report})
        if (this.closed) {
            stage.dispose()
            throw new Error("The village was left")
        }
        this.stage = space.stage = stage
        this.block()
        world.show(space)
        this.heard("baskets")
        figureMaker(world).then(make => {
            if (this.closed) return
            this.make = make
            this.walker.figure = make(0)
            this.walker.show(0)
            world.scene.add(this.walker.figure.group)
            world.wake()
        })
        const full = (stage.stages && stage.stages.full) || Promise.resolve()
        full.then(() => {
            if (this.closed) return
            this.block()
            world.fence()
            this.isFull = true
            this.readSling()
            this.judge()
        }).catch(err => report("the town's ornament", err))
    }
    /** What the camera keeps out of, and what fades when it is in the way. */
    block() {
        const {stage, town, trees} = this
        this.space.blocks = [
            ...stage.houses.flatMap(({id, blocks}) => blocks.map(block => ({...block, id}))),
            ...blocksOf(town, {trees, woods: stage.woods})
        ]
    }

    // ---- what the page is told ----

    on(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }
    tell(what) {
        for (const listener of this.listeners)
            try {
                listener(this, what)
            } catch (err) {
                console.error("Village", err)
            }
    }
    framed(now) {
        const {state, walker, world} = this
        Object.assign(state, {at: walker.at, heading: walker.heading, yaw: world.rig.now.yaw})
        // the view was turned while a key is held: on in its new direction
        if (this.steered && world.rig.now.yaw !== this.steered.yaw) this.steer(this.steered.way, this.steered)
        // the view turns to the front of the door they come to, unless it was turned by hand on the way
        if (this.coming && walker.line && walker.left < AHEAD) this.front()
        this.where()
        if (walker.moving !== state.moving) {
            state.moving = walker.moving
            this.tell("state")
        }
        if (this.onFrame) this.onFrame(now)
    }
    /** What the person is at, looked up when they have moved. */
    where(now = false) {
        const {state, walker} = this,
            [x, z] = walker.at,
            last = this.placed
        if (!now && last && Math.hypot(last[0] - x, last[1] - z) < 0.4) return
        this.placed = [x, z]
        const {street, district, doors} = whereIs(this.town, walker.at),
            known = doors.filter(({id}) => this.byId.get(id).door !== "garden"),
            door = known.length && known[0].away < REACH ? known[0].id : null,
            // who stands at a door is in the district of its house
            home = door && !walker.moving ? known[0].district : district,
            next = {street, district: home, near: known.map(({id}) => id), house: this.inApp || door}
        const isElsewhere = ["street", "district", "house"].some(name => next[name] !== state[name]),
            isNear = next.near.slice(0, 8).join() !== state.near.slice(0, 8).join()
        Object.assign(state, {at: walker.at, heading: walker.heading}, next)
        this.world.calm = !!door && !walker.moving
        this.offer(door)
        if (isElsewhere || isNear) this.tell("place")
    }
    /** What can be done where the person stands: the door's app, or the nearest thing with something to it. */
    offer(door) {
        const {state} = this,
            [x, z] = this.walker.at
        const away = ({at, size}) =>
            Math.hypot(Math.max(0, Math.abs(at[0] - x) - size[0] / 2), Math.max(0, Math.abs(at[1] - z) - size[1] / 2))
        const thing = (this.town.objects || [])
            .filter(object => THINGS[object.kind] && away(object) < REACH)
            .sort((a, b) => away(a) - away(b))[0]
        const house = door && this.byId.get(door)
        let action = null
        if (house && house.door === "open") {
            const app = state.names === "trade" ? house.title : house.appTitle
            action = {kind: "open", house: door, label: t("Open {app}", {app}), run: () => this.visit(door)}
        } else if (house && house.door === "shuttered")
            action = {kind: "closed", house: door, label: t("Not open to you"), run: () => this.tell("closed")}
        else if (thing) {
            const {kind, label, run} = THINGS[thing.kind]
            action = {kind, thing: thing.id, label: t(label), run: () => run(this, thing)}
        }
        const keyOf = one => one && [one.kind, one.house, one.thing, one.label].join()
        if (keyOf(action) === keyOf(state.action)) return
        state.action = action
        this.tell("action")
    }
    act() {
        const {action} = this.state
        if (action) action.run()
        return !!action
    }
    /** What the data say: another view of the town (doors, names), what waits, or that nothing may be shown any more. */
    heard(what) {
        const {data, stage} = this
        if (what === "refused") {
            this.three.fail(refusal(), "")
            return
        }
        if (what === "town") {
            this.view = data.town
            this.byId = new Map(this.view.houses.map(house => [house.id, house]))
            this.state.names = this.view.names
            this.choices = {...this.view.choices}
            this.walker.whole = !!this.choices.walk
            this.quiet()
            if (stage) {
                stage.setView(this.view)
                this.block()
                this.world.fence()
            }
            this.where(true)
            this.tell("view")
        }
        this.baskets = Object.fromEntries((data.baskets || []).map(basket => [basket.house, basket]))
        if (stage) stage.setBaskets(this.baskets)
        this.world.wake()
        this.tell("baskets")
        if (what === "baskets") this.readSling()
    }
    /** What waits at receiving hangs on the barn's hoist: asked for with the baskets, for who has the barn open. */
    async readSling() {
        const {house, source} = SLING,
            barn = this.byId.get(house)
        if (!barn || barn.door !== "open" || this.state.screenOpen || !this.stage || !this.stage.setSling) return
        const now = Date.now()
        if (now - (this.slungAt || 0) < 10000) return
        this.slungAt = now
        try {
            const {json} = await window.moqui.request(`${this.three.townUrl()}/readings?sourceId=${source}`),
                [reading] = ((json && json.sources) || []).flatMap(({readings}) => readings || [])
            if (!this.closed) this.stage.setSling(reading && ["ok", "stale"].includes(reading.state) ? reading.value : null)
        } catch (err) {
            console.info("What waits at receiving was not read", err && err.status)
        }
    }

    // ---- going about ----

    /** The place of an id: a house's step, an anchor, or beside a thing. */
    placeOf(id) {
        const {town} = this,
            house = town.houseOf(id)
        if (house) return {at: house.step, heading: house.out + Math.PI, out: house.out}
        const anchor = town.anchors.find(one => one.id === id)
        if (anchor) return {at: anchor.at, heading: TURN[anchor.face]}
        const thing = (town.objects || []).find(one => one.id === id)
        return thing && {at: [thing.at[0], thing.at[1] + thing.size[1] / 2 + 0.9], heading: Math.PI, out: 0}
    }
    /** Send the person to a house, an anchor, a thing or a point; the page stays as it is. Whoever goes on foot is not waited for. */
    goTo(where, {instant = false, far} = {}) {
        const place = Array.isArray(where) ? {at: where} : this.placeOf(where)
        if (!place) return
        this.look(null)
        this.coming = place.out === undefined ? null : {out: place.out, turns: this.world.turns}
        this.walker.go(place.at, {heading: place.heading, instant, far})
        this.world.wake()
    }
    /** Open the app of a house: its screen starts at once and the person gets there behind it. One without an open door is gone to. */
    visit(id) {
        const house = this.byId.get(id)
        if (house && house.door === "open" && house.path) this.three.open(house.path)
        else this.goTo(id)
    }
    choose({kind, id}) {
        if (kind === "house") {
            this.visit(id)
            return
        }
        const thing = (this.town.objects || []).find(one => one.id === id),
            has = thing && THINGS[thing.kind]
        this.goTo(id)
        if (has) has.run(this, thing)
    }
    /** The card of a thing, or none. */
    look(id) {
        if (this.state.looking === id) return
        this.state.looking = id
        this.tell("look")
    }
    /** Walk by hand: [x, z] in the camera's directions, x to the right and z toward the viewer, 1 long at most; null stops. */
    steer(way, {run = false} = {}) {
        if (way && !this.walker.push) {
            this.look(null)
            this.coming = null
        }
        const sin = Math.sin(this.world.rig.now.yaw),
            cos = Math.cos(this.world.rig.now.yaw)
        this.walker.steer(way && [way[0] * cos + way[1] * sin, way[1] * cos - way[0] * sin], run)
        this.steered = way && {way, run, yaw: this.world.rig.now.yaw}
        this.world.wake()
    }
    front(cut = false) {
        const {coming, world} = this
        if (!coming) return
        this.coming = null
        if (coming.turns === world.turns) world.look({yaw: facing(coming.out, world.goal.yaw)}, cut)
    }
    turn(direction) {
        this.world.turn(direction)
        this.keep()
    }
    zoom(factor) {
        this.world.zoom(factor)
        this.keep()
    }
    /** Turn the view so a house is seen from where the person stands. */
    face(id) {
        const place = this.placeOf(id)
        if (!place) return
        const {at} = this.town.houseOf(id) || place,
            [x, z] = this.walker.at,
            yaw = Math.atan2(x - at[0], z - at[1])
        this.world.turns++
        this.world.look({yaw: facing(yaw, this.world.goal.yaw)})
    }
    openMap() {
        this.shell.setUrl(this.three.mapUrl())
    }
    leave() {
        this.three.leave(true)
    }

    // ---- as the person wants it ----

    save(name, value) {
        this.shell.setPreference(name, value ? "Y" : "N")
    }
    setStill(isStill) {
        this.choices.still = !!isStill
        this.save("THREE_STILL", isStill)
        this.quiet()
    }
    setLevel(level) {
        this.three.setLevel(level)
        this.world.setLevel(level)
        this.state.level = this.world.level
        this.tell("state")
    }
    /** Nothing moves by itself where the person wants it so, or the system asks for less motion. */
    quiet() {
        const {classList} = document.body
        const reduced =
            classList.contains("m-motion-reduce") ||
            (matchMedia("(prefers-reduced-motion: reduce)").matches && !classList.contains("m-motion-full"))
        const still = reduced || !!this.choices.still
        if (this.state.still === still && this.state.reduced === reduced) return
        Object.assign(this.state, {still, reduced})
        this.world.still = this.walker.still = still
        this.world.wake()
        this.tell("state")
    }
    /** Draws for a second with all it has, once on a device where no level was chosen, and takes a level less where that is too slow. */
    async judge() {
        const {world, three} = this,
            isAsked = () => !this.closed && !world.held && !document.hidden && !three.level()
        if (this.judging || three.measured() || !this.isFull || !isAsked()) return
        this.judging = true
        // the level that was chosen before says nothing of what the device can do
        world.setLevel("high")
        // what is still being made ready is not counted
        await world.measure(300)
        while (MOST[world.level] && isAsked()) {
            const times = (await world.measure(1000)).sort((a, b) => a - b),
                middle = times[times.length >> 1] || 999
            if (middle <= MOST[world.level]) break
            world.setLevel(middle > 60 || world.level === "medium" ? "low" : "medium")
        }
        this.judging = false
        if (!isAsked()) return
        three.setMeasured(world.level)
        this.state.level = world.level
        this.tell("state")
    }

    // ---- the page and the town ----

    houseOfPath(path) {
        const [, app] = /^\/q?apps\/([^/?#]+)/.exec(path) || []
        return app ? this.view.houses.find(house => house.path === app) || null : null
    }
    /** The page is at a path: the person is at that app's house. On the town's own page they stay where they are. */
    at(path, isTown) {
        const {state, world, walker} = this,
            isFirst = !this.isPlaced,
            wasOpen = state.screenOpen,
            house = isTown ? null : this.houseOfPath(path)
        this.isPlaced = true
        this.keys.release()
        state.screenOpen = !isTown
        world.held = !isTown
        if (isTown && wasOpen) this.left = state.house || ""
        this.inApp = house ? house.id : null
        if (house) {
            if (isFirst) {
                const {at, heading, out} = this.placeOf(house.id)
                walker.stand(at, heading)
                world.look({yaw: facing(out, world.goal.yaw)}, true)
            } else this.goTo(house.id, {far: BEHIND, instant: world.pace > SLOW})
        }
        // a right, a name or a setting may be another by the time the page over the town is closed
        if (!isTown) this.data.pause()
        else if (wasOpen) this.data.load()
        this.where(true)
        this.keep()
        world.wake()
        this.tell("state")
        if (isTown) this.judge()
    }
    /** The place, for this tab: a page that is loaded again has the person where they were. */
    keep() {
        const {goal, heading} = this.walker
        this.three.store.write({at: goal, heading, distance: this.world.goal.distance, yaw: this.world.goal.yaw})
    }
    watch() {
        this.keys = walkingKeys({
            isOn: () => !this.state.screenOpen && !this.closed,
            steer: (way, how) => this.steer(way, how)
        })
        const dress = () => {
            const dark = document.body.classList.contains("body--dark")
            if (dark !== this.world.dark) this.world.setDark(dark)
            this.quiet()
        }
        const theme = new MutationObserver(dress),
            motion = matchMedia("(prefers-reduced-motion: reduce)"),
            keep = () => this.keep(),
            // a town that opened in a tab behind is measured when it is seen
            seen = () => this.judge()
        theme.observe(document.body, {attributes: true, attributeFilter: ["class"]})
        motion.addEventListener("change", dress)
        window.addEventListener("pagehide", keep)
        document.addEventListener("visibilitychange", seen)
        this.offs = [
            () => theme.disconnect(),
            () => motion.removeEventListener("change", dress),
            () => window.removeEventListener("pagehide", keep),
            () => document.removeEventListener("visibilitychange", seen)
        ]
    }
    /** The browser takes the drawing away now and then and gives it back; when it does not, or does it twice, there is the map. */
    lost(isLost) {
        clearTimeout(this.waiting)
        if (!isLost) return
        const giveUp = () =>
            this.three.fail(new Error("The drawing was lost"), t("The town could not be drawn any more, so here is the map."))
        this.losses = (this.losses || 0) + 1
        if (this.losses > 1) giveUp()
        else this.waiting = setTimeout(giveUp, 5000)
    }
    async people(count) {
        const {people} = await import("./measure.mjs")
        people(this, count)
    }
    async measure() {
        const {numbers} = await import("./measure.mjs")
        return numbers(this)
    }
    close() {
        if (this.closed) return
        this.closed = true
        clearTimeout(this.waiting)
        this.keys.end()
        this.offs.forEach(off => off())
        this.data.stop()
        this.listeners.clear()
        this.world.dispose()
    }
}

/** The things a person can do something with, by their kind in the layout. */
const THINGS = {
    "map-table": {kind: "map", label: "Open the map", run: village => village.openMap()},
    swallow: {kind: "look", label: "Look at the brass swallow", run: (village, {id}) => village.look(id)},
    ceiba: {kind: "look", label: "Look at Hai Ikthiss", run: (village, {id}) => village.look(id)}
}
