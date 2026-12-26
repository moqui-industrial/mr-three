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
// The ground of the town as flat shapes: grass in large uneven patches, streets, the square and the river, each a few
// millimetres over the one below. Pure arrays, as every builder here gives them.
import {meshOf, randomOf} from "./mesh.mjs"

const up = (mesh, points, y, paint) => {
    const face = points.map(([x, z]) => [x, y, z])
    // counter-clockwise seen from above
    let area = 0
    points.forEach(([x, z], at) => {
        const [nx, nz] = points[(at + 1) % points.length]
        area += x * nz - nx * z
    })
    mesh.face(area > 0 ? face.reverse() : face, paint)
}

/** A band along a line, its joints rounded with a disc, so a street turns without a gap. */
export function band(mesh, line, width, y, paint, {sides = 10} = {}) {
    for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1],
            [bx, bz] = line[i],
            length = Math.hypot(bx - ax, bz - az)
        if (!length) continue
        const nx = ((-(bz - az) / length) * width) / 2,
            nz = (((bx - ax) / length) * width) / 2
        up(
            mesh,
            [
                [ax + nx, az + nz],
                [bx + nx, bz + nz],
                [bx - nx, bz - nz],
                [ax - nx, az - nz]
            ],
            y,
            paint
        )
    }
    for (const [x, z] of line)
        up(
            mesh,
            Array.from({length: sides}, (_, at) => {
                const angle = (at / sides) * 2 * Math.PI
                return [x + (Math.cos(angle) * width) / 2, z + (Math.sin(angle) * width) / 2]
            }),
            y,
            paint
        )
}

export function buildGround({extent, streets, streetWidth, square, river, riverWidth, seed = 7}) {
    const random = randomOf(seed)
    return meshOf(mesh => {
        const margin = 90,
            [x0, z0] = extent.min.map(v => v - margin),
            [x1, z1] = extent.max.map(v => v + margin)
        // patches of grass: a grid whose inner corners are moved, each a shade of its own
        const step = 14,
            columns = Math.ceil((x1 - x0) / step),
            rows = Math.ceil((z1 - z0) / step)
        const corners = Array.from({length: rows + 1}, (_, row) =>
            Array.from({length: columns + 1}, (__, column) => [
                x0 + column * step + random.around(0, 4),
                z0 + row * step + random.around(0, 4)
            ])
        )
        for (let row = 0; row < rows; row++)
            for (let column = 0; column < columns; column++) {
                const [a, b, c, d] = [
                    corners[row][column],
                    corners[row][column + 1],
                    corners[row + 1][column + 1],
                    corners[row + 1][column]
                ]
                const shade = 4 + Math.round(random.around(0, 1.1))
                up(mesh, [a, b, c], 0, ["grass", shade])
                up(mesh, [a, c, d], 0, ["grass", shade + (random.around(0, 1) > 0.4 ? 1 : 0)])
            }
        band(mesh, river, riverWidth + 2.4, 0.02, ["stone", 3])
        band(mesh, river, riverWidth, 0.04, ["water", 4])
        for (const street of streets) band(mesh, street, streetWidth + 0.7, 0.05, ["stone", 4])
        up(mesh, square, 0.06, ["stone", 4])
        for (const street of streets) band(mesh, street, streetWidth, 0.07, ["road", 4])
        up(
            mesh,
            square.map(([x, z]) => [x * 0.97 - 0.02, z * 0.97 + 0.3]),
            0.08,
            ["road", 5]
        )
    })
}
