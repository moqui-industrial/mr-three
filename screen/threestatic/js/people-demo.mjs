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
// People who are nobody, for ?measure=1&people=50: they walk the streets or a room, wave, point and are busy, behind the same interface as the
// presence (presence.mjs), so that what is drawn and offered can be looked at and measured without anybody there. Their ids and names are plain
// numbers. In a room those in a zone that is shut to the person are behind the glass.
import {lengthOf} from "./pure/layout.mjs"
import {along, nearestFree} from "./pure/walk.mjs"
import {randomOf} from "./pure/mesh.mjs"
import {WALK} from "./walker.mjs"

const STATUS = ["available", "available", "away", "available", "busy", "available", "call"]
/** Milliseconds between two words of where they are, as from the server. */
const TICK = 200
/** Every so many of these one of them does something. */
const DOES = 9,
    ACTS = ["wave", "nod", "point", "shrug", "wave"]

export class DemoPresence {
    /** isGathered: they are all about the person, for the dearest picture there can be. */
    constructor(village, count, {isGathered = false} = {}) {
        Object.assign(this, {
            village,
            count,
            isGathered,
            listeners: new Set(),
            state: "joined",
            place: "three/demo",
            me: "me",
            ticks: 0
        })
        this.settle()
        this.timer = setInterval(() => this.tick(), TICK)
    }
    /** Each has a round of their own in the space the person is in. */
    settle() {
        const {village, count} = this,
            {inside, town} = village,
            random = randomOf("people " + count),
            // in a room from one station to another, by the ways there are; in the town up and down its streets
            zones = inside ? inside.room.zones : [],
            standsIn = ({id}) => inside.room.stations.filter(({zone}) => zone === id).map(({stand}) => stand)
        const roundOf = at => {
            if (this.isGathered) {
                const [x, z] = village.walker.at,
                    [angle, far] = [at * 2.4, 2.5 + 1.9 * Math.sqrt(at)],
                    from = nearestFree(village.space.grid, [x + Math.sin(angle) * far, z + Math.cos(angle) * far], 20) || [x, z]
                return [from, [from[0] + Math.sin(at) * 3, from[1] + Math.cos(at) * 3]]
            }
            if (inside) {
                const zone = zones[at % zones.length],
                    [x, z, wide, deep] = zone.area,
                    anywhere = () => [x + random.between(0.6, wide - 0.6), z + random.between(0.6, deep - 0.6)],
                    isShut = inside.isShut(zone),
                    stands = isShut ? [] : standsIn(zone),
                    [from, to] = stands.length > 1 ? [stands[at % stands.length], stands[(at * 3 + 1) % stands.length]] : [anywhere(), anywhere()], // prettier-ignore
                    way = isShut ? null : this.ways.find(from, to)
                return way && way.line.length > 1 ? way.line : [from, isShut ? to : [from[0] + 0.01, from[1]]]
            }
            const {line} = town.streets[at % town.streets.length],
                side = at % 2 ? 0.9 : -0.9
            return line.map(([x, z]) => [x + side, z + side * 0.6])
        }
        this.ways = village.walker.ways
        this.all = Array.from({length: count}, (_, at) => {
            const there = roundOf(at),
                line = there.concat(there.slice(0, -1).reverse()),
                // a third of them stand somewhere along it, and in a room some of them sit
                isStanding = at % 3 === 2,
                length = lengthOf(line)
            return {
                id: "p" + at,
                line,
                length,
                gone: length * random.between(0, 1),
                speed: isStanding ? 0 : WALK * (0.6 + (at % 5) * 0.09) * (at % 11 === 10 ? 2.3 : 1),
                gait: isStanding && inside && at % 2 ? 3 : 0,
                heading: random.between(0, 6.28)
            }
        })
        this.since = performance.now()
    }
    on(listener) {
        this.listeners.add(listener)
        const people = this.all.filter(one => !this.isBehind(one)).map(({id}, at) => ({id, name: "Person " + (Number(id.slice(1)) + 1), figure: {}, status: STATUS[at % STATUS.length], userId: at % 2 ? "NOBODY" : undefined})) // prettier-ignore
        listener({type: "joined", place: this.place, me: this.me, shown: true, full: [], veiled: [], people})
        listener(this.snap())
        return () => {
            this.listeners.delete(listener)
            if (!this.listeners.size) this.stop()
        }
    }
    tell(frame) {
        this.listeners.forEach(listener => listener({place: this.place, ...frame}))
    }
    snap() {
        const behind = this.all.filter(one => this.isBehind(one)),
            seen = this.all.filter(one => !this.isBehind(one))
        return {type: "snap", place: this.place, at: seen.map(({id}) => [id]), veiled: behind.map(({id}) => [id]), more: 0}
    }
    isBehind(one) {
        const {inside} = this.village
        if (!inside) return false
        const zone = inside.zoneAt(inside.room, along(one.line, one.gone).at)
        return !!zone && inside.isShut(zone)
    }
    tick() {
        const {village} = this
        if (village.closed) {
            this.stop()
            return
        }
        if (village.world.held || document.hidden) return
        this.ticks++
        this.tell(this.snap())
        if (this.ticks % DOES || !this.all.length) return
        const turn = this.ticks / DOES,
            one = this.all[(turn * 7) % this.all.length],
            what = ACTS[turn % ACTS.length],
            {x, z} = this.at(one.id, performance.now()),
            [mx, mz] = village.walker.at
        if (!this.isBehind(one)) this.tell({type: "say", from: one.id, what, to: what === "wave" ? this.me : null, at: what === "point" ? [(x + mx) / 2, (z + mz) / 2] : null}) // prettier-ignore
    }
    at(id, now) {
        const one = this.all.find(who => who.id === id)
        if (!one) return null
        const seconds = Math.min(now, performance.now()) / 1000 - this.since / 1000,
            {at, heading} = along(one.line, (one.gone + one.speed * seconds) % one.length)
        return {x: at[0], z: at[1], turn: one.speed ? heading : one.heading, gait: one.speed ? 1 : one.gait}
    }
    say() {}
    changedSpace() {
        this.settle()
        for (const listener of [...this.listeners]) {
            this.listeners.delete(listener)
            this.on(listener)
        }
    }
    stop() {
        clearInterval(this.timer)
        this.listeners.clear()
    }
}
