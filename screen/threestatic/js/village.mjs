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
// The village behind the shell: the world with the town in it, the person who walks there, and what the page is told of both. A space is
// the street, or a room behind a door (inside.mjs), for which the street is kept as it was. three-boot.js opens the village once and keeps
// it in step with the page; the town's own page and what lies over the town (screen/village/Town.qvue, hud.mjs) read `state`, listen
// with `on` and call the methods here.
import {World} from "./world.mjs"
import {blocksOf} from "./pure/blocks.mjs"
import {START, facing} from "./pure/camera.mjs"
import {TURN, readLayout, setDoors, shutGate, walkGrid} from "./pure/layout.mjs"
import {chosenOf, isChained, laid, pathsOf, shownOf, stopsAt, toggled} from "./pure/paths.mjs"
import {placeTrees} from "./pure/planting.mjs"
import {nearestFree, whereIs} from "./pure/walk.mjs"
import {Losses} from "./pure/losses.mjs"
import {TownStage} from "./town-stage.mjs"
import {TownData, keepPaths, keptPaths} from "./town-data.mjs"
import {Walker} from "./walker.mjs"
import {walkingKeys} from "./keys.mjs"
import {Inside} from "./inside.mjs"
import {addressOf, countText} from "./basket.mjs"
import {SAYS, toldAt} from "./pure/street-words.mjs"
import {KIND as MEETING_DOOR} from "./pure/meeting-doors.mjs"
import {StreetData} from "./street-data.mjs"
import {Acts} from "./acts.mjs"
import {HudData} from "./tracker.mjs"
import {Way} from "./way.mjs"
import {Tour} from "./walks.mjs"
import {Sounds} from "./sounds.mjs"
import {ModHost} from "./mods.mjs"
import {Looks, PATIENCE} from "./looks.mjs"
import {rolesOf} from "./pure/plan.mjs"
import {Theme} from "./pure/theme.mjs"
import {TOWN} from "./pure/theme-millrace.mjs"
import {Presence, followSession} from "./presence.mjs"
import {Together} from "./together.mjs"
import {Voices} from "./voices.mjs"
import {MeetingDoors, knockOf} from "./meeting-doors.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** A person stands at a door or a thing when it is this near, in metres. */
const REACH = 2.6
/** The view turns to a door's front so many metres before it. */
const AHEAD = 5
/** Behind a page that opens nobody runs farther than this, and nobody runs at all where a frame takes so many milliseconds: the page
 *  would wait for each. */
const BEHIND = 14,
    SLOW = 40
/** Milliseconds a frame may take, in the middle of a second's drawing, for a level to be kept. */
const MOST = {high: 22, medium: 34}
/** A page of the village itself or of its meetings, which is no app. */
const VILLAGE = /^\/q?apps\/(village|venue)(\/|$)/
/** The page of a call, which is taken wherever the person is: it leaves them there. */
const CALL = /^\/q?apps\/Comms\/Calls\/Call(\/|$)/
/** The town's own streets, as the server names a place where others are; a room has the id of its house. */
const STREET = "street"
/** From so many on the browser may be asking for frames this seldom of itself. */
const SELDOM = 400

