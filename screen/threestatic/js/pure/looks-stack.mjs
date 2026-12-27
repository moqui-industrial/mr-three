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
// The piles: how a number of things that wait can look, each in three steps above nothing (looks.mjs says what a look is).
import {leaning} from "./marks.mjs"

const flat = {up: [0, 0, 1]}
const low = {skip: "bottom"}

/** An open tray or cradle: a floor and a rim. */
function tray(mesh, wide, deep, {high = 0.13, paint = ["oak", 5], floor = ["oakDark", 4]} = {}) {
    mesh.box(0, 0, 0, wide - 0.04, 0.05, deep - 0.04, floor, low)
    for (const way of [-1, 1]) {
        mesh.box(0, 0, (way * (deep - 0.06)) / 2, wide, high, 0.06, paint, low)
        mesh.box((way * (wide - 0.06)) / 2, 0, 0, 0.06, high + 0.05, deep, [paint[0], paint[1] + 0.6], low)
    }
}
/** A crate of slats. */
function crate(mesh, wide, high, deep, {role = "straw", shade = 4.4, strap = ["oakDark", 5]} = {}) {
    mesh.box(0, 0, 0, wide, high, deep, [role, shade], {skip: "bottom", faces: {top: [role, shade + 1.4]}})
    for (const level of [0.04, high - 0.12]) mesh.box(0, level, 0, wide + 0.05, 0.09, deep + 0.05, strap, {skip: "bottom"})
    mesh.box(0, high * 0.99, 0, wide * 0.18, 0.02, deep, [strap[0], strap[1] + 1], low)
}
/** A bale: soft-edged, with two cords round it. */
function bale(mesh, wide, high, deep, shade = 5) {
    mesh.box(0, 0, 0, wide, high, deep, ["straw", shade], {skip: "bottom", chamfer: 0.06, faces: {top: ["straw", shade + 1.2]}})
    for (const x of [-wide * 0.26, wide * 0.26]) mesh.box(x, 0, 0, 0.07, high + 0.015, deep + 0.03, ["clothRed", 4], low)
}
/** A parcel in paper with a string crosswise. */
function parcel(mesh, wide, high, deep, role = "paper", string = ["clothRed", 4.4]) {
    mesh.box(0, 0, 0, wide, high, deep, [role, 5], {skip: "bottom", faces: {top: [role, 6.2]}})
    mesh.box(0, 0, 0, wide + 0.015, high + 0.015, 0.07, string, low)
    mesh.box(0, 0, 0, 0.07, high + 0.018, deep + 0.015, string, low)
}
/** Things set down one after the other: as many as the level says, each {at: [x, y, z], turn}. */
export const pile = (mesh, places, level, draw) =>
    places.slice(0, level).forEach(({at: [x, y, z], turn = 0}, index) => mesh.at(x, y, z, turn, () => draw(index)))

/** The board that things are set down on. */
export const traced = (mesh, wide, deep) => mesh.box(0, 0, 0, wide, 0.04, deep, ["oakDark", 4], low)

/** A brass weight, as lies on papers. */
export function weight(mesh, x, y, z, size = 0.1) {
    mesh.cylinder(x, y, z, size, size * 0.9, 9, ["brass", 4.6], {topRadius: size * 0.86, topPaint: ["brass", 6]})
    mesh.cylinder(x, y + size * 0.9, z, size * 0.35, size * 0.8, 7, ["brass", 5.6], {
        topRadius: size * 0.5,
        topPaint: ["brass", 6.6]
    })
}
/** Sheets of paper in a sheaf that lies down, a little out of line. */
export function sheaf(mesh, wide, deep, high, random, {role = "paper", lines = true} = {}) {
    const leaves = Math.max(1, Math.round(high / 0.05))
    for (let at = 0; at < leaves; at++)
        mesh.at(random.around(0, 0.02), at * 0.05, random.around(0, 0.015), random.around(0, 0.05), () =>
            mesh.box(0, 0, 0, wide, 0.045, deep, [role, 4 + (at % 2)], {skip: "bottom", faces: {top: [role, 6]}})
        )
    if (!lines) return
    for (let row = 0; row < 4; row++)
        mesh.box(-wide * 0.06 - (row % 2) * 0.03, leaves * 0.05, deep * (0.3 - row * 0.18), wide * (row % 2 ? 0.6 : 0.68), 0.006, 0.03, ["ink", 5.4], low) // prettier-ignore
}

