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
// What the landmarks share: the walls between cornerstones, the reading of a specification and the limit on triangles.
import {lengthOfSide, masonry, onWall, plinth, quoins, wallPanel} from "./parts.mjs"

/** The most triangles a landmark may have, its moving parts included. */
export const LANDMARK_LIMIT = 4000

export const STONE = "ironstone"
export const TIMBER = "doorBlue"
export const SIDE_NAMES = ["front", "right", "back", "left"]

/** A number of a specification, refused by name outside its range. */
export const sizeOf = (kind, spec, field, otherwise, min, max) => {
    const value = spec[field] ?? otherwise
    if (typeof value === "number" && value >= min && value <= max) return value
    throw new Error(`${kind}.${field}: ${value} is not between ${min} and ${max}`)
}

/**
 * Four walls with stones, a plinth and cornerstones. openings(side, half its length) draws what is in a wall and lists
 * the holes; `back` false leaves out the wall at -z, which stands inside another part.
 */
export function shell(
    mesh,
    random,
    width,
    depth,
    height,
    openings,
    {role = "limewash", part = 0.22, course = 0.5, from = 0, base = true, back = true, detail = 1} = {}
) {
    for (const side of SIDE_NAMES) {
        if (side === "back" && !back) continue
        const half = lengthOfSide(side, width, depth) / 2
        onWall(mesh, side, width, depth, () => {
            const holes = openings(side, half) || []
            wallPanel(mesh, -half, half, from, height, [role, 4])
            masonry(mesh, random, {
                x0: -half + 0.35,
                x1: half - 0.35,
                y0: from + 0.32,
                y1: height - 0.05,
                role,
                part,
                holes,
                shades: role === STONE ? [-1, -0.6, 0.6, 1] : [-1, -0.6, 1, 2],
                course: 0.44 / detail,
                stone: 0.95 / detail
            })
            if (base)
                plinth(
                    mesh,
                    random,
                    half,
                    0.32,
                    STONE,
                    holes.filter(hole => hole.y0 < 0.1),
                    1.05 / detail
                )
        })
    }
    quoins(mesh, random, width, depth, height - 0.03, STONE, {
        from,
        course: course / detail,
        long: 0.8,
        short: 0.46,
        proud: 0.06,
        back
    })
}

/** Builds with ever larger slates and stones until all of a landmark's parts together are under the limit; `plain`: the largest. */
export function within(kind, draw, {plain = false} = {}) {
    for (const detail of plain ? [0.48] : [1, 0.8, 0.62, 0.48]) {
        const built = draw(detail)
        const parts = [built, built.sling, built.rope, built.wheel, built.hands?.hour, built.hands?.minute]
        if (parts.reduce((sum, part) => sum + (part?.triangles ?? 0), 0) <= LANDMARK_LIMIT) return built
    }
    throw new Error(`${kind}.width: a building of this size is over ${LANDMARK_LIMIT} triangles`)
}
