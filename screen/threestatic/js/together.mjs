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
// The others in the place the person is in, for the village (village.mjs, `others`): it hears the presence (presence.mjs), has them
// drawn (people-stage.mjs), says what the person does to them, and walks with one of them. The page reads it as it is told "people", and
// has their names, the menu at each and the list of them (people-page.mjs). What is known of a person is what the server says of them.
import {figureMaker} from "./figures.mjs"
import {Hearsay, People, nameOf, offersFor, saidOf} from "./pure/people.mjs"
import {LIMITS, PeopleStage} from "./people-stage.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** Milliseconds between two looks at where the one is that is walked with, and how near is near enough, in metres. */
const LOOK = 500,
    BESIDE = 1.7
/** So near a door or a station somebody is at it, in metres. */
const AT = 2.6
/** What is pointed at has the name of a place that is so near, in metres. */
const MEANT = 6
/** Milliseconds in which the others may still be on their way after the last word of where they are. */
const DRIFT = 1000
/** So near what somebody does is told of, in metres. */
const EARSHOT = 14
/** How far before the person a thing is that they point at by the keyboard, in metres. */
const AHEAD = 5
/** How far from the end of a counter its flag stands, in metres. */
const ATEND = 0.22
/** Where the one they walked with went in is offered for so many milliseconds, and while the person is so near that door, in metres. */
const OFFERED = 15000,
    NEARBY = 9
/** So many milliseconds somebody is waited for who is told of no more, before they are said to be gone: a connection that was lost is back by then. */
const PATIENCE = 5000
/** So long after a bell or a knock the server lets the person do it again, in milliseconds, and a second more (saysAt of Presence.js). */
const PAUSE = {bell: 11000, knock: 6000}