const PILE = [
    {at: [-0.27, 0.05, 0.04], turn: 0.08},
    {at: [0.3, 0.05, -0.02], turn: -0.12},
    {at: [0.02, 0.45, 0], turn: 0.32}
]

export const stack = {
    // three bales on a canvas by its four corners, the first thing one sees in the barn
    sling: {
        size: [1.5, 1.1, 1.2],
        hang: 2.5,
        tagAt: [0.98, 0.95, 0.35],
        sealAt: [0, 0.62, 0.6],
        draw(mesh, {level}) {
            const [half, side, foot, hook] = [0.78, 0.6, 0.42, 2.35]
            const corner = (x, z) => [x * half, foot + 0.36, z * side]
            const hem = [[-1, 1], [1, 1], [1, -1], [-1, -1]] // prettier-ignore
            // the canvas sags to its middle, and more so with a load on it
            const sag = level ? 0.12 : 0,
                bottom = hem.map(([x, z]) => [x * half * 0.74, foot - sag, z * side * 0.72])
            hem.forEach(([x, z], at) => {
                const [nextX, nextZ] = hem[(at + 1) % 4],
                    next = (at + 1) % 4,
                    dip = ([a, b, c], [d, , f]) => [(a + d) / 2, b - 0.13, (c + f) / 2],
                    [a, b] = [corner(x, z), corner(nextX, nextZ)],
                    middle = dip(a, b)
                for (const [points, shade] of [[[bottom[at], bottom[next], b, middle, a], 5.4]]) {
                    // prettier-ignore
                    mesh.face(points, ["limewash", shade])
                    mesh.face([...points].reverse(), ["limewash", 3.6])
                }
                mesh.beam(a, [x * 0.05, hook, z * 0.05], 0.045, 0.045, ["straw", 5], {skip: "top bottom"})
                mesh.box(a[0], a[1] - 0.05, a[2], 0.12, 0.12, 0.12, ["oakDark", 5])
            })
            mesh.face(bottom, ["limewash", 6]).face([...bottom].reverse(), ["limewash", 2.6])
            mesh.at(0, hook, 0, 0, () => mesh.ring(0.06, 0.14, 0.07, 8, ["iron", 5]))
            const on = foot - sag + 0.02
            pile(
                mesh,
                [
                    {at: [-0.3, on, 0.02], turn: 0.1},
                    {at: [0.31, on, -0.04], turn: -0.14},
                    {at: [0, on + 0.45, 0], turn: 0.3}
                ],
                level,
                index => bale(mesh, 0.58, 0.45, 0.62, 4.6 + index * 0.4)
            )
        }
    },
    crates: {
        size: [1.25, 0.9, 0.8],
        draw(mesh, {level}) {
            for (const z of [-0.26, 0.26]) mesh.box(0, 0, z, 1.25, 0.05, 0.16, ["oakDark", 4], low)
            pile(mesh, PILE, level, index => crate(mesh, 0.52, 0.4, 0.5, {role: index === 1 ? "oak" : "straw", shade: 4.8}))
        }
    },
    // goods to look at: an open box each, with something of another color in it
    samples: {
        size: [1.15, 0.5, 0.62],
        draw(mesh, {level}) {
            tray(mesh, 1.15, 0.62, {paint: ["riverGreen", 4.6]})
            pile(mesh, [{at: [-0.35, 0.05, 0]}, {at: [0.02, 0.05, 0]}, {at: [0.38, 0.05, 0]}], level, index => {
                mesh.box(0, 0, 0, 0.32, 0.2, 0.42, ["straw", 5], {skip: "bottom", faces: {top: ["oakDark", 3]}})
                for (const [x, z] of [[-0.07, -0.1], [0.08, -0.02], [-0.05, 0.1]]) // prettier-ignore
                    mesh.cylinder(x, 0.17, z, 0.085, 0.13, 7, [["clothRed", "ochre", "leaf"][index], 5], {topRadius: 0.05, topPaint: [["clothRed", "ochre", "leaf"][index], 6.4]}) // prettier-ignore
            })
        }
    },
    // set apart: crates with a band about them, crossed for goods in quarantine and plain for goods on hold
    quarantine: {
        size: [0.62, 1.1, 0.62],
        draw: (mesh, {level}) => setApart(mesh, level, ["clothRed", 5], true)
    },
    held: {
        size: [0.62, 1.1, 0.62],
        draw: (mesh, {level}) => setApart(mesh, level, ["clothBlue", 5], false)
    },
    // the slates of counts that are open, in a rack
    slates: {
        size: [1.1, 0.62, 0.5],
        draw(mesh, {level, random}) {
            tray(mesh, 1.1, 0.46, {high: 0.12})
            pile(mesh, [{at: [-0.32, 0.08, 0]}, {at: [0.03, 0.08, 0.02]}, {at: [0.37, 0.08, -0.01]}], level, () =>
                leaning(mesh, [0, 0, 0.06], () => {
                    mesh.box(0, 0, 0, 0.34, 0.52, 0.05, ["oak", 5.4])
                    mesh.panel(-0.13, 0.13, 0.06, 0.46, 0.032, ["charcoal", 4.4])
                    for (let row = 0; row < 3; row++)
                        for (let stroke = 0; stroke < 4 - row; stroke++)
                            mesh.panel(-0.1 + stroke * 0.05, -0.08 + stroke * 0.05, 0.34 - row * 0.12 + random.around(0, 0.01), 0.42 - row * 0.12, 0.04, ["paper", 6]) // prettier-ignore
                })
            )
        }
    },
    totes: {
        size: [1.3, 0.56, 0.62],
        draw(mesh, {level}) {
            for (const z of [-0.2, 0.2]) mesh.box(0, 0, z, 1.3, 0.06, 0.07, ["iron", 5], low)
            pile(mesh, [{at: [-0.42, 0.06, 0]}, {at: [0.01, 0.06, 0]}, {at: [0.44, 0.06, 0]}], level, index => {
                mesh.box(0, 0, 0, 0.36, 0.3, 0.52, ["riverGreen", 5], {
                    skip: "bottom",
                    taper: -0.03,
                    faces: {top: ["riverGreen", 2]}
                })
                mesh.box(0, 0.26, 0, 0.44, 0.06, 0.6, ["riverGreen", 6.2], {skip: "bottom", faces: {top: ["riverGreen", 6.4]}})
                mesh.box(0, 0.3, 0, 0.34, 0.03, 0.5, ["riverGreen", 1.6], low)
                parcel(mesh, 0.24, 0.42 + (index % 2) * 0.06, 0.3, index % 2 ? "straw" : "paper")
            })
        }
    },
    // paper tags on a rail, a corner cut from each
    tags: {
        size: [0.86, 0.62, 0.24],
        draw(mesh, {level}) {
            for (const x of [-0.4, 0.4]) mesh.box(x, 0, 0, 0.06, 0.62, 0.06, ["oakDark", 5], low)
            mesh.box(0, 0.58, 0, 0.9, 0.06, 0.07, ["oakDark", 6])
            pile(mesh, [{at: [-0.25, 0.56, 0.05]}, {at: [0.01, 0.56, 0.05]}, {at: [0.27, 0.56, 0.05]}], level, index =>
                leaning(
                    mesh,
                    [0, 0, 0],
                    () => {
                        mesh.group(() => mesh.translate(0, 0, 0.02).extrude([[-0.1, -0.09], [-0.1, -0.42], [0.1, -0.42], [0.1, -0.09], [0.04, 0], [-0.04, 0]], 0.03, [index % 2 ? "straw" : "ochre", 5.6], {side: ["oakDark", 4]})) // prettier-ignore
                        mesh.at(0, -0.09, 0.05, 0, () => mesh.ring(0.02, 0.045, 0.012, 8, ["clothRed", 4], {skip: "back"}))
                        for (const y of [-0.2, -0.27, -0.34]) mesh.panel(-0.065, 0.065, y - 0.012, y + 0.012, 0.056, ["ink", 5])
                    },
                    0.35
                )
            )
        }
    },
    // flat cartons, folded, tied in bundles
    cartons: {
        size: [1.1, 0.5, 0.78],
        draw(mesh, {level, random}) {
            mesh.box(0, 0, 0, 1.1, 0.04, 0.78, ["oakDark", 5], low)
            for (let at = 0; at < level; at++)
                mesh.at(random.around(0, 0.03), 0.04 + at * 0.15, random.around(0, 0.02), random.around(0, 0.07), () => {
                    for (let leaf = 0; leaf < 3; leaf++)
                        mesh.box(0, leaf * 0.045, 0, 0.98, 0.04, 0.66, ["straw", leaf % 2 ? 3.4 : 4.4], {skip: "bottom", faces: {top: ["straw", 5.6]}}) // prettier-ignore
                    // the folds, the tape and the string about the bundle
                    for (const x of [-0.25, 0.25]) mesh.box(x, 0.13, 0, 0.018, 0.006, 0.66, ["oakDark", 4], low)
                    mesh.box(0, 0, 0, 0.06, 0.142, 0.68, ["clothRed", 4.4], low)
                    mesh.box(0, 0.132, 0.16, 0.98, 0.006, 0.06, ["paper", 6], low)
                })
        }
    },
    parcels: {
        size: [1.15, 0.85, 0.72],
        draw(mesh, {level}) {
            tray(mesh, 1.15, 0.72, {high: 0.09})
            pile(
                mesh,
                [
                    {at: [-0.28, 0.05, 0.02], turn: 0.1},
                    {at: [0.27, 0.05, -0.02], turn: -0.16},
                    {at: [0.0, 0.4, 0], turn: 0.4}
                ],
                level,
                index => // prettier-ignore
                index === 1 ? parcel(mesh, 0.46, 0.38, 0.46, "straw", ["riverGreen", 3]) : parcel(mesh, 0.5, 0.35, 0.42, index ? "straw" : "paper", ["clothRed", 4.4]) // prettier-ignore
            )
        }
    },
    // what came back: opened boxes, with an arrow that turns about
    returns: {
        size: [1.3, 0.75, 0.9],
        draw(mesh, {level}) {
            pile(
                mesh,
                [
                    {at: [-0.34, 0, 0.04], turn: 0.14},
                    {at: [0.36, 0, -0.06], turn: -0.2},
                    {at: [-0.02, 0.42, -0.02], turn: 0.45}
                ],
                level,
                () => {
                    // prettier-ignore
                    mesh.box(0, 0, 0, 0.58, 0.42, 0.52, ["straw", 4.6], {skip: "bottom", faces: {top: ["oakDark", 2.4]}})
                    // its flaps stand open
                    for (const [
                        x,
                        z,
                        w,
                        d,
                        turnX,
                        turnZ
                    ] of [[0, 0.3, 0.58, 0.16, 0.7, 0], [0, -0.3, 0.58, 0.16, -0.7, 0], [0.34, 0, 0.16, 0.5, 0, -0.7], [-0.34, 0, 0.16, 0.5, 0, 0.7]]) // prettier-ignore
                        mesh.group(() =>
                            mesh.translate(x, 0.4, z).rotateX(turnX).rotateZ(turnZ).box(0, 0, 0, w, 0.025, d, ["straw", 6])
                        )
                    mesh.group(() => {
                        mesh.translate(0, 0.21, 0.265)
                        mesh.ring(0.075, 0.125, 0.012, 10, ["clothRed", 4.6], {from: -0.4, to: 3.9, skip: "back"})
                        mesh.group(() => mesh.translate(0.094, -0.03, 0).rotateZ(-0.3).extrude([[-0.07, 0.03], [0.07, 0.03], [0, -0.09]].reverse(), 0.012, ["clothRed", 4.6], {skip: "back"})) // prettier-ignore
                    })
                }
            )
        }
    },
    bills: {
        size: [0.62, 0.42, 0.6],
        draw(mesh, {level, random}) {
            tray(mesh, 0.62, 0.6, {high: 0.08, paint: ["riverGreen", 4]})
            if (level) sheaf(mesh.translate(0, 0.05, 0), 0.44, 0.48, 0.05 + level * 0.09, random)
            weight(mesh, 0.05, level ? 0.055 + level * 0.09 : 0, -0.02, 0.105)
        }
    },
    // bills on hold: in a clamp, with a band round them
    "held-bills": {
        size: [0.62, 0.42, 0.6],
        draw(mesh, {level, random}) {
            tray(mesh, 0.62, 0.6, {high: 0.08, paint: ["oakDark", 4]})
            const high = 0.05 + level * 0.09
            if (level) {
                sheaf(mesh.translate(0, 0.05, 0), 0.44, 0.48, high, random, {lines: false})
                mesh.box(0, 0, 0, 0.5, high + 0.03, 0.12, ["clothBlue", 4.6], low)
                mesh.at(0, high + 0.03, 0.0, 0, () =>
                    mesh.box(0, 0, 0, 0.16, 0.05, 0.16, ["brass", 5], {skip: "bottom", chamfer: 0.02})
                )
            } else mesh.box(0, 0.05, 0, 0.5, 0.03, 0.12, ["clothBlue", 4.6], low)
        }
    },
    coins: {
        size: [0.86, 0.45, 0.6],
        draw(mesh, {level, random}) {
            tray(mesh, 0.86, 0.6, {high: 0.12, paint: ["oakDark", 5], floor: ["riverGreen", 3]})
            const tower = (x, z, coins) => {
                for (let at = 0; at < coins; at++)
                    mesh.cylinder(x + random.around(0, 0.012), 0.05 + at * 0.05, z + random.around(0, 0.012), 0.115, 0.046, 10, ["brass", at % 2 ? 3.4 : 5], {topPaint: ["brass", 6.2]}) // prettier-ignore
            }
            if (level) tower(-0.24, 0.06, 3)
            if (level > 1) tower(0.04, -0.06, 5)
            if (level > 2) tower(0.28, 0.07, 7)
            // one lies by itself, so a few coins are not taken for a box
            if (level)
                mesh.group(() =>
                    mesh
                        .translate(-0.02, 0.06, 0.2)
                        .rotateX(-1.2)
                        .ring(0, 0.1, 0.04, 10, ["brass", 6], {side: ["brass", 3]})
                )
        }
    },
    pages: {
        size: [0.95, 0.24, 0.62],
        draw(mesh, {level, random}) {
            mesh.box(0, 0, 0, 0.95, 0.04, 0.62, ["riverGreen", 4], low)
            pile(
                mesh,
                [
                    {at: [-0.2, 0.04, 0.02], turn: 0.24},
                    {at: [0.2, 0.05, -0.02], turn: -0.2},
                    {at: [0, 0.12, 0.02], turn: 0.05}
                ],
                level,
                () =>
                    // prettier-ignore
                    sheaf(mesh, 0.36, 0.48, 0.05, random)
            )
        }
    },
    // what did not go through: a page with ink spilt on it
    blotted: {
        size: [0.95, 0.4, 0.62],
        draw(mesh, {level, random}) {
            mesh.box(0, 0, 0, 0.95, 0.04, 0.62, ["oakDark", 4], low)
            pile(
                mesh,
                [
                    {at: [-0.16, 0.04, 0.02], turn: 0.12},
                    {at: [0.06, 0.09, 0], turn: -0.16},
                    {at: [-0.06, 0.14, 0.02], turn: 0.3}
                ],
                level,
                index => {
                    // prettier-ignore
                    sheaf(mesh, 0.4, 0.5, 0.05, random, {lines: index === level - 1})
                    if (index < level - 1) return
                    const spots = [[0.05, 0.05, 0.13], [-0.09, 0.12, 0.05], [0.14, -0.1, 0.045]] // prettier-ignore
                    for (const [x, z, radius] of spots)
                        mesh.cylinder(x, 0.05, z, radius, 0.014, 9, ["ink", 2.4], {topRadius: radius * 0.94})
                }
            )
            // the bottle stands, or has fallen
            mesh.group(() => {
                mesh.translate(0.33, level ? 0.12 : 0.04, 0.02)
                if (level) mesh.rotateZ(1.45)
                mesh.cylinder(0, 0, 0, 0.09, 0.13, 8, ["foam", 3.4], {topRadius: 0.085, topPaint: ["ink", 3]})
                mesh.cylinder(0, 0.13, 0, 0.05, 0.05, 7, ["oakDark", 5])
            })
        }
    },
    // work whose day has gone by: candles burnt down on a dish
    stubs: {
        size: [0.78, 0.4, 0.62],
        draw(mesh, {level}) {
            mesh.lathe([[0.3, 0], [0.4, 0.05], [0.4, 0.08]], 12, ["brass", 4.6], {topPaint: ["brass", 3.4]}) // prettier-ignore
            pile(mesh, [{at: [-0.17, 0.07, 0.05]}, {at: [0.15, 0.07, 0.1]}, {at: [0.03, 0.07, -0.17]}], level, index => {
                const high = 0.14 + (index % 2) * 0.07
                mesh.cylinder(0, 0, 0, 0.16, 0.025, 9, ["paper", 4.4], {topRadius: 0.13})
                mesh.cylinder(0, 0.02, 0, 0.105, high, 8, ["paper", 5], {topRadius: 0.095, topPaint: ["paper", 6.4]})
                mesh.box(0, 0.02 + high, 0, 0.03, 0.09, 0.03, ["charcoal", 3], low)
            })
        }
    },
    // small stones along a road, as are set at each mile
    posts: {
        size: [1.2, 0.55, 0.5],
        draw(mesh, {level}) {
            mesh.box(0, 0, 0, 1.2, 0.03, 0.5, ["leaf", 4.4], low)
            mesh.box(0, 0.03, 0.13, 1.2, 0.008, 0.16, ["road", 6], low)
            pile(mesh, [{at: [-0.38, 0.03, -0.06]}, {at: [0, 0.03, -0.06]}, {at: [0.38, 0.03, -0.06]}], level, index => {
                mesh.group(() => mesh.translate(0, 0, -0.07).extrude([[-0.13, 0], [0.13, 0], [0.13, 0.36], [0.07, 0.46], [-0.07, 0.46], [-0.13, 0.36]], 0.14, ["stone", 6.4], {side: ["stone", 4]})) // prettier-ignore
                for (let mark = 0; mark <= index; mark++)
                    mesh.panel(-0.025 * (index + 1) + mark * 0.05, -0.025 * (index + 1) + 0.03 + mark * 0.05, 0.16, 0.34, 0.08, [
                        "clothRed",
                        4
                    ])
            })
        }
    },
    // changes to look at: leaves folded once, the old cut on one side and the new one on the other
    proofs: {
        size: [1.15, 0.5, 0.5],
        draw(mesh, {level}) {
            tray(mesh, 1.15, 0.5, {high: 0.08})
            pile(
                mesh,
                [
                    {at: [-0.35, 0.05, 0], turn: 0.08},
                    {at: [0.01, 0.05, 0.02], turn: -0.06},
                    {at: [0.37, 0.05, -0.01], turn: 0.1}
                ],
                level,
                () => {
                    // prettier-ignore
                    for (const way of [-1, 1])
                    mesh.at(way * 0.005, 0, -0.06, -way * 0.5, () => {
                        mesh.rotateX(-0.2)
                        mesh.box(way * 0.09, 0, 0, 0.18, 0.42, 0.02, ["paper", 6])
                        for (let row = 0; row < 4; row++)
                            mesh.panel(way * 0.09 - 0.065, way * 0.09 + (row % 2 ? 0.02 : 0.06), 0.31 - row * 0.08, 0.34 - row * 0.08, 0.017, [row === 1 || row === 2 ? (way < 0 ? "clothRed" : "leaf") : "ink", 5]) // prettier-ignore
                    })
                }
            )
        }
    }
}
function setApart(mesh, level, band, isCrossed) {
    mesh.box(0, 0, 0, 0.62, 0.05, 0.62, ["oakDark", 4], low)
    const places = [{at: [0, 0.05, 0], turn: 0.05}, {at: [0.02, 0.41, 0], turn: -0.14}, {at: [-0.01, 0.77, 0.01], turn: 0.12}] // prettier-ignore
    pile(mesh, places, level, () => {
        mesh.box(0, 0, 0, 0.5, 0.35, 0.5, ["straw", 4.4], {skip: "bottom", faces: {top: ["straw", 5.6]}})
        mesh.box(0, 0.12, 0, 0.52, 0.1, 0.52, band, {skip: "bottom top"})
        if (!isCrossed) return
        for (const way of [-1, 1])
            mesh.beam([-0.2, 0.356, -0.2 * way], [0.2, 0.356, 0.2 * way], 0.08, 0.014, band, {up: [0, 1, 0]})
    })
}
