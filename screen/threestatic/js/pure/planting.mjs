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
// Where the town's trees stand, from the layout alone, so the map and the town show the same ones.
import {randomOf} from "./mesh.mjs"
import {distanceTo, inArea} from "./layout.mjs"

/** So much ground has one tree, in square metres. */
const SPREAD = 102
/** Trees scattered with a fixed seed: off streets, squares, water, houses, lots and walls, out of the way out of each door, and out of
 *  the views the layout keeps open, from behind who stands there on. */
export function placeTrees(town, {seed = 11} = {}) {
    const random = randomOf(seed),
        {min, max} = town.extent,
        count = Math.round(((max[0] - min[0]) * (max[1] - min[1])) / SPREAD),
        trees = []
    const doors = town.houses.flatMap(({doorAt, out}) =>
        [1.5, 5, 9].map(far => [doorAt[0] + Math.sin(out) * far, doorAt[1] + Math.cos(out) * far])
    )
    const fronts = town.houses.flatMap(({at, turn, size}) =>
        [2, 6].map(far => [at[0] + Math.sin(turn) * (size[1] / 2 + far), at[1] + Math.cos(turn) * (size[1] / 2 + far)])
    )
    const views = (town.views || []).flatMap(({from, to}) => {
        const [a, b] = [town.anchors.find(({id}) => id === from).at, town.houseOf(to).at]
        const long = Math.hypot(b[0] - a[0], b[1] - a[1])
        const camera = [0, 1].map(axis => a[axis] - ((b[axis] - a[axis]) / long) * 13)
        // and from the south, where the view begins
        return [
            [camera, b],
            [a, [a[0], a[1] + 14]]
        ]
    })
    // from the gate the hoist over the water and the wheel are seen past what stands between
    const gate = town.anchors[0]?.at
    for (const {at, landmark} of gate ? town.houses : [])
        if (landmark === "hoist" || landmark === "wheel") views.push([[gate[0], gate[1] + 11], at])
    const blocks = [...town.houses, ...town.lots].map(({box}) => box)
    const things = town.objects || []
    for (let tries = 0; tries < count * 40 && trees.length < count; tries++) {
        const at = [random.between(min[0], max[0]), random.between(-47, max[1] - 2)],
            [x, z] = at
        if (blocks.some(box => x > box.min[0] - 2.4 && x < box.max[0] + 2.4 && z > box.min[1] - 2.4 && z < box.max[1] + 2.4))
            continue
        if (town.streets.some(({line, width}) => distanceTo(at, line) < width / 2 + 1.7)) continue
        if (town.water.some(({line, width}) => distanceTo(at, line) < width / 2 + 1.6)) continue
        if (town.walls.some(({line}) => distanceTo(at, line) < 1.8)) continue
        if (town.squares.some(({area}) => inArea(at, area) || distanceTo(at, [...area, area[0]]) < 1.6)) continue
        if (views.some(line => distanceTo(at, line) < 3.6)) continue
        if ([...doors, ...fronts].some(([a, b]) => Math.hypot(a - x, b - z) < 4)) continue
        if (things.some(({at: [a, b], size}) => Math.hypot(Math.max(0, Math.abs(a - x) - size[0] / 2), Math.max(0, Math.abs(b - z) - size[1] / 2)) < 2)) continue // prettier-ignore
        if (trees.some(({at: [a, b]}) => Math.hypot(a - x, b - z) < 3.6)) continue
        trees.push({at, turn: random.around(0, Math.PI), size: 1 + random.around(0, 0.22)})
    }
    return trees
}

/** Trees for the ground around the town, for a drawing whose frame is wider than the town: thick at its edge and thinner away from it, off
 *  the water, the ridge and the road that leads to the gate. */
export function treesAround(town, {min, max}, {count = 210, seed = 23} = {}) {
    const random = randomOf(seed),
        {min: inner, max: outer} = town.extent,
        trees = []
    // a river and a road leave the town as their last piece leads
    const past = (from, [x, z]) => [x + (x - from[0]) * 30, z + (z - from[1]) * 30]
    const lines = [...town.water, ...town.streets].map(({line, width}) => ({
        width,
        line: [past(line[1], line[0]), ...line, past(line[line.length - 2], line[line.length - 1])]
    }))
    for (let tries = 0; tries < count * 12 && trees.length < count; tries++) {
        const at = [random.between(min[0], max[0]), random.between(min[1], max[1])],
            [x, z] = at,
            far = Math.hypot(Math.max(inner[0] - x, 0, x - outer[0]), Math.max(inner[1] - z, 0, z - outer[1]))
        if (!random.chance(Math.exp(-far / 28) + 0.02)) continue
        // the town has its own, and none stands on the rock
        if (far === 0 && z < outer[1] - 1.5 && z > -47) continue
        if (z > -73 && z < -47) continue
        if (lines.some(({line, width}) => distanceTo(at, line) < width / 2 + 2.4)) continue
        if (trees.some(({at: [a, b]}) => Math.hypot(a - x, b - z) < 3.8)) continue
        trees.push({at, size: 1.05 + random.around(0, 0.3)})
    }
    return trees
}