export class Together {
    constructor(village) {
        this.village = village
        this.people = new People(what => (village.theme?.find("emote", what)?.seconds || 0) * 1000)
        this.presence = null
        this.stage = null
        // the one whose card is open, the one under the pointer, the one walked with, and whether the next place that is chosen is pointed at
        Object.assign(this, {chosen: "", over: "", followed: "", isPointing: false})
        // what the page says next, {text, how: "first" before what is said of the place or "aside" where nothing else is said, isTheirs: another
        // did it}, and what of it is also written, {text, isMine: it is meant for the person, icon, holds(): whether it is still so}
        this.said = null
        this.note = null
        // what is to be said as the town's page is there again
        this.unsaid = ""
        // the one whose card is open or who is walked with, while they are waited for: {person, timer} by their id
        this.missed = new Map()
        this.patience = PATIENCE
        this.done = {}
        this.hearsay = new Hearsay()
        // what is offered of the one that is walked with: {title, run}, and `until` and `at` of what is over by itself
        this.offer = null
        this.heardAt = 0
        this.actor = {isOther: true, update: (seconds, {lively}) => this.update(lively)}
        village.world.actors.add(this.actor)
        village.world.persons = ray => (this.stage ? this.stage.pick(ray) : null)
    }
    /** The bodies come after the town. Resolves with what makes figures. Again as another look has others: who is there stays where they are. */
    async dress() {
        const {world, theme} = this.village,
            make = await figureMaker(world, theme)
        if (this.village.closed) return make
        if (this.stage) this.stage.dispose()
        if (this.make) this.make.dispose()
        this.make = make
        this.stage = PeopleStage.make(world, make, theme)
        this.worn = ""
        world.wake()
        return make
    }
    /** From now on the others are those this presence tells of; null for nobody. One that knew somebody before says so again as `joined`. */
    meet(presence) {
        if (this.off) this.off()
        this.leave()
        this.forgetMissed()
        this.people.clear()
        this.presence = presence
        Object.assign(this, {chosen: "", offer: null})
        if (this.stage) this.stage.isStale = true
        this.off = presence ? presence.on(frame => this.hear(frame)) : null
        this.village.world.wake()
        this.village.tell("people")
    }
    hear(frame) {
        const {village, people, stage} = this,
            now = performance.now(),
            before = [this.chosen, this.followed].map(id => this.personOf(id)).filter(Boolean),
            what = people.hear(frame, now)
        if (frame.type === "snap" || what) {
            this.heardAt = now
            if (stage) stage.isStale = true
            this.wake()
        }
        if (!what) return
        // with somebody to hear it there is a knock and a bell
        if (what === "place") {
            this.wearOwn()
            village.where(true)
        }
        if (what === "said") this.tellOf(frame)
        for (const id of [...this.missed.keys()]) if (people.roster.has(id)) this.forgetMissed(id)
        // the person's own connection was lost, and not they or the one they look at went
        const isLost = frame.type === "left" && frame.why === "lost"
        for (const person of before) if (!people.roster.has(person.id) && !this.missed.has(person.id)) this.miss(person, isLost)
        village.tell("people")
    }
    /** Somebody the person has to do with is not there. Whoever walked in at a door is behind it; for another it is waited, as long as the person is in
     *  the place themselves or on their way back. */
    miss(person, isLost) {
        const {id} = person,
            isIn = id === this.followed && !isLost && this.houseGoneInto()
        if (isIn || !this.patience || !(this.people.place || isLost)) {
            this.gone(person)
            return
        }
        const timer = setTimeout(() => {
            this.missed.delete(id)
            this.gone(person)
            this.village.tell("people")
        }, this.patience)
        this.missed.set(id, {person, timer})
    }
    gone(person) {
        const {id} = person,
            {chosen, followed, people} = this
        if (id === chosen) {
            this.choose("")
            // who is walked with is told of below, and whoever left the place themselves knows
            if (id !== followed && people.place) this.tellGone(nameOf(person, t))
        }
        if (id === followed) this.lost()
    }
    /** Nobody is waited for any more, or not this one. */
    forgetMissed(id) {
        for (const [one, {timer}] of [...this.missed])
            if (!id || one === id) {
                clearTimeout(timer)
                this.missed.delete(one)
            }
    }
    /** One of those there, or one that is waited for; undefined for anybody else. */
    personOf(id) {
        return this.people.roster.get(id) || (this.missed.get(id) || {}).person
    }
    /** The next picture: at once, and in a world that is still once in a while. */
    wake() {
        const {world} = this.village
        if (!world.still) {
            world.wake()
            return
        }
        // one is on its way already: another word would only put it off
        this.soon =
            this.soon ||
            setTimeout(() => {
                this.soon = 0
                world.wake()
            }, 200)
    }
    /** The person looks as the others see them: as they chose, else as chance has it. */
    wearOwn() {
        const {village, make, people} = this
        if (!make || village.closed) return
        const {walker, world} = village,
            look = make.lookOf(village.choices.figure, people.isShown ? people.me : ""),
            key = JSON.stringify(look)
        if (walker.figure && key === this.worn) return
        this.worn = key
        if (walker.figure) world.scene.remove(walker.figure.group)
        if (walker.figure) walker.figure.dispose()
        walker.figure = make(look)
        walker.show(0)
        world.scene.add(walker.figure.group)
        world.wake()
    }
    /** One picture on: true while somebody but the person moves. */
    update(lively) {
        const {village, stage, presence, people} = this,
            {world, walker} = village
        if (!stage || world.held) return false
        const now = performance.now(),
            isActing = people.pass(now),
            moving = stage.update(presence, now, world.level, {
                ...{people, lively, chosen: this.chosen},
                limits: village.inside ? LIMITS.room : LIMITS.street,
                person: {at: walker.at, heading: walker.heading, isStanding: !walker.moving},
                isFree: (spot, from) => this.isFree(spot, from),
                spotOf: sign => this.spotOf(sign)
            })
        if (this.followed) this.keepUp(now)
        this.endOffer(now)
        const own = !!walker.figure && !!walker.figure.doing
        if (world.still && isActing) this.wake()
        return (
            moving ||
            (!world.still &&
                (own || isActing || now - this.heardAt < DRIFT) &&
                (own || people.seen.size > 0 || people.veiled.size > 0))
        )
    }

