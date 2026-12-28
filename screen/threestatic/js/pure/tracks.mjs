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
// Where the others in a place are between two reports of them. They come some five times a second, or not at all while nobody moves, so each is
// drawn a little behind, on the line between the two reports that moment falls between. Metres and radians; no page here.
// The page of one who walks says where they are on its own beat, and the server tells of it on another: now and then a turn has nothing new
// and the next has twice the way. So a person is drawn so far behind that one missing report is not noticed, and in the middle of where they
// were half a turn before and after.

/** How far behind a person is drawn, in milliseconds, and a veiled one, who is told of once a second. */
export const BEHIND = {full: 500, veiled: 1100}
/** Between two reports of one who moves. */
const TURN = {full: 200, veiled: 1000}
/** Who is farther from where they were than anybody goes meanwhile, in metres a second and in all, is set down there. */
const FASTEST = 12,
    LEAP = 3
const ROUND = 2 * Math.PI

/** From one direction to another the shorter way round. */
function turned(from, to, part) {
    const by = ((((to - from) % ROUND) + ROUND + Math.PI) % ROUND) - Math.PI
    return from + by * part
}

export class Tracks {
    constructor() {
        this.byId = new Map()
    }
    /** A report: everybody there is of a kind ("full" or "veiled"), each {id, x, z, turn, gait}. Who is not in it is gone. */
    take(kind, list, now) {
        const seen = new Set(list.map(({id}) => id))
        for (const [id, track] of this.byId) if (track.kind === kind && !seen.has(id)) this.byId.delete(id)
        for (const {id, ...spot} of list) {
            const track = this.byId.get(id),
                next = {...spot, now}
            if (!track || track.kind !== kind) {
                this.byId.set(id, {kind, spots: [next]})
                continue
            }
            const {spots} = track,
                last = spots.at(-1),
                away = Math.hypot(next.x - last.x, next.z - last.z)
            if (!away && next.turn === last.turn && next.gait === last.gait) continue
            // they stood until just now: nothing was told meanwhile. Of one who walked so much was lost that they are drawn standing by
            // now, and they go on from there
            const isGoing = kind === "full" && (last.gait === 1 || last.gait === 2),
                since = now - (isGoing ? BEHIND[kind] : TURN[kind])
            if (last.now < since - (isGoing ? 0 : TURN[kind] / 2)) spots.push({...last, now: since})
            next.isCut = away > LEAP && away > (FASTEST * (now - last.now)) / 1000
            spots.push(next)
            while (spots.length > 2 && spots[1].now < now - BEHIND[kind] * 2) spots.shift()
        }
    }
    /** Where one is drawn at the time `now`, {x, z, turn, gait}, or null for one who is not there. */
    at(id, now) {
        const track = this.byId.get(id)
        if (!track) return null
        const then = now - BEHIND[track.kind],
            spot = this.spotAt(track, then)
        if (track.kind !== "full") return spot
        const [from, to] = [-TURN.full / 2, TURN.full / 2].map(by => this.spotAt(track, then + by))
        // not between where they were and where they are set down
        if (Math.hypot(to.x - from.x, to.z - from.z) > LEAP) return spot
        return {...spot, x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, turn: turned(from.turn, to.turn, 0.5)}
    }
    spotAt({kind, spots}, then) {
        const index = spots.findIndex(spot => spot.now > then)
        if (index < 1) {
            const {x, z, turn, gait} = index ? spots.at(-1) : spots[0],
                // nobody walks on the spot, when no report of them comes
                isLate = then - spots.at(-1).now > TURN[kind] * 2
            return {x, z, turn, gait: isLate && (gait === 1 || gait === 2) ? 0 : gait}
        }
        const [from, to] = [spots[index - 1], spots[index]]
        if (to.isCut) return {x: from.x, z: from.z, turn: from.turn, gait: 0}
        const part = (then - from.now) / (to.now - from.now),
            isGoing = from.x !== to.x || from.z !== to.z
        return {
            x: from.x + (to.x - from.x) * part,
            z: from.z + (to.z - from.z) * part,
            turn: turned(from.turn, to.turn, part),
            // on the last step before they stand they still walk
            gait: isGoing ? to.gait || from.gait || 1 : to.gait
        }
    }
    /** Whether anybody is drawn elsewhere a moment later than at `now`. */
    isMoving(now) {
        return [...this.byId.values()].some(
            ({kind, spots}) => spots.length > 1 && spots.at(-1).now > now - BEHIND[kind] - TURN[kind]
        )
    }
    drop(id) {
        this.byId.delete(id)
    }
    clear() {
        this.byId.clear()
    }
}
