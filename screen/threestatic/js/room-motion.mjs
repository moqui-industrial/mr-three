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
// What moves by itself in a room. Each room has one small comedy of its own: in the barn a corner of the sling catches, and it bobs before it
// settles; at the cashier's desk Counterfoil hops to look over the edge and is held back by its ribbon; in the smithy Touchmark strikes a
// slip and jumps; at the help counter Grok the Rock turns up the palm of his hand; elsewhere it is a thing of motions.mjs. It plays when something changes or is picked, and now and then between for as long as somebody does something; the drawing
// rests meanwhile. In a still world all stand as they settle.

/** The seconds between two plays, from and to. */
const REST = [11, 19]
const ease = t => t * t * (3 - 2 * t)
/** Swings that die away: 1 at first. */
const settle = (t, turns, fall) => Math.cos(t * turns) * Math.exp(-t * fall)

/** Each is given the group that moves and the seconds since it began, and leaves it as it stands at the end. */
const ACTS = {
    sling: {
        long: 3.4,
        pose({rotation, position}, t) {
            if (t < 0.55) {
                // one corner is held while the others go up
                const part = ease(t / 0.55)
                rotation.set(0.05 * part, 0, 0.17 * part)
                position.y = 0.1 * part
                return
            }
            const since = t - 0.55
            rotation.set(
                0.05 * settle(since, 4.1, 1.5),
                0.05 * Math.sin(since * 3) * Math.exp(-since * 1.4),
                0.17 * settle(since, 5.2, 1.35)
            )
            // down past its place, up again, and there
            position.y = 0.1 * settle(since, 7.5, 2.1)
        }
    },
    sway: {
        long: 2.6,
        pose: ({rotation}, t) =>
            rotation.set(0.06 * Math.sin(t * 4.4) * Math.exp(-t * 1.3), 0, 0.2 * Math.sin(t * 5.6) * Math.exp(-t * 1.25))
    },
    // a crouch, a hop toward the edge, the ribbon goes tight, and back it sits
    counterfoil: {
        long: 2.5,
        pose({rotation, position, scale}, t) {
            scale.set(1, 1, 1)
            position.set(0, 0, 0)
            rotation.set(0, 0, 0)
            if (t < 0.35) {
                const part = ease(t / 0.35)
                scale.set(1 + 0.08 * part, 1 - 0.14 * part, 1 + 0.08 * part)
            } else if (t < 0.85) {
                const part = (t - 0.35) / 0.5
                position.set(-0.1 * part, 0.3 * Math.sin(part * Math.PI), 0.12 * part)
                rotation.set(0.28 * part, 0, 0.12 * part)
            } else if (t < 1.25) {
                // it hangs forward and looks down
                position.set(-0.1, 0, 0.12)
                rotation.set(0.28 + 0.05 * Math.sin((t - 0.85) * 24) * Math.exp(-(t - 0.85) * 5), 0, 0.12)
            } else if (t < 1.5) {
                const part = 1 - (t - 1.25) / 0.25
                position.set(-0.1 * part, 0.08 * Math.sin(part * Math.PI), 0.12 * part)
                rotation.set(0.28 * part - 0.2 * (1 - part), 0, 0.12 * part)
            } else {
                const since = t - 1.5
                rotation.set(-0.2 * settle(since, 11, 5), 0, 0.05 * Math.sin(since * 12) * Math.exp(-since * 4))
            }
        }
    },
    // up on its toes, down with a blow, and the jump the blow gives it
    touchmark: {
        long: 2.2,
        pose({rotation, position, scale}, t) {
            scale.set(1, 1, 1)
            rotation.set(0, 0, 0)
            position.set(0, 0, 0)
            if (t < 0.7) {
                const part = ease(t / 0.7)
                position.y = 0.42 * part
                rotation.set(-0.12 * part, 0.5 * part, 0)
            } else if (t < 0.8) {
                const part = 1 - (t - 0.7) / 0.1
                position.y = 0.42 * part * part
                rotation.set(-0.12 * part, 0.5 * part, 0)
            } else {
                const since = t - 0.8,
                    squash = 0.3 * settle(since, 16, 7)
                scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6)
                position.y = since < 0.45 ? 0.09 * Math.sin((since / 0.45) * Math.PI) : 0
                rotation.set(0, 0, 0.09 * Math.sin(since * 14) * Math.exp(-since * 4))
            }
        }
    },
    // the hand lifts from the counter, turns its palm up, waits, and lies down again
    grok: {
        long: 3.4,
        pose({rotation, position}, t) {
            const part = t < 0.9 ? ease(t / 0.9) : t < 2.4 ? 1 : 1 - ease((t - 2.4) / 1),
                nod = t > 0.9 && t < 2.4 ? 0.05 * Math.sin((t - 0.9) * 8.4) : 0
            position.y = 0.09 * part
            rotation.set(-0.3 * part + nod, 0, -Math.PI * part)
        }
    },
    // it turns to one side, tilts to see what is there, and looks at who came
    surveyglass: {
        long: 3.6,
        pose({rotation}, t) {
            const there = t < 0.8 ? ease(t / 0.8) : t < 2 ? 1 : t < 2.8 ? 1 - ease((t - 2) / 0.8) : 0,
                since = t - 0.8
            rotation.set(there * (0.1 + (since > 0 ? 0.12 * settle(since, 9, 3) : 0)), 0.7 * there, 0)
            if (t > 2.8) rotation.set(0.09 * Math.sin((t - 2.8) * 15) * Math.exp(-(t - 2.8) * 5), 0, 0)
        }
    },
    // a gust lifts all that hangs on a line, plays with it, and lets it down
    gust: {
        long: 6.5,
        pose({rotation}, t) {
            const lift = Math.sin(Math.min(1, t / 6.5) ** 0.8 * Math.PI) ** 1.4
            rotation.set(-0.85 * lift - 0.16 * lift * Math.sin(t * 7.3) - 0.08 * lift * Math.sin(t * 11.9), 0, 0.012 * lift * Math.sin(t * 5.1)) // prettier-ignore
        }
    },
    // the small movements of motions.mjs. Round about its axle, faster and slower again, and it stands as it stood
    spin: {
        long: 4.2,
        pose({rotation, scale}, t) {
            const part = t / 4.2,
                going = Math.sin(part * Math.PI)
            rotation.set(0, 10 * Math.PI * ease(part), 0)
            // what flies round rises and spreads
            scale.set(1 + 0.16 * going, 1 + 0.05 * going, 1 + 0.16 * going)
        }
    },
    // a wheel goes on by three of its twelve teeth, a step for each
    turn: {
        long: 2.4,
        pose({rotation}, t) {
            const step = Math.min(3, t / 0.8),
                whole = Math.floor(step)
            rotation.set(0, 0, ((whole + ease(Math.min(1, (step - whole) * 2.4))) * -Math.PI) / 6)
        }
    },
    swing: {
        long: 4,
        pose: ({rotation}, t) =>
            rotation.set(0, 0, 0.34 * Math.sin(t * 5.2) * Math.min(1, t * 2) * (1 - ease(Math.min(1, t / 4))))
    },
    rock: {
        long: 3.2,
        pose: ({rotation}, t) => rotation.set(0, 0, 0.22 * Math.sin(t * 4.4) * Math.exp(-t * 1.1))
    },
    bob: {
        long: 2.4,
        pose({position, rotation}, t) {
            const lift = Math.abs(Math.sin(t * 9)) * Math.exp(-t * 1.3)
            position.set(0, 0.09 * lift, 0)
            rotation.set(0, 0, 0.16 * Math.sin(t * 13) * Math.exp(-t * 1.5))
        }
    },
    // slowly up, down at once, and a while on the paper
    stamp: {
        long: 1.8,
        pose({position}, t) {
            position.y = t < 0.7 ? 0.05 * ease(t / 0.7) : t < 0.85 ? 0.05 - 0.27 * ((t - 0.7) / 0.15) ** 2 : t < 1.2 ? -0.22 : -0.22 * (1 - ease((t - 1.2) / 0.6)) // prettier-ignore
        }
    },
    // down to the grain and up again, twice, and a look about
    peck: {
        long: 2.6,
        pose({rotation}, t) {
            const dip = t < 1.4 ? Math.sin((t / 0.7) * Math.PI) ** 2 : 0,
                look = t < 1.4 ? 0 : Math.sin(((t - 1.4) / 1.2) * 2 * Math.PI)
            rotation.set(0.62 * dip, 0.4 * look, 0)
        }
    },
    // down on its spring and up again, less each time
    spring: {
        long: 3,
        pose: ({position, rotation}, t) => {
            position.set(0, -0.07 * Math.sin(t * 9) * Math.exp(-t * 1.2), 0)
            rotation.set(0, 0, 0.05 * Math.sin(t * 4.5) * Math.exp(-t * 1.1))
        }
    },
    // round on its string, half a turn too far, and back
    twirl: {
        long: 3.6,
        pose({rotation}, t) {
            const turn = t < 1.6 ? 1.25 * ease(t / 1.6) : 1 + 0.25 * settle(t - 1.6, 3.4, 1.4)
            rotation.set(0, 2 * Math.PI * turn, 0)
        }
    },
    // a bell that has just rung: once, and it dies away
    ring: {
        long: 1.8,
        pose: ({rotation}, t) => rotation.set(0, 0, 0.24 * Math.sin(t * 19) * Math.exp(-t * 2.6))
    },
    // what has just come: it drops into its place
    arrive: {
        long: 0.6,
        pose({position, scale}, t) {
            const part = Math.min(1, t / 0.22)
            position.y = 0.35 * (1 - part * part)
            const squash = t > 0.22 ? 0.16 * settle(t - 0.22, 18, 8) : 0
            scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5)
        }
    }
}

