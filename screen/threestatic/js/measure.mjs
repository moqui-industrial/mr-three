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
// What the town costs where it is drawn, and people to make it cost more: for the panel of the town's page behind ?measure=1.
import {WALK} from "./walker.mjs"
import {along} from "./pure/walk.mjs"
import {lengthOf} from "./pure/layout.mjs"

const partOf = (sorted, part) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))]

/** The times of the last frames that followed each other, and what the last one drew. */
export function numbers({world, stage, strollers = []}) {
    const times = [...world.times].sort((a, b) => a - b),
        {render, memory} = world.renderer.info,
        {width, height} = world.canvas
    const frame = times.length && {
        median: +partOf(times, 0.5).toFixed(1),
        p95: +partOf(times, 0.95).toFixed(1),
        worst: +times[times.length - 1].toFixed(1),
        perSecond: Math.round(1000 / partOf(times, 0.5))
    }
    return {
        level: world.level,
        size: [width, height],
        people: strollers.length,
        frames: world.frames,
        frame: frame || null,
        calls: render.calls,
        triangles: render.triangles,
        geometries: memory.geometries,
        textures: memory.textures,
        loaded: stage.loaded
    }
}

/** So many people on rounds along the streets, at a walk of their own each. */
export function people(village, count) {
    const {world, town, make} = village,
        all = (village.strollers = village.strollers || [])
    while (all.length > count) {
        const {figure, actor} = all.pop()
        world.actors.delete(actor)
        world.scene.remove(figure.group)
    }
    while (make && all.length < count) {
        const at = all.length,
            {line: street} = town.streets[at % town.streets.length],
            side = at % 2 ? 0.9 : -0.9,
            there = street.map(([x, z]) => [x + side, z + side * 0.6]),
            line = there.concat(there.slice(0, -1).reverse()),
            length = lengthOf(line),
            speed = WALK * (0.6 + (at % 5) * 0.09),
            figure = make(at + 1)
        let gone = length * ((at * 0.37) % 1)
        const actor = {
            update(seconds) {
                if (world.still || world.held) return false
                gone = (gone + speed * seconds) % length
                const {at: point, heading} = along(line, gone)
                figure.show(point, heading, speed, seconds)
                return true
            }
        }
        actor.update(0)
        world.actors.add(actor)
        world.scene.add(figure.group)
        all.push({figure, actor})
    }
    world.wake()
}