    /** Whether one who is told to be at `from` can be drawn at another spot: on free ground of the same zone, with nothing between. */
    isFree(spot, from) {
        const {inside, space} = this.village,
            {grid} = space,
            middle = [(spot[0] + from[0]) / 2, (spot[1] + from[1]) / 2]
        if (![spot, middle].every(at => grid.isFree(...grid.cellOf(at)))) return false
        return !inside || inside.zoneAt(inside.room, spot) === inside.zoneAt(inside.room, from)
    }
    /** Where what somebody did is seen, {x, y, z}: the flag of a counter's bell on the counter's own top, at the end of it; else undefined. */
    spotOf({what, at}) {
        const {inside, space} = this.village,
            station = what === "bell" && inside && inside.room.stations.find(one => Math.hypot(one.at[0] - at[0], one.at[one.at.length - 1] - at[1]) < 0.5), // prettier-ignore
            {box} = (station && space.stage.stations.find(({id}) => id === station.id)) || {}
        if (!box) return undefined
        const {min, max} = box,
            isWide = max.x - min.x >= max.z - min.z
        return {
            x: isWide ? max.x - ATEND : (min.x + max.x) / 2,
            y: Math.min(station.high, max.y),
            z: isWide ? (min.z + max.z) / 2 : max.z - ATEND
        }
    }

    // ---- what the person does ----

    /** Something for all to see, or to one of them. Their own figure does it at once. */
    do(what, {to, at} = {}) {
        const {presence, village, people} = this,
            {walker, world} = village
        if (!presence || !people.place) return false
        presence.say(what, {to, at})
        if (walker.figure) walker.figure.does(what)
        const act = {type: "say", place: people.place, from: people.me, what, to, at}
        people.hear(act, performance.now())
        world.stir()
        world.wake()
        return true
    }
    /** A word of a mod to those there: their own figure does what the mod has for it. False where it was not sent. */
    mean(what, {to, at, text}) {
        const {presence, village, people} = this
        if (!presence || !people.place || !presence.say(what, {to, at, text})) return false
        village.walker.figure?.does(what)
        people.hear({type: "say", place: people.place, from: people.me, what, to, at}, performance.now())
        village.world.stir()
        village.world.wake()
        return true
    }
    gesture(what) {
        if (this.do(what)) this.tell(what === "wave" ? t("You wave") : what === "nod" ? t("You nod") : t("You shrug"))
    }
    wave(id) {
        this.turnTo(id)
        if (this.do("wave", {to: id})) this.tell(t("You wave to {name}", {name: this.nameOf(id)}))
    }
    turnTo(id) {
        const place = this.stage && this.stage.placeOf(id),
            {walker} = this.village
        if (place && !walker.moving) walker.facing = Math.atan2(place.x - walker.at[0], place.z - walker.at[1])
    }
    /** The next place that is chosen is pointed at, and not gone to. */
    startPointing(isOn = true) {
        if (this.isPointing === isOn || (isOn && !this.people.place)) return
        this.isPointing = isOn
        if (isOn) this.tell(t("Choose what you point at. Enter points ahead of you."))
        this.village.tell("people")
    }
    /** Point at a place of the ground, or without one at what is before the person. */
    pointAt(at = this.ahead()) {
        const {walker} = this.village,
            spot = at.map(value => Math.round(value * 100) / 100)
        this.startPointing(false)
        if (!walker.moving) walker.facing = Math.atan2(spot[0] - walker.at[0], spot[1] - walker.at[1])
        if (!this.do("point", {at: spot})) return
        const place = this.placeNear(spot)
        this.tell(place ? t("You point at {place}", {place}) : t("You point ahead"))
    }
    /** Whether what was clicked is for this: a person is chosen, and while the person points everything is pointed at. */
    takes({kind, id, box}) {
        const isPerson = kind === "person",
            {isPointing} = this
        if (isPointing) {
            const at = isPerson ? this.stage.placeOf(id) : box && {x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2}
            this.pointAt(at ? [at.x, at.z] : undefined)
        } else if (isPerson) this.choose(id)
        return isPerson || isPointing
    }
    ahead() {
        const {at, heading} = this.village.walker
        return [at[0] + Math.sin(heading) * AHEAD, at[1] + Math.cos(heading) * AHEAD]
    }
    /** A knock at a door that is shut to them, and the bell of the counter they stand at. */
    knock(at) {
        if (this.isSoon("knock")) this.tell(t("You just knocked"))
        else if (this.do("knock", {at})) {
            this.village.sounds.play("crate")
            this.tell(t("You knock"))
        }
    }
    ring(at) {
        if (this.isSoon("bell")) this.tell(t("You just rang the bell"))
        else if (this.do("bell", {at})) {
            this.village.sounds.play("bell")
            this.tell(t("You ring the bell"))
        }
    }
    /** Whether the server would not take it yet, so nobody would hear it. */
    isSoon(what) {
        const now = performance.now(),
            isSoon = now - (this.done[what] ?? -Infinity) < PAUSE[what]
        if (!isSoon && this.people.place) this.done[what] = now
        return isSoon
    }