export class RoomMotion {
    /** wake(): asks the world for a frame. isAwake(): whether anything may move by itself now. */
    constructor(wake, isAwake) {
        Object.assign(this, {wake, isAwake})
        this.playing = new Map() // by group: {act, time}
        this.comedy = null
        this.timer = 0
        this.still = true
    }
    /** What plays now and then: a function that plays it. */
    set(comedy) {
        this.comedy = comedy
    }
    play(name, group) {
        // a character that a mod brings has no act here, and stands
        if (!group || !ACTS[name]) return
        this.playing.set(group, {act: ACTS[name], time: 0})
        this.wake()
    }
    /** Moves on by so many seconds; true while something still moves. */
    update(seconds, still) {
        if (still !== this.still) {
            this.still = still
            clearTimeout(this.timer)
            this.timer = 0
        }
        for (const [group, playing] of this.playing) {
            playing.time = still ? Infinity : playing.time + seconds
            if (playing.time < playing.act.long) {
                playing.act.pose(group, playing.time)
                continue
            }
            this.playing.delete(group)
            group.position.set(0, 0, 0)
            group.rotation.set(0, 0, 0)
            group.scale.set(1, 1, 1)
        }
        if (!still && !this.timer && !this.playing.size && this.comedy) this.rest()
        return this.playing.size > 0
    }
    rest() {
        const [from, to] = REST
        this.timer = setTimeout(
            () => {
                this.timer = 0
                // the next frame, which comes as the person does something, sets it again
                if (this.still || document.hidden || !this.isAwake()) return
                this.comedy()
            },
            (from + (to - from) * Math.random()) * 1000
        )
    }
    stop() {
        clearTimeout(this.timer)
        this.playing.clear()
        this.comedy = null
    }
}