const doorsOf = ({houses}) => Object.fromEntries(houses.map(({id, door}) => [id, door]))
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
        // a path may have been turned on since it was asked for
        if (three.asked) data.load(three.asked, three.askedAt)
        else data.load()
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
            town = readLayout(view.layout, doorsOf(view)),
            {choices = {}} = view
        Object.assign(this, {three, shell, data, view, town, choices})
        // before all that listens and asks: a browser that cannot draw makes no more of the village than this
        this.world = new World({
            roles: view.roles,
            level: three.level() || three.measured() || "high",
            dark: document.body.classList.contains("body--dark"),
            onSelect: (target, how) => this.choose(target, how),
            onPoint: (target, at) => this.pointAt(target, at),
            onGround: at => (this.others.isPointing ? this.others.pointAt(at) : this.goTo(at)),
            onFrame: now => this.framed(now),
            onLost: isLost => this.lost(isLost),
            onFault: err => this.mods.clearScene(err)
        })
        this.baskets = {}
        this.standing = new StreetData({shell, base: three.townUrl(), changed: () => this.heardStreet()})
        this.meetings = new MeetingDoors(this)
        // the meeting whose door they look in at, for the page
        this.meeting = ""
        // what is of the person's own: what is due, and what they do from here
        this.tracker = new HudData({shell, base: three.townUrl(), changed: () => !this.closed && this.tell("hud")})
        this.acts = new Acts({shell, changed: () => !this.closed && this.tell("acts"), stale: houses => this.readAnew(houses)})
        // who builds each thing and sounds how: the look that is built in, the mods over it, and the pack that the person wears. The rooms' is put in with
        // the first of them (inside.mjs)
        this.theme = new Theme((id, err) => console.error(`Village: ${id} was not built`, err))
        this.theme.add("base", TOWN, "millrace")
        this.looks = new Looks({theme: this.theme})
        this.sounds = new Sounds(() => !!this.choices.sound, this.theme)
        this.mods = new ModHost({world: view.world, theme: this.theme, village: this}, view.mods)
        // the paths of the business there are for the person and the ids of those that are on; what is drawn of these, and at each house
        Object.assign(this, {paths: [], chosen: [], laid: null, stops: {}, isChained: false})
        this.listeners = new Set()
        this.onFrame = null
        // where the focus goes back to when a screen over the town closes: a house, or "" for none; null while there is no such way back
        this.left = null
        this.scope = ""
        // before the house of the app that they opened from the room of another, {at, heading, gait}: there they are to the others
        this.working = null
        // the room the person is in, and the one they are on their way into
        this.inside = null
        this.entering = ""
        this.order = 0
        // what lies over the room, and whether it leaves so little of the window that the person themselves is looked at
        this.inset = {}
        this.beside = [0, 0]
        this.isTight = false
        this.byId = new Map(view.houses.map(house => [house.id, house]))
        const isPoint = Array.isArray(kept.at) && kept.at.length === 2 && kept.at.every(Number.isFinite),
            gate = town.anchors.find(({id}) => id === "gate"),
            entry = {at: gate.at, heading: TURN[gate.face] ?? Math.PI}
        this.street = this.space = {
            id: town.space,
            kept: true,
            town,
            extent: town.extent,
            grid: walkGrid(town, {trees: (this.trees = placeTrees(town))}),
            entry,
            stage: null,
            blocks: []
        }
        this.person = this.walker = new Walker(this.space)
        if (isPoint)
            this.walker.stand(
                shutGate(town, kept.at)?.at || kept.at,
                Number.isFinite(kept.heading) ? kept.heading : entry.heading
            )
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
            zone: null,
            station: null,
            portal: null,
            pointed: null,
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
        // the others who are where the person is, and where the person is to them
        this.presence = new Presence({
            client: shell.notificationClient || null,
            choice: choices.shown,
            figure: choices.figure,
            showsName: !!choices.showsName,
            keep: shown => this.askShown(shown),
            chatStatus: () => window.moqui.chat?.state?.me?.status,
            spot: () => this.standsAt()
        })
        this.presence.on(event => this.heardOthers(event))
        // where they are led, and the guided walk they are on
        this.way = new Way(this)
        this.tour = new Tour(this)
        // who else is there, and what they and the person do. Before the first place, or its people would not be heard of
        this.others = new Together(this)
        this.others.meet(this.presence)
        // those of them who can be talked to
        this.voices = new Voices(this)
        const isUpright = window.innerHeight > window.innerWidth
        this.world.actors.add(this.walker)
        this.world.followed = this.walker
        this.world.look(
            {distance: kept.distance || START.distance, yaw: (kept.yaw ?? START[isUpright ? "upright" : "yaw"]) % (2 * Math.PI)},
            true
        )
        this.quiet()
        this.watch()
        this.where(true)
    }

    /** What stands in the town, plain first; then what takes longer, while the person can walk already. */
    async build() {
        const {view, town, world, space, theme} = this
        const report = (id, err) => console.error(`Village: ${id} was not built`, err)
        await Promise.all([
            this.mods.load(),
            Promise.race([this.wear(view.theme), new Promise(done => setTimeout(done, PATIENCE))])
        ])
        if (this.closed) throw new Error("The village was left")
        const stage = TownStage.make(world, {view, town, level: world.level, theme, report})
        this.stage = space.stage = stage
        this.block()
        this.heard("baskets")
        // a page that is loaded again in a room comes back into it: the street is there for the way out
        const {room} = this.three
        if (room) world.keep(space)
        if (!room || !(await this.enter(room, {...this.insideKept(room), isFirst: true}))) world.show(space)
        if (this.closed) throw new Error("The village was left")
        this.mods.ready()
        // where they run takes a moment to find, which nobody waits for before they can walk
        const soon = window.requestIdleCallback ? run => requestIdleCallback(run, {timeout: 1000}) : setTimeout
        soon(() => !this.closed && this.readPaths())
        this.others.dress().then(() => this.others.wearOwn())
        this.finished(stage)
    }
    /** The rest of a town is there, once it is built. */
    finished(stage) {
        const full = (stage.stages && stage.stages.full) || Promise.resolve()
        full.then(() => {
            if (this.closed || this.stage !== stage) return
            this.block()
            if (!this.inside) this.world.fence()
            this.isFull = true
            this.readStreet()
            this.judge()
        }).catch(err => console.error("Village: the town's ornament was not built", err))
    }

    // ---- the look ----

    /** The theme pack the person wears from now on, as the server has it, or null for the look that is built in: loaded, and then the town is drawn anew
     *  around them. One that cannot be loaded leaves the look that is built in, and they are told. */
    async wear(pack) {
        const {looks, acts} = this
        // the page takes its colors from `theme` too: one that could not be loaded is none
        if (looks.isWorn(pack)) {
            if (looks.isOut) this.view.theme = null
            return
        }
        this.view.theme = pack || null
        try {
            if (!(await looks.wear(pack, {withRooms: !!(this.inside || this.entering)}))) return
        } catch (err) {
            console.error(`Village: the look ${pack.id} was not loaded`, err)
            if (this.closed || !looks.isWorn(pack)) return
            this.view.theme = null
            acts.tell({text: t("The look {name} could not be loaded. The town looks as it always does.", {name: pack.data?.title || pack.id}), isRefused: true}) // prettier-ignore
        }
        if (this.inside || this.entering) await this.wearInRooms()
        if (this.closed) return
        this.world.paint(this.roles)
        this.tell("view")
        await this.redraw()
    }
    /** The colors of the town: those of the pack where one is worn. */
    get roles() {
        return this.looks.worn ? rolesOf(this.view) : this.view.roles
    }
    /** What the look has for the rooms, before one is built. */
    async wearInRooms() {
        const {worn} = this.looks
        try {
            await this.looks.rooms()
        } catch (err) {
            if (worn.isTold || this.closed) return
            worn.isTold = true
            console.error(`Village: the rooms of the look ${worn.id} were not loaded`, err)
            this.acts.tell({text: t("The rooms of this look could not be loaded. They look as they always do."), isRefused: true})
        }
    }
    /** Builds all that is drawn again, as somebody else builds it by now: behind a short fade, with everybody where they are. */
    redraw() {
        if (!this.stage || this.redrawing) return this.redrawing || Promise.resolve()
        this.redrawing = new Promise(done => this.world.change(done)).then(() => {
            this.redrawing = null
            if (!this.closed) return this.rebuild()
        })
        return this.redrawing
    }
    /** Whether the town or the room they are in calls something by this name in its layout. */
    uses(name) {
        return [this.view.layout, this.inside?.view?.layout].some(layout => JSON.stringify(layout || null).includes(`"${name}"`))
    }
    async rebuild() {
        const {view, town, world, theme, street, inside} = this
        const report = (id, err) => console.error(`Village: ${id} was not built`, err)
        const stage = (this.stage = world.restage(street, () =>
            TownStage.make(world, {view, town, level: world.level, theme, report})
        ))
        stage.setBaskets(this.baskets)
        stage.setStreet(this.standing.street)
        stage.setMeetings(this.meetings.placed)
        stage.setPaths(this.laid)
        this.block()
        if (!inside) world.fence()
        this.mods.place()
        this.finished(stage)
        await Promise.all([
            this.others.dress().then(() => !this.closed && this.others.wearOwn()),
            inside && !this.entering && this.enter(inside.house, {again: true})
        ])
        this.way.look()
    }
    /** They go into a meeting: they stand at its door in the town meanwhile, and come out there. One that meets nowhere in the town leaves them where
     *  they are. */
    goInto(chatRoomId) {
        const door = this.meetings.placed.find(one => one.isTheirs && one.chatRoomId === chatRoomId)
        if (door && !this.inside) this.walker.stand(door.goal, door.out + Math.PI)
        this.keep()
    }
    /** What the camera keeps out of, and what fades when it is in the way. */
    block() {
        const {stage, town, trees} = this
        this.street.blocks = [
            ...stage.houses.flatMap(({id, blocks}) => blocks.map(block => ({...block, id}))),
            ...blocksOf(town, {trees, woods: stage.woods, own: stage.ownBoxes})
        ]
    }

    // ---- what the page is told ----

    on(listener) {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }
    tell(what) {
        this.mods.told(what)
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
        this.way.moved()
        this.sounds.walked(walker.at, {isInside: !!this.inside, speed: walker.speed, isCut: walker.still})
        if (walker.moving !== state.moving) {
            state.moving = walker.moving
            this.tell("state")
        }
        this.mods.framed(now)
        if (this.onFrame) this.onFrame(now)
    }
    /** What the person is at, looked up when they have moved. */
    where(now = false) {
        if (this.inside) {
            this.inside.where(now)
            this.voices.look()
            return
        }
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
            .filter(object => THINGS[object.kind] && !THINGS[object.kind].isDoor && away(object) < REACH && this.says(object))
            .sort((a, b) => away(a) - away(b))[0]
        const house = door && this.byId.get(door),
            meeting = this.meetings.at(this.walker.at)
        let action = null
        const goIn = house && house.room && {kind: "in", house: door, label: t("Go in"), run: () => this.goIn(door)}
        if (meeting) action = this.meetings.actionOf(meeting)
        else if (house && house.door === "open") {
            const app = state.names === "trade" ? house.title : house.appTitle,
                open = {kind: "open", house: door, label: t("Open {app}", {app}), run: () => this.openApp(door)}
            // the door leads to the app or into the room, as the person chose, and the other way is offered second
            action = goIn ? (this.isRoomFirst ? {...goIn, second: open} : {...open, second: goIn}) : open
        } else if (goIn) action = goIn
        else if (house && house.door === "shuttered")
            action = {kind: "closed", house: door, label: t("Not open to you"), run: () => this.tell("closed")}
        else if (thing) {
            const {kind, label, run} = THINGS[thing.kind]
            action = {kind, thing: thing.id, label: label ? t(label) : this.toldAt(thing).title, run: () => run(this, thing)}
        } else if (
            this.town.walls.some(({isShut, arches}) => isShut && arches.some(({at}) => Math.hypot(at[0] - x, at[1] - z) < REACH))
        )
            action = {kind: "closed", label: t("The works: not open to you"), run: () => this.tell("closed")}
        const keyOf = one => one && [one.kind, one.house, one.thing, one.label, one.second && one.second.label].join()
        if (keyOf(action) === keyOf(state.action)) return
        state.action = action
        this.tell("action")
    }
    act() {
        const {action} = this.state
        if (action) action.run()
        return !!action
    }
    /** The second of what can be done here. */
    actToo() {
        const {second} = this.state.action || {}
        if (second) second.run()
        return !!second
    }
    /** A knock at the door they stand at, that of a meeting too, or the bell of a counter. */
    knock() {
        const one = knockOf(this.state.action)
        if (one) one.run()
        return !!one
    }
    /** Whether a door leads into the room first, where there is one. */
    get isRoomFirst() {
        return this.choices.door === "room"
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
            this.mods.changed(this.view.mods)
            this.wear(this.view.theme)
            this.byId = new Map(this.view.houses.map(house => [house.id, house]))
            this.state.names = this.view.names
            this.choices = {...this.view.choices}
            this.walker.whole = !!this.choices.walk
            // one that was kept in the page says what they had chosen once
            if (data.at) {
                this.presence.kept.take(this.choices.shown || "", data.at)
                this.presence.wear(this.choices.figure || {})
                this.presence.nameBy(!!this.choices.showsName)
            }
            Object.assign(this.choices, {shown: this.presence.choice, figure: this.presence.figure})
            this.others.wearOwn()
            this.quiet()
            // gates that opened or were shut: where one can walk is another ground
            if (setDoors(this.town, doorsOf(this.view))) {
                Object.assign(this.street, {grid: walkGrid(this.town, {trees: this.trees}), ways: null})
                const {walker} = this
                if (!this.inside) walker.enter(this.street, shutGate(this.town, walker.at)?.at || walker.at, walker.heading)
            }
            if (stage) {
                stage.setView(this.view)
                this.block()
                if (!this.inside) this.world.fence()
            }
            this.where(true)
            if (stage) this.readPaths()
            this.way.look()
            this.tell("view")
        }
        this.baskets = Object.fromEntries((data.baskets || []).map(basket => [basket.house, basket]))
        if (stage) stage.setBaskets(this.baskets)
        if (!this.inside) this.world.wake()
        this.tell("baskets")
    }

    /** Whether the person is a visitor from outside: what there is for staff alone is then neither asked for nor shown. */
    get isVisit() {
        return !!this.view.visit
    }

    // ---- the others ----

    /** Where the person is to the others, {at, heading, gait}. Another part of the place is silent before the server is told that they are there. */
    standsAt() {
        if (this.voices) this.voices.look()
        return this.working || {at: this.walker.at, heading: this.walker.heading, gait: this.walker.gait}
    }
    /** What of the presence is the person's own: what they chose, and that they are in the place no more. Of those there `others` hears. */
    heardOthers(event) {
        const {type, shown, figure} = event
        if (type === "say" && !this.closed) this.mods.heard(event)
        if (this.closed || !["chosen", "left"].includes(type)) return
        if (type === "chosen") {
            Object.assign(this.choices, {shown, figure})
            this.others.wearOwn()
        }
        this.tell("people")
    }
    /** The person is among those of the street, or of the room they are in; among nobody while made-up people walk there. */
    mingle() {
        const isInRoom = this.inside && !this.working
        this.presence.enter(this.others.presence !== this.presence ? "" : isInRoom ? this.inside.house : STREET)
    }
    /** Where others see the person from now on: "all", "town" or "none". Resolves to why it was not kept, or "". */
    async setShown(shown) {
        try {
            await this.presence.kept.set(shown)
            return ""
        } catch (err) {
            return [].concat((err && err.json && err.json.errors) || t("That did not come through. Try again.")).join(" ")
        }
    }

    /** Has the server keep a choice, or asks for the one it has. */
    async askShown(shown) {
        const url = (this.shell.basePath || "/apps") + "/village/Town/seen",
            {json} = await window.moqui.request(url, shown ? {method: "POST", params: {shown}} : {})
        if (typeof json.showsName === "boolean") this.presence.nameBy(json.showsName)
        return json.shown || ""
    }
    /** Whether everybody is told the name that is recorded for a visitor. Resolves to why it was not kept, or "". */
    async setShowsName(showsName) {
        const url = (this.shell.basePath || "/apps") + "/village/Town/seen"
        try {
            const {json} = await window.moqui.request(url, {method: "POST", params: {showName: showsName ? "Y" : "N"}})
            this.presence.nameBy(!!json.showsName)
            return ""
        } catch (err) {
            return [].concat((err && err.json && err.json.errors) || t("That did not come through. Try again.")).join(" ")
        }
    }

    // ---- the paths of the business ----

    /** Which paths there are for the person and which of them are on. The map changes them too, so they are read again as its page is closed. */
    readPaths() {
        const {view, town, shell, choices} = this,
            paths = pathsOf(town, doorsOf(view)),
            chosen = chosenOf(keptPaths(shell, choices.paths), paths)
        if (JSON.stringify([paths, chosen]) === JSON.stringify([this.paths, this.chosen])) return
        this.paths = paths
        this.layPaths(chosen)
    }
    /** One path on or off, which is kept. */
    togglePath(id) {
        if (!this.paths.some(path => path.id === id)) return
        const chosen = toggled(this.chosen, id, this.paths)
        keepPaths(this.shell, chosen)
        this.layPaths(chosen)
    }
    /** Puts the chosen paths in the streets, and tells the page. */
    layPaths(chosen) {
        const {paths, town, stage} = this,
            shown = [...shownOf(paths, chosen), ...this.tour.shown(paths, chosen)]
        this.chosen = chosen
        this.laid = shown.length ? laid(shown, town) : null
        this.stops = stopsAt(shown)
        this.isChained = isChained(paths, chosen)
        if (stage) stage.setPaths(this.laid)
        if (!this.inside) this.world.wake()
        this.tell("paths")
    }

    // ---- what stands in the street ----

    /** Asks for it once the town is whole, as it stands on what is drawn last; while a page lies over the town or the person is in a room, not. */
    readStreet() {
        const {standing, state} = this
        if (!this.isFull || this.closed || this.isVisit) return
        if (state.screenOpen || this.inside) standing.pause()
        else {
            if (standing.street && !standing.isRead) this.heardStreet()
            standing.load()
            this.meetings.load()
        }
    }
    heardStreet() {
        if (this.closed) return
        if (this.stage && this.stage.setStreet) this.stage.setStreet(this.standing.street)
        if (this.inside) return
        const {looking} = this.state,
            looked = looking && this.town.objects.find(({id}) => id === looking)
        if (looked && !this.says(looked)) this.look(null)
        this.where(true)
        this.tell("street")
    }
    /** What waits is asked for again, as it changed: by what was done from here, in the houses named. */
    readAnew(houses) {
        if (this.closed) return
        this.data.hurry()
        this.standing.hurry()
        this.tracker.load(true)
        if (this.inside && houses.includes(this.inside.house)) this.inside.data.load()
    }
    /** What a thing says to this person, for its card (toldAt of pure/street-words.mjs), or null. */
    toldAt(thing) {
        return toldAt(this.standing.street, thing, t, countText)
    }
    says(thing) {
        return !SAYS.includes(thing.kind) || !!this.toldAt(thing)
    }

    // ---- going about ----

    /** The place of an id: a house's step, an anchor, or beside a thing. What is behind shut gates is gone to as far as these. */
    placeOf(id) {
        const {town} = this,
            house = town.houseOf(id),
            gate = house && this.gateTo(house.at)
        if (gate) return gate
        if (house) return {at: house.step, heading: house.out + Math.PI, out: house.out}
        const anchor = town.anchors.find(one => one.id === id)
        if (anchor) return {at: anchor.at, heading: TURN[anchor.face]}
        const thing = (town.objects || []).find(one => one.id === id)
        if (thing && thing.goal) return {at: thing.goal, heading: thing.out + Math.PI, out: thing.out}
        return thing && {at: [thing.at[0], thing.at[1] + thing.size[1] / 2 + 0.9], heading: Math.PI, out: 0}
    }
    gateTo(at) {
        const gate = shutGate(this.town, at)
        return gate && {...gate, heading: gate.out + Math.PI}
    }
    /** Send the person to a house, an anchor, a thing or a point; the page stays as it is. Whoever goes on foot is not waited for. */
    goTo(where, {instant = false, far} = {}) {
        if (this.inside) {
            this.look(null)
            this.inside.goTo(where, {instant})
            return
        }
        // a point of the ridge is gone to at its foot, and that may be behind the gates
        const ground = Array.isArray(where) && (nearestFree(this.street.grid, where, 20) || where),
            place = ground ? this.gateTo(ground) || {at: where} : this.placeOf(where)
        if (!place) return
        this.look(null)
        this.coming = place.out === undefined ? null : {out: place.out, turns: this.world.turns}
        this.walker.go(place.at, {heading: place.heading, instant, far})
        this.world.wake()
    }
    /** Through the door of a house: its app starts at once and the person gets there behind it, or the room, for who chose that and for who
     *  has no more of it than its front. One without an open door is gone to. */
    visit(id) {
        const house = this.byId.get(id)
        if (!house) return
        const isOpen = house.door === "open" && !!house.path
        if (house.room && (this.isRoomFirst || !isOpen)) this.goIn(id)
        else if (isOpen) this.openApp(id)
        else this.goTo(id)
    }
    openApp(id) {
        const {path} = this.byId.get(id) || {}
        if (path) this.three.open(path)
    }
    /** A page of an app over the town, at an address of its own. */
    openPage(path, parameters) {
        this.shell.setUrl(addressOf(this.shell.linkBasePath || "/qapps", path, parameters))
    }
    /** Open a list or a book from where the person is in a room; closing it leads back to that station. */
    openAt({path, parameters}, station) {
        this.opened = station
        this.openPage(path, parameters)
    }
    /** The pointer is over something of a room, or over nothing: the page says what it is. */
    pointAt(target, at) {
        const {state} = this,
            next = this.inside && target && target.kind !== "person" ? {...target, at} : null,
            keyOf = one => one && [one.kind, one.id, one.station].join()
        this.others.over = target && target.kind === "person" ? target.id : ""
        if (keyOf(next) === keyOf(state.pointed)) return
        state.pointed = next
        this.tell("pointed")
    }
    choose(target, how) {
        if (this.others.takes(target)) return
        if (this.inside) {
            this.inside.choose(target, how)
            return
        }
        const {kind, id} = target
        if (kind === "house") {
            this.visit(id)
            return
        }
        const thing = (this.town.objects || []).find(one => one.id === id),
            has = thing && this.says(thing) && THINGS[thing.kind]
        // what stands on the ridge is seen from where the person is
        if (!thing || !thing.y) this.goTo(id)
        if (has && has.run) has.run(this, thing)
    }
    /** The card of a thing, or none. */
    look(id) {
        this.acts.leave()
        if (id) this.others.choose("")
        if (this.state.looking === id) return
        this.state.looking = id
        if (id) this.sounds.play("paper")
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
    /** Turn the view so a house is seen from where the person stands. A room is seen whole. */
    face(id) {
        if (this.inside) return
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
    /** Out of the town, which is closed, to the map. */
    leave() {
        this.three.exit()
    }

    // ---- into a room and out again ----

    /** By the address, so Back leaves the room and a page that is loaded again comes back into it. A second press while the door opens does
     *  nothing: the same address once more would load the page again. */
    goIn(house) {
        if (this.entering !== house) this.three.goIn(house)
    }
    goOut() {
        this.three.goOut()
    }
    /** Into the house the person is at, or out of the room they are in. */
    through() {
        const house = this.byId.get(this.state.house)
        if (this.inside) this.goOut()
        else if (house && house.room) this.goIn(house.id)
    }
    /** Into the room of a house, or into the same one made `again`. The person arrives at its door, or where `at` says. Resolves true when
     *  they are in it, and false when they are not: it is not there for them, or they went elsewhere meanwhile. */
    async enter(house, {again = false, at, heading, isFirst = false} = {}) {
        const order = ++this.order,
            isOver = () => order !== this.order || this.closed
        this.entering = house
        if (!isFirst) this.tell("state")
        let inside = null
        try {
            inside = await Inside.open(this, house)
        } catch (err) {
            if (isOver()) return false
            this.entering = ""
            if (err && err.code === "refused") this.heard("refused")
            else {
                if (!err || err.code !== "none") console.error(`The room ${house} did not open`, err)
                this.shutOut(house, !!err && err.code === "none")
            }
            return false
        }
        const drop = () => {
            inside.close()
            inside.space.stage.dispose()
            return false
        }
        if (isOver()) return drop()
        const put = () => (isOver() ? drop() : this.stand(inside, {again, at, heading}))
        if (isFirst || again) return put()
        return new Promise(done => this.world.change(() => done(put())))
    }
    /** The person is in the room, and the street is kept as it is. */
    stand(inside, {again, at, heading}) {
        const {world, walker, state, inside: was} = this,
            {space, house} = inside
        this.entering = ""
        if (was) was.close()
        else {
            this.outside = {distance: world.goal.distance, yaw: world.goal.yaw}
            this.data.pause()
            this.standing.pause()
        }
        const {yaw, distance} = world.goal,
            place = again
                ? {at: walker.at, heading: walker.heading}
                : {at: at || space.entry.at, heading: heading ?? space.entry.heading}
        Object.assign(this, {inside, space, coming: null})
        Object.assign(state, {space: house, house: null, street: null, district: null, zone: null, station: null, portal: null, near: [], action: null, pointed: null}) // prettier-ignore
        if (!again) state.looking = null
        world.calm = false
        world.show(space)
        walker.enter(space, place.at, place.heading)
        if (this.steered) walker.steer(null)
        world.look(again ? {distance, yaw} : {distance: inside.fitAt(0).distance, yaw: 0}, true)
        if (state.screenOpen) inside.data.pause()
        inside.where(true)
        this.keep()
        this.cameElsewhere()
        return true
    }
    /** Out of the room: the street is there as it was, with the person before the door, their back to it. */
    leaveRoom() {
        const {inside} = this
        this.order++
        this.entering = ""
        if (!inside) return Promise.resolve(false)
        return new Promise(done =>
            this.world.change(() => {
                if (this.inside !== inside || this.closed) {
                    done(false)
                    return
                }
                const {world, walker, state, street, outside} = this
                inside.close()
                Object.assign(this, {inside: null, space: street})
                Object.assign(state, {space: street.id, zone: null, station: null, portal: null, near: [], action: null, looking: null, pointed: null}) // prettier-ignore
                this.center()
                world.show(street)
                this.before(inside.house, outside)
                if (!state.screenOpen) this.data.load()
                this.readStreet()
                this.cameElsewhere()
                done(true)
            })
        )
    }
    /** They went through a door. */
    cameElsewhere() {
        this.sounds.play("door")
        this.voices.look()
        // they are told while the person is still among them
        this.others.leave(true)
        if (this.isPlaced) this.mingle()
        this.others.changedSpace()
        this.way.changedSpace()
        this.tell("space")
        this.tour.changedSpace()
    }
    /** The person stands at the door of a house, their back to it, and sees it from its front. */
    before(id, {distance, yaw} = this.world.goal) {
        const {world, walker, street} = this,
            place = this.town.houseOf(id) ? this.placeOf(id) : null
        if (place) {
            walker.enter(street, place.at, place.out)
            world.look({distance, yaw: facing(place.out, yaw)}, true)
        } else {
            walker.enter(street)
            world.look({distance, yaw}, true)
        }
        this.where(true)
        this.keep()
    }
    /** They are in the street before that house, and the address says so: there is no such room for them (isNone), or it did not come. */
    shutOut(house, isNone = true) {
        if (!this.inside) this.before(house)
        this.three.goOut({replace: true})
        if (isNone) this.tell("shut")
        else this.acts.tell({text: t("The room could not be opened."), isRefused: true, again: () => this.enterAgain(house)})
    }
    /** What they asked for did not come, and they ask once more. */
    enterAgain(house) {
        this.acts.close()
        this.goIn(house)
    }
    /** What of the window the village has not, in pixels: `beside`, how wide what stands or lies at its left and right is (the menu, a call, the
     *  tray, Assist). While the person is in a room, what lies over that too: `corner`, the width and height from the window's edges of what the
     *  small map takes of the upper right one, and a card over an edge of the window, {top, right, bottom, left}; and whether what is left is so
     *  little that the person is to be in the middle of it. */
    cover({beside = [0, 0], ...inset}, isTight = false) {
        Object.assign(this, {inset, beside, isTight})
        if (this.inside) this.world.wake()
        else this.center()
    }
    /** The person in the street is in the middle of the part of the window the village has. */
    center() {
        const [left, right] = this.beside
        this.world.setInset({left, right})
    }

    // ---- what is done from here ----

    /** One act of an app, of those a station or a slip offers, in the house of the app. */
    async run(offer, house) {
        const isDone = await this.acts.run(offer, house)
        if (isDone) this.sounds.play(/\.take/.test(offer.act) ? "crate" : "bell")
        return isDone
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
            // the street takes more than any room
            isAsked = () => !this.closed && !this.inside && !world.held && !document.hidden && !three.level()
        if (this.judging || three.measured() || !this.isFull || !isAsked()) return
        this.judging = true
        // the level that was chosen before says nothing of what the device can do
        world.setLevel("high")
        // what is still being made ready is not counted
        await world.measure(300)
        while (MOST[world.level] && isAsked()) {
            const times = (await world.measure(1000)).sort((a, b) => a - b),
                middle = times[times.length >> 1] || 999
            // who chose a level meanwhile has it
            if (three.level() || middle <= MOST[world.level]) break
            // a window that others cover is asked for a frame a second, though it is not hidden: that says nothing of the device, and it is
            // judged when the person comes to it
            if (middle > SELDOM && world.cost() < middle / 4) {
                world.setLevel("high")
                this.judging = false
                return
            }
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
    /** The page is at a path: the person is at that app's house. On the town's own page they stay where they are, in the street or in `room`,
     *  the house whose room the address names. A page that opens over a room leaves them there, whichever app it is of, and so does one where they
     *  choose what they work in (`scope`, the line they came from); to the others they are at the house of that app. Whoever is seen in the streets
     *  only stays in the street where they stood, or the door they come out at would say what they had open. */
    at(path, isTown, room = "") {
        const {state, world, walker, inside} = this,
            isFirst = !this.isPlaced,
            // a page of the village is no app that they are in
            isApp = !isTown && !VILLAGE.test(path) && !CALL.test(path),
            wasOpen = state.screenOpen,
            house = !isApp || inside || this.entering || this.scope ? null : this.houseOfPath(path)
        this.isPlaced = true
        this.mods.routed(path, isTown)
        this.keys.release()
        state.screenOpen = !isTown
        world.held = !isTown
        if (isTown && wasOpen) {
            this.left = inside ? this.opened || state.station || "" : state.house || ""
            this.opened = null
        }
        if (!isTown) state.pointed = null
        this.inApp = house ? house.id : null
        // nobody is walked with behind a page
        if (!isTown) {
            this.others.leave(true, true)
            this.voices.cover()
        }
        // before they are at that house
        this.presence.work(isApp)
        if (house && this.presence.choice !== "town") {
            if (isFirst) {
                const {at, heading, out} = this.placeOf(house.id)
                walker.stand(at, heading)
                world.look({yaw: facing(out, world.goal.yaw)}, true)
            } else this.goTo(house.id, {far: BEHIND, instant: world.pace > SLOW})
        }
        const other = isApp && inside && !this.scope ? this.houseOfPath(path) : null
        this.working = other && other.id !== inside.house ? {...this.placeOf(other.id), gait: 0} : null
        // where they are is said when it is known what they have open
        this.voices.look()
        this.mingle()
        // a right, a name or a setting may be another by the time the page over the town is closed
        const reading = inside ? inside.data : this.data
        if (!isTown) reading.pause()
        else if (room !== (this.entering || (inside ? inside.house : ""))) {
            if (room) this.enter(room)
            else this.leaveRoom()
        } else if (wasOpen) {
            reading.load()
            if (inside) this.data.renew()
        }
        if (!isTown || wasOpen) this.readStreet()
        if (!isTown) this.tracker.pause()
        else if (!this.isVisit && (isFirst || wasOpen)) this.tracker.load(wasOpen)
        if (isTown && wasOpen && this.stage) this.readPaths()
        this.where(true)
        this.keep()
        world.wake()
        this.tell("state")
        if (isTown) this.judge()
        if (isTown && this.three.walk) this.startWalk(this.three.walk)
    }
    /** The guided walk that the address asks for, from where it was left. */
    startWalk(id) {
        const {tour, three} = this
        three.begun()
        if (this.isVisit) return
        if (!tour.walk || tour.walk.id !== id) tour.start(id, tour.left && tour.left.id === id ? tour.left.index : 0)
    }
    /** The place, for this tab: a page that is loaded again has the person where they were, in a room as in the street. */
    keep() {
        const {goal, heading} = this.walker,
            {distance, yaw} = this.world.goal
        if (this.inside) this.three.store.write({inside: {house: this.inside.house, at: goal, heading}})
        else this.three.store.write({at: goal, heading, distance, yaw, inside: null})
    }
    insideKept(house) {
        const {inside} = this.three.store.read(),
            isPoint = inside && inside.house === house && Array.isArray(inside.at) && inside.at.every(Number.isFinite)
        return isPoint ? {at: inside.at, heading: Number.isFinite(inside.heading) ? inside.heading : undefined} : {}
    }
    watch() {
        this.keys = walkingKeys({
            isOn: () => !this.state.screenOpen && !this.closed,
            steer: (way, how) => this.steer(way, how)
        })
        const dress = () => {
            const dark = document.body.classList.contains("body--dark")
            if (dark !== this.world.dark) {
                this.world.setDark(dark)
                this.way.look()
            }
            this.quiet()
        }
        const theme = new MutationObserver(dress),
            motion = matchMedia("(prefers-reduced-motion: reduce)"),
            keep = () => this.keep(),
            // a town that opened in a tab behind, or in a window that others cover, is measured when it is seen
            seen = () => {
                this.judge()
                this.voices.seen()
            }
        theme.observe(document.body, {attributes: true, attributeFilter: ["class"]})
        motion.addEventListener("change", dress)
        window.addEventListener("pagehide", keep)
        document.addEventListener("visibilitychange", seen)
        window.addEventListener("focus", seen)
        this.offs = [
            () => theme.disconnect(),
            () => motion.removeEventListener("change", dress),
            () => window.removeEventListener("pagehide", keep),
            () => document.removeEventListener("visibilitychange", seen),
            () => window.removeEventListener("focus", seen),
            followSession(this.presence, this.shell)
        ]
    }
    /** The browser takes the drawing away now and then and gives it back; when it does not, or does it twice in a short time, there is the map. */
    lost(isLost) {
        clearTimeout(this.waiting)
        if (!isLost) return
        const giveUp = () =>
            this.three.fail(new Error("The drawing was lost"), t("The town could not be drawn any more, so here is the map."))
        this.losses = this.losses || new Losses()
        if (this.losses.isAgain()) giveUp()
        else this.waiting = setTimeout(giveUp, 5000)
    }
    /** So many made-up people, for ?measure=1. */
    async people(count, how) {
        await this.others.demo(count, how)
        if (!this.closed && this.isPlaced) this.mingle()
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
        this.standing.stop()
        this.meetings.close()
        this.tracker.stop()
        this.acts.stop()
        this.mods.close()
        this.looks.close()
        this.sounds.dispose()
        this.voices.close()
        this.presence.close()
        this.way.dispose()
        this.others.stop()
        if (this.inside) this.inside.close()
        this.listeners.clear()
        this.world.dispose()
    }
}

/** The things a person can do something with, by their kind in the layout. */
const THINGS = {
    "map-table": {kind: "map", label: "Open the map", run: village => village.openMap()},
    swallow: {kind: "look", label: "Look at the brass swallow", run: (village, {id}) => village.look(id)},
    ceiba: {kind: "look", label: "Look at Hai Ikthiss", run: (village, {id}) => village.look(id)},
    // one they may join is looked in at from wherever they are; before another they stand first, and knock there
    [MEETING_DOOR]: {isDoor: true, run: ({meetings}, door) => door.isTheirs && meetings.look(door)},
    // their prompt is the title of the card
    ...Object.fromEntries(SAYS.map(kind => [kind, {kind: "look", run: (village, {id}) => village.look(id)}]))
}