    // ---- one of them ----

    /** Where somebody is by now, {x, z}: as they are drawn, or as the presence has them. */
    placeOf(id) {
        return (this.stage && this.stage.placeOf(id)) || (this.presence && this.presence.at(id, performance.now()))
    }
    /** Where those who are seen as people are, for the small map: nobody behind the glass is on it. */
    get spots() {
        return this.people.all
            .map(({id}) => this.placeOf(id))
            .filter(Boolean)
            .map(({x, z}) => [x, z])
    }
    nameOf(id) {
        return nameOf(this.personOf(id), t)
    }
    choose(id) {
        const next = id && this.people.roster.has(id) ? id : ""
        if (next === this.chosen) return
        this.chosen = next
        this.village.world.wake()
        if (this.stage) this.stage.isStale = true
        if (next) this.village.look(null)
        this.village.tell("people")
    }
    /** What can be done with one of them, by what the server allows and what the person's own shell has. */
    offersOf(id) {
        const {call} = window.moqui
        // of one who is waited for only the walk with them can be ended
        if (this.missed.has(id))
            return offersFor(this.personOf(id), {isFollowed: this.followed === id}).filter(({what}) => what === "unfollow")
        return offersFor(this.people.roster.get(id), {
            hasChat: !!this.chatPath,
            hasCall: !!(call && call.startCall),
            isFollowed: this.followed === id,
            isVisit: this.village.isVisit,
            isBehind: this.isBehind
        })
    }
    /** Whether the person is behind the glass of a room, or in a bay there: no visitor is told of what they do. */
    get isBehind() {
        const {inside, state} = this.village,
            {access} = (inside && inside.room.zoneOf(state.zone)) || {}
        return access === "back" || access === "bay"
    }
    /** The chat, for who has the app it is in. */
    get chatPath() {
        return this.village.view.houses.some(({path}) => path === "Comms") ? "Comms/Chat" : ""
    }
    take(what, id) {
        const person = this.personOf(id)
        if (!person || !this.offersOf(id).some(offer => offer.what === what)) return
        if (what === "wave") this.wave(id)
        else if (what === "follow") this.follow(id)
        else if (what === "unfollow") this.leave(true)
        else if (what === "chat") this.village.openPage(this.chatPath, {dm: person.userId})
        else window.moqui.call.startCall({calleeUserIdList: [person.userId], video: false})
    }

    // ---- walking with one of them ----

