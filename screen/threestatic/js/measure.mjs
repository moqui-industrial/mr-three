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
// What the town costs where it is drawn, for the panel of the town's page behind ?measure=1. The people that make it cost more are
// people-demo.mjs's.

const partOf = (sorted, part) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))]

/** The times of the last frames that followed each other, and what the last one drew. */
export function numbers({world, stage, others}) {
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
        people: others ? others.people.count : 0,
        frames: world.frames,
        frame: frame || null,
        calls: render.calls,
        triangles: render.triangles,
        geometries: memory.geometries,
        textures: memory.textures,
        loaded: stage.loaded
    }
}