    follow(id) {
        this.leave()
        this.followed = id
        this.looked = 0
        this.do("follow", {to: id})
        this.tell(t("You walk with {name}. Walk yourself to stop.", {name: this.nameOf(id)}))
        this.village.world.wake()
        this.village.tell("people")
    }
    /** No longer with them. isSaid: the person wanted it so, or is told of it; isLater: as the town's page is there again. */
    leave(isSaid = false, isLater = false) {
        const id = this.followed
        if (!id) return
        Object.assign(this, {followed: "", offer: null, order: undefined})
        if (id !== this.chosen) this.forgetMissed(id)
        if (this.people.roster.has(id)) this.do("unfollow", {to: id})
        if (isLater) this.unsaid = t("You walk alone again")
        else if (isSaid) this.tell(t("You walk alone again"))
        this.village.tell("people")
    }
    /** The town's page is there again. */
    tellUnsaid() {
        const {unsaid} = this
        this.unsaid = ""
        this.tell(unsaid)
    }
    tellGone(name) {
        this.tell(t("{name} is not here any more", {name: name || t("Someone")}), {isTheirs: true, isMine: true})
    }
    /** The house whose room the one they walked with went into, as they were at its door last, or null. */
    houseGoneInto() {
        const {village, last} = this,
            house = !village.inside && last && this.houseAt(last)
        return (house && house.room && house) || null
    }
    /** The one they walked with is no longer there: what is behind the door they went to is offered for a while, and not gone into. */
    lost() {
        const {village, last} = this,
            house = this.houseGoneInto()
        Object.assign(this, {followed: "", order: undefined, offer: null})
        this.tellGone(last && last.name)
        if (!house) return
        this.offer = {
            ...{title: t("Go in: {place}", {place: house.title}), run: () => village.goIn(house.id)},
            ...{until: performance.now() + OFFERED, at: [last.x, last.z]}
        }
        // where nothing moves there is no picture that would end it
        clearTimeout(this.ending)
        this.ending = setTimeout(() => this.endOffer(), OFFERED + 50)
    }
    /** An offer of that kind is over with its time, and as the person goes elsewhere. */
    endOffer(now = performance.now()) {
        const {offer} = this,
            {at} = this.village.walker
        if (!offer || !offer.until || (now < offer.until && Math.hypot(offer.at[0] - at[0], offer.at[1] - at[1]) < NEARBY)) return
        this.offer = null
        this.village.tell("people")
    }
    keepUp(now) {
        if (now - this.looked < LOOK) return
        this.looked = now
        const {village, stage, followed: id} = this,
            {walker} = village,
            place = stage.placeOf(id)
        // the person walked, went or was set down elsewhere by themselves
        if (this.order !== undefined && this.order !== walker.order) {
            this.leave(true)
            return
        }
        if (!place) return
        this.last = {x: place.x, z: place.z, name: this.nameOf(id)}
        const away = Math.hypot(place.x - walker.at[0], place.z - walker.at[1])
        if (away > BESIDE + (walker.moving ? 0 : 0.8)) {
            const behind = [place.x - Math.sin(place.heading) * BESIDE * 0.8, place.z - Math.cos(place.heading) * BESIDE * 0.8]
            walker.go(behind, {heading: place.heading, far: Infinity})
            village.world.wake()
        }
        this.order = walker.order
        this.offerOf({...place, x: place.at[0], z: place.at[1]})
    }
    /** Where the one they walk with stands, the page of that place is offered: only what is open to the person themselves, and asked first. */
    offerOf(place) {
        const {village} = this,
            offer = place.pace > 0.1 ? null : village.inside ? this.stationOffer(place) : this.houseOffer(place)
        if ((offer && offer.key) === (this.offer && this.offer.key)) return
        this.offer = offer
        if (offer) this.tell(offer.title)
        village.tell("people")
    }
    houseAt({x, z}) {
        const {town, byId} = this.village,
            [near] = town.houses
                .filter(({step}) => step)
                .map(({id, step}) => ({id, far: Math.hypot(step[0] - x, step[1] - z)}))
                .sort((a, b) => a.far - b.far)
        return (near && near.far < AT && byId.get(near.id)) || null
    }
    houseOffer(place) {
        const {village} = this,
            house = this.houseAt(place)
        if (!house || house.door !== "open" || !house.path) return null
        const app = village.state.names === "trade" ? house.title : house.appTitle
        return {key: house.id, title: t("Open {app} too?", {app}), run: () => village.openApp(house.id)}
    }
    stationOffer({x, z}) {
        const {village} = this,
            {room, view} = village.inside,
            [near] = view.stations
                .map(({id}) => room.stationOf(id))
                .filter(Boolean)
                .map(({id, title, stand}) => ({id, title, far: Math.hypot(stand[0] - x, stand[1] - z)}))
                .sort((a, b) => a.far - b.far)
        if (!near || near.far > AT / 2) return null
        return {key: near.id, title: t("Look at {place} too?", {place: near.title}), run: () => village.look(near.id)}
    }
    takeOffer() {
        const {offer} = this
        if (!offer) return
        this.offer = null
        this.village.tell("people")
        offer.run()
    }

    // ---- what is said ----

    /** The page says it: what the person did at once, and of others as Hearsay has it. isTheirs: another did it, so it is written too, with the icon. isMine:
     *  it is for the person. holds(): whether it is still so; it is written no longer than that. */
    tell(text, {isTheirs = false, isMine = false, how = "first", icon = "", holds = null} = {}) {
        if (!text) return
        this.said = {text, how, isTheirs}
        if (isTheirs) this.note = {text, isMine, icon, holds}
        this.village.tell("said")
    }
    tellOf(act) {
        const {people, village} = this
        if (act.from === people.me) return
        // what somebody does at the other end of the town is theirs, unless it is for the person
        const place = act.from && this.placeOf(act.from),
            [x, z] = village.walker.at,
            isMine = Hearsay.isMine(act, people.me)
        if (place && !isMine && Math.hypot(place.x - x, place.z - z) > EARSHOT) return
        const {what} = act,
            text = saidOf(act, people, t, at => this.placeNear(at)),
            how = text && this.hearsay.of(act, text, people.me, performance.now())
        if (!how) return
        if (what === "bell" || what === "knock") village.sounds.play(what === "bell" ? "bell" : "crate")
        this.tell(text, {isTheirs: true, isMine, how})
    }
    /** The name of the place nearest to a spot, or "". */
    placeNear([x, z]) {
        const {inside, town, byId, state} = this.village,
            all = inside
                ? inside.room.stations.map(({title, at}) => ({title, at: [at[0], at[at.length - 1]]}))
                : town.houses.filter(({id}) => (byId.get(id) || {}).door !== "garden").map(({id, at}) => ({title: titleOf(byId.get(id), state.names), at})) // prettier-ignore
        const [near] = all.map(({title, at}) => ({title, far: Math.hypot(at[0] - x, at[1] - z)})).sort((a, b) => a.far - b.far)
        return near && near.far < (inside ? MEANT / 2 : MEANT) ? near.title : ""
    }
    /** So many made-up people, to look at and to measure by, in place of those who are there; 0 for these again. */
    async demo(count, how) {
        const {DemoPresence} = await import("./people-demo.mjs")
        if (this.village.closed) return
        const isMadeUp = this.presence !== this.village.presence
        if (isMadeUp && this.presence) this.presence.stop()
        if (count) this.meet(new DemoPresence(this.village, count, how))
        else if (isMadeUp) this.meet(this.village.presence)
    }
    /** The person went through a door: the others there are other people. */
    changedSpace() {
        this.forgetMissed()
        this.done = {}
        Object.assign(this, {chosen: "", over: "", isPointing: false, offer: null})
        if (this.presence && this.presence.changedSpace) this.presence.changedSpace()
    }
    stop() {
        clearTimeout(this.soon)
        clearTimeout(this.ending)
        this.forgetMissed()
        if (this.off) this.off()
        this.village.world.actors.delete(this.actor)
        if (this.stage) this.stage.dispose()
        if (this.make) this.make.dispose()
    }
}

const titleOf = (house, names) => (house ? (names === "app" && house.appTitle) || house.title : "")
