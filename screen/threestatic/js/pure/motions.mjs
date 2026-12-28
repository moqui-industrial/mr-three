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
// What moves by itself in a room that has no character of its own: one thing, by the name a layout gives it in `motion`, that stands at a station and
// plays now and then, as room-motion.mjs says. Each is {still, moving, act}: what stands, or null, and what moves of it, both about their own
// foot with their face to +z; act is the name of the movement; hang and top as in cast.mjs: how far the moving part hangs from its hook, and how high the
// hook or its foot is. They say nothing and answer nothing.
import {plate} from "./marks.mjs"
import {meshOf} from "./mesh.mjs"

const low = {skip: "bottom"}
const foot = (mesh, wide = 0.26) => mesh.cylinder(0, 0, 0, wide / 2, 0.06, 10, ["oakDark", 5], {topRadius: wide * 0.42})

export const MOTIONS = {
    /** A line of small flags between two poles, as wide as the summit's middle: they hang, and a gust takes all of them. */
    flags: () => {
        const [half, high, sag] = [3.3, 3.5, 0.42],
            roles = ["doorBlue", "paper", "clothRed", "clothGreen", "ochre"],
            count = 17,
            drop = part => -sag * (1 - (part * 2 - 1) ** 2)
        return {
            act: "gust",
            top: high,
            still: meshOf(mesh => {
                for (const side of [-1, 1]) {
                    mesh.beam([side * half, 0, 0], [side * (half + 0.06), high + 0.22, 0], 0.09, 0.09, ["road", 3.4])
                    for (let stone = 0; stone < 5; stone++) mesh.box(side * half + Math.sin(stone * 1.26) * 0.2, 0, Math.cos(stone * 1.26) * 0.2, 0.26, 0.2 + (stone % 2) * 0.1, 0.24, ["stone", 3.4 + (stone % 3) * 0.6], {...low, chamfer: 0.04}) // prettier-ignore
                }
            }),
            moving: meshOf(mesh => {
                const at = part => [(part * 2 - 1) * half, drop(part), 0]
                for (let one = 0; one < count; one++) mesh.beam(at(one / count), at((one + 1) / count), 0.022, 0.022, ["bark", 3])
                for (let one = 0; one < count; one++) {
                    const [x, y] = at((one + 0.5) / count),
                        [w, h, role] = [0.15, 0.4 + (one % 3) * 0.03, roles[one % roles.length]],
                        // each is blown a little as it hangs
                        [mid, end] = [0.05 + (one % 4) * 0.02, 0.02 + (one % 5) * 0.035]
                    const rows = [[y, 0], [y - h * 0.5, mid], [y - h, end]].map(([up, out]) => [[x - w, up, out], [x + w, up, out + 0.03]]) // prettier-ignore
                    for (let row = 1; row < 3; row++)
                        for (const side of [0, 1]) {
                            const face = [rows[row][0], rows[row][1], rows[row - 1][1], rows[row - 1][0]]
                            mesh.face(side ? face.reverse() : face, [role, 4.2 + row * 0.5 - side])
                        }
                }
            })
        }
    },
    /** Two balls on their arms, that rise as they fly round. */
    governor: () => ({
        act: "spin",
        still: meshOf(mesh => {
            mesh.scale(1.3)
            foot(mesh, 0.34)
            mesh.cylinder(0, 0.06, 0, 0.05, 0.12, 8, ["iron", 4.4])
        }),
        moving: meshOf(mesh => {
            mesh.scale(1.3)
            mesh.cylinder(0, 0.16, 0, 0.028, 0.56, 7, ["brass", 5.6])
            mesh.cylinder(0, 0.72, 0, 0.055, 0.07, 9, ["brass", 6.4], {topRadius: 0.02})
            mesh.cylinder(0, 0.36, 0, 0.055, 0.06, 9, ["brass", 5])
            for (const side of [-1, 1]) {
                mesh.beam([0, 0.7, 0], [side * 0.23, 0.42, 0], 0.03, 0.03, ["iron", 5.6])
                mesh.beam([0, 0.39, 0], [side * 0.13, 0.54, 0], 0.024, 0.024, ["iron", 5.6])
                mesh.group(() => mesh.translate(side * 0.25, 0.39, 0).lathe([[0.02, -0.095], [0.08, -0.055], [0.1, 0], [0.08, 0.055], [0.02, 0.095]], 10, ["roofOchre", 5], {topPaint: ["roofOchre", 7], bottom: true})) // prettier-ignore
            }
        })
    }),
    /** A pair of small scales on a post that find their level again. */
    scales: () => ({
        act: "rock",
        top: 0.6,
        still: meshOf(mesh => {
            foot(mesh)
            mesh.cylinder(0, 0.06, 0, 0.025, 0.54, 7, ["brass", 5])
        }),
        moving: meshOf(mesh => {
            mesh.box(0, -0.02, 0, 0.56, 0.045, 0.045, ["brass", 5.6], {faces: {top: ["brass", 7]}})
            mesh.cylinder(0, 0.02, 0, 0.035, 0.06, 7, ["brass", 6], {topRadius: 0.01})
            for (const side of [-1, 1]) {
                for (const z of [-0.07, 0.07]) mesh.beam([side * 0.26, 0, 0], [side * 0.26 + z * 0.5, -0.27, z], 0.012, 0.012, ["straw", 5.6]) // prettier-ignore
                mesh.cylinder(side * 0.26, -0.3, 0, 0.05, 0.05, 10, ["brass", 5], {topRadius: 0.13, topPaint: ["brass", 3.8]})
            }
        })
    }),
    /** A clock without a case, whose weight goes to and fro. */
    pendulum: () => ({
        act: "swing",
        top: 0.74,
        hang: 0,
        still: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.34, 0.05, 0.22, ["oakDark", 5], low)
            for (const side of [-1, 1]) mesh.box(side * 0.14, 0.05, -0.05, 0.035, 0.7, 0.05, ["oak", 5], low)
            mesh.box(0, 0.74, -0.05, 0.36, 0.05, 0.08, ["oak", 6])
            mesh.group(() => {
                mesh.translate(0, 0.86, -0.02)
                plate(mesh, 0.13, 0.05, ["brass", 5], {side: ["brass", 3]})
                mesh.translate(0, 0, 0.05)
                plate(mesh, 0.1, 0.008, ["paper", 6])
                mesh.beam([0, 0, 0.012], [0, 0.075, 0.012], 0.018, 0.008, ["ink", 2], {up: [0, 0, 1]})
            })
        }),
        moving: meshOf(mesh => {
            mesh.box(0, -0.5, 0.02, 0.02, 0.5, 0.02, ["brass", 5])
            mesh.group(() => plate(mesh.translate(0, -0.52, 0.01), 0.085, 0.035, ["brass", 6.4], {side: ["brass", 4]}))
        })
    }),
    /** A toothed wheel on its axle, that turns on by itself. */
    gear: () => ({
        act: "turn",
        top: 0.34,
        still: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.36, 0.05, 0.24, ["oakDark", 5], low)
            for (const z of [-0.09, 0.09]) mesh.beam([0, 0.05, z], [0, 0.4, z], 0.07, 0.035, ["iron", 4.4])
        }),
        moving: meshOf(mesh => {
            mesh.group(() => mesh.translate(0, 0, -0.03).ring(0.15, 0.24, 0.06, 16, ["brass", 5.4]))
            for (let at = 0; at < 12; at++) mesh.group(() => mesh.rotateZ((at * Math.PI) / 6).box(0, 0.22, 0, 0.055, 0.07, 0.06, ["brass", at % 3 ? 5 : 6.4])) // prettier-ignore
            for (const turn of [0, Math.PI / 3, (2 * Math.PI) / 3]) mesh.group(() => mesh.rotateZ(turn).box(0, -0.17, 0, 0.04, 0.34, 0.035, ["brass", 4.6])) // prettier-ignore
        })
    }),
    /** A kettle whose lid is lifted by its steam. */
    kettle: () => ({
        act: "bob",
        top: 0.3,
        still: meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.2, 0.06, 10, ["iron", 4])
            mesh.lathe([[0.15, 0.06], [0.2, 0.13], [0.18, 0.22], [0.12, 0.3]], 11, ["roofOchre", 5], {topPaint: ["charcoal", 2.4]}) // prettier-ignore
            mesh.beam([0.17, 0.16, 0], [0.34, 0.3, 0], 0.055, 0.055, ["roofOchre", 5.6])
            for (const side of [-1, 1]) mesh.beam([side * 0.13, 0.27, 0], [side * 0.1, 0.5, 0], 0.025, 0.025, ["iron", 5])
            mesh.beam([-0.11, 0.5, 0], [0.11, 0.5, 0], 0.045, 0.045, ["oakDark", 5])
        }),
        moving: meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.125, 0.03, 11, ["roofOchre", 6], {topRadius: 0.09})
            mesh.cylinder(0, 0.03, 0, 0.03, 0.04, 7, ["oakDark", 6])
        })
    }),
    /** A lamp on a hook that a draught has found. */
    lantern: () => ({
        act: "swing",
        top: 0.72,
        still: meshOf(mesh => {
            foot(mesh, 0.3)
            mesh.box(-0.1, 0.06, 0, 0.04, 0.7, 0.04, ["iron", 4.4], low)
            mesh.beam([-0.1, 0.74, 0], [0.04, 0.74, 0], 0.035, 0.035, ["iron", 4.4])
        }),
        moving: meshOf(mesh => {
            mesh.beam([0, 0, 0], [0, -0.09, 0], 0.02, 0.02, ["iron", 5])
            mesh.box(0, -0.16, 0, 0.2, 0.07, 0.2, ["iron", 5], {taper: 0.06})
            mesh.box(0, -0.36, 0, 0.13, 0.2, 0.13, ["glass", 0], {skip: "bottom top"})
            for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) mesh.box(x * 0.075, -0.36, z * 0.075, 0.022, 0.2, 0.022, ["iron", 4]) // prettier-ignore
            mesh.box(0, -0.39, 0, 0.18, 0.03, 0.18, ["iron", 4.4])
        })
    }),
    /** A stamp under its lever, that comes down once. */
    press: () => ({
        act: "stamp",
        top: 0.34,
        still: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.36, 0.09, 0.3, ["iron", 4], {skip: "bottom", chamfer: 0.02})
            mesh.box(0, 0.09, 0.02, 0.24, 0.012, 0.2, ["paper", 6], low)
            for (const side of [-1, 1]) mesh.box(side * 0.15, 0.09, -0.06, 0.05, 0.56, 0.07, ["iron", 5], low)
            mesh.box(0, 0.63, -0.06, 0.38, 0.09, 0.1, ["iron", 5.6])
        }),
        moving: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.2, 0.07, 0.16, ["brass", 5])
            mesh.cylinder(0, 0.07, -0.02, 0.035, 0.36, 8, ["iron", 6])
            mesh.beam([-0.2, 0.43, -0.02], [0.2, 0.43, -0.02], 0.04, 0.04, ["brass", 6])
            for (const side of [-1, 1]) mesh.box(side * 0.2, 0.4, -0.02, 0.075, 0.075, 0.075, ["brass", 6.6])
        })
    }),
    /** A pigeon in its nest box, that looks for a grain. */
    pigeon: () => ({
        act: "peck",
        top: 0.17,
        still: meshOf(mesh => {
            // open above, so that it is seen from there
            mesh.box(0, 0, 0, 0.6, 0.05, 0.46, ["oak", 5], low)
            mesh.box(0, 0.05, -0.21, 0.6, 0.44, 0.03, ["oakDark", 4], low)
            mesh.box(0, 0.49, -0.17, 0.68, 0.035, 0.2, ["roofOchre", 5])
            for (const side of [-1, 1]) mesh.box(side * 0.285, 0.05, 0, 0.03, 0.12, 0.42, ["oak", 4.6], low)
            mesh.box(0, 0.05, 0.215, 0.6, 0.06, 0.03, ["oak", 5.6], low)
            for (const [x, z, turn] of [[-0.12, 0.02, 0.4], [0.1, -0.05, -0.5], [0.02, 0.09, 1.3], [-0.04, -0.1, 0.9]]) mesh.at(x, 0.05, z, turn, () => mesh.box(0, 0, 0, 0.26, 0.03, 0.05, ["straw", 5.4], low)) // prettier-ignore
            for (const side of [-1, 1]) mesh.beam([side * 0.035, 0.05, 0], [side * 0.03, 0.17, -0.01], 0.018, 0.018, ["clothRed", 5]) // prettier-ignore
        }),
        moving: meshOf(mesh => {
            // the body lies along its way, the tail behind
            mesh.group(() => mesh.translate(0, 0.075, -0.14).rotateX(Math.PI / 2 - 0.25).lathe([[0.03, 0], [0.085, 0.07], [0.1, 0.16], [0.07, 0.26], [0.045, 0.3]], 9, ["roofSlate", 6], {topPaint: ["roofSlate", 6.6]})) // prettier-ignore
            mesh.beam([0, 0.05, -0.1], [0, 0.01, -0.24], 0.09, 0.025, ["roofSlate", 4])
            for (const side of [-1, 1]) mesh.beam([side * 0.085, 0.1, 0.06], [side * 0.05, 0.05, -0.16], 0.03, 0.09, ["roofSlate", 4.8]) // prettier-ignore
            mesh.group(() => mesh.translate(0, 0.13, 0.1).lathe([[0.055, 0], [0.045, 0.07], [0.055, 0.11], [0.05, 0.16], [0.015, 0.19]], 9, ["riverGreen", 6], {topPaint: ["roofSlate", 6], paints: [["riverGreen", 6.4], ["riverGreen", 5.6], ["roofSlate", 6], ["roofSlate", 6.4]]})) // prettier-ignore
            mesh.beam([0, 0.255, 0.145], [0, 0.235, 0.2], 0.022, 0.022, ["ochre", 5.6])
            for (const side of [-1, 1]) mesh.box(side * 0.05, 0.262, 0.118, 0.012, 0.022, 0.022, ["ink", 1], {skip: ""})
        })
    }),
    /** A basket on a spring balance, that has just been given one more. */
    basket: () => ({
        act: "spring",
        top: 0.84,
        still: meshOf(mesh => {
            foot(mesh, 0.34)
            mesh.box(-0.13, 0.05, -0.05, 0.045, 0.85, 0.045, ["iron", 4.4], low)
            mesh.beam([-0.13, 0.88, -0.05], [0.03, 0.88, 0], 0.04, 0.04, ["iron", 4.4])
        }),
        moving: meshOf(mesh => {
            mesh.beam([0, 0.02, 0], [0, -0.1, 0], 0.018, 0.018, ["iron", 5.6])
            mesh.group(() => {
                mesh.translate(0, -0.18, -0.02)
                plate(mesh, 0.11, 0.05, ["brass", 5], {side: ["brass", 3.4]})
                mesh.translate(0, 0, 0.05)
                plate(mesh, 0.085, 0.008, ["paper", 6.4])
                mesh.beam([0, 0, 0.012], [0.045, 0.045, 0.012], 0.016, 0.008, ["clothRed", 4], {up: [0, 0, 1]})
            })
            for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) mesh.beam([0, -0.29, 0], [x * 0.13, -0.5, z * 0.1], 0.012, 0.012, ["straw", 5]) // prettier-ignore
            mesh.cylinder(0, -0.63, 0, 0.12, 0.13, 10, ["straw", 4.6], {
                topRadius: 0.175,
                bottom: true,
                topPaint: ["oakDark", 2.4]
            })
            for (const [x, z, role] of [[-0.07, 0.03, "clothRed"], [0.06, 0.05, "ochre"], [0, -0.06, "clothRed"], [0.02, 0.01, "leaf"]]) mesh.group(() => mesh.translate(x, -0.5, z).lathe([[0.03, -0.03], [0.055, 0.01], [0.03, 0.05], [0.008, 0.06]], 7, [role, 5], {topPaint: [role, 6.4]})) // prettier-ignore
        })
    }),
    /** The one price tag with nothing on it, that turns on its string to show its other side: nothing there either. */
    tag: () => ({
        act: "twirl",
        top: 0.98,
        still: meshOf(mesh => {
            foot(mesh, 0.32)
            mesh.box(-0.2, 0.05, 0, 0.04, 0.98, 0.04, ["brass", 4.6], low)
            mesh.beam([-0.21, 1.02, 0], [0.12, 1.02, 0], 0.035, 0.035, ["brass", 5.4])
        }),
        moving: meshOf(mesh => {
            mesh.beam([0, 0.03, 0], [0, -0.16, 0], 0.012, 0.012, ["clothRed", 5])
            const edge = [[-0.15, -0.62], [0.15, -0.62], [0.15, -0.25], [0.07, -0.15], [-0.07, -0.15], [-0.15, -0.25]] // prettier-ignore
            mesh.group(() => mesh.translate(0, 0, -0.012).extrude(edge, 0.024, ["paper", 6.6], {side: ["ochre", 4]}))
            for (const z of [-0.016, 0.016]) mesh.group(() => {
                mesh.translate(0, -0.22, z)
                if (z < 0) mesh.rotateY(Math.PI)
                plate(mesh, 0.03, 0.006, ["brass", 5.4], {sides: 9})
            }) // prettier-ignore
        })
    }),
    /** A printer's hand press, as high as a person where it stands on a bench: the platen comes down on the sheet, with its bar. */
    handpress: () => ({
        act: "stamp",
        top: 0.39,
        still: meshOf(mesh => {
            // the bed runs out to the front with the sheet on it
            mesh.box(0, 0, 0.06, 0.78, 0.1, 0.72, ["oakDark", 5], low)
            mesh.box(0, 0.1, 0.1, 0.52, 0.05, 0.6, ["iron", 6], low)
            mesh.box(0, 0.15, 0.12, 0.42, 0.012, 0.5, ["paper", 6.6], low)
            for (const line of [0, 1, 2])
                mesh.box(0, 0.162, 0.26 + line * 0.045, 0.3 - line * 0.05, 0.004, 0.018, ["ink", 3], low)
            for (const side of [-1, 1]) {
                mesh.box(side * 0.32, 0.1, -0.12, 0.11, 0.86, 0.16, ["iron", 4.4], {skip: "bottom", chamfer: 0.02})
                mesh.box(side * 0.32, 0.1, -0.12, 0.17, 0.08, 0.24, ["clothRed", 4.6], low)
            }
            mesh.box(0, 0.94, -0.12, 0.82, 0.13, 0.2, ["clothRed", 4.6], {chamfer: 0.03, faces: {top: ["clothRed", 6]}})
            mesh.gable(0, 1.07, -0.12, 0.4, 0.12, 0.16, ["brass", 5.6])
        }),
        moving: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.48, 0.08, 0.38, ["iron", 6], {faces: {top: ["iron", 7]}})
            mesh.cylinder(0, 0.08, -0.12, 0.06, 0.48, 9, ["brass", 5.6])
            mesh.box(0, 0.22, -0.12, 0.17, 0.09, 0.17, ["iron", 5.4])
            mesh.beam([0, 0.265, -0.12], [0.34, 0.3, 0.3], 0.045, 0.045, ["iron", 6.4])
            mesh.beam([0.3, 0.296, 0.25], [0.42, 0.308, 0.4], 0.075, 0.075, ["oak", 6])
        })
    }),
    /** A stone in its trough that gives an edge back, with its crank. */
    grindstone: () => ({
        act: "turn",
        top: 0.4,
        still: meshOf(mesh => {
            mesh.box(0, 0.08, 0, 0.62, 0.16, 0.24, ["bark", 4.4], {skip: "bottom", taper: -0.03, faces: {top: ["water", 4]}})
            for (const side of [-1, 1]) {
                mesh.box(side * 0.24, 0, 0, 0.07, 0.09, 0.3, ["bark", 3.4], low)
                for (const x of [-1, 1]) mesh.beam([x * 0.14, 0.18, side * 0.13], [0, 0.44, side * 0.13], 0.05, 0.035, ["bark", 5], {up: [0, 0, 1]}) // prettier-ignore
            }
        }),
        moving: meshOf(mesh => {
            mesh.group(() => mesh.translate(0, 0, -0.055).ring(0.05, 0.27, 0.11, 18, ["stone", 5.4], {side: ["stone", 4.4]}))
            // its grain, by which one sees it turn
            for (const turn of [0.3, 1.7, 3.6, 5]) mesh.group(() => mesh.rotateZ(turn).box(0.17, 0, 0.058, 0.13, 0.02, 0.006, ["stone", 3])) // prettier-ignore
            mesh.beam([0, 0, -0.16], [0, 0, 0.2], 0.05, 0.05, ["iron", 4.6])
            mesh.box(0, -0.17, 0.19, 0.045, 0.19, 0.03, ["iron", 5.4])
            mesh.beam([0, -0.155, 0.19], [0, -0.155, 0.31], 0.045, 0.045, ["clothRed", 5])
        })
    }),
    /** A great key on its hook, that somebody brushed against. */
    key: () => ({
        act: "swing",
        top: 0.72,
        still: meshOf(mesh => {
            foot(mesh, 0.34)
            mesh.box(0, 0.06, -0.09, 0.05, 0.76, 0.05, ["oakDark", 5], low)
            mesh.beam([0, 0.76, -0.11], [0, 0.76, 0.05], 0.045, 0.045, ["brass", 5])
            mesh.cylinder(0, 0.82, -0.09, 0.05, 0.05, 8, ["brass", 6], {topRadius: 0.02})
        }),
        moving: meshOf(mesh => {
            mesh.group(() => mesh.translate(0, -0.09, -0.015).ring(0.055, 0.115, 0.04, 12, ["brass", 5.6]))
            mesh.box(0, -0.58, 0.005, 0.05, 0.39, 0.045, ["brass", 5])
            mesh.box(0, -0.24, 0.005, 0.1, 0.04, 0.07, ["brass", 6.4])
            for (const [y, wide] of [[-0.56, 0.15], [-0.48, 0.1]]) mesh.box(0.025 + wide / 2, y, 0.005, wide, 0.05, 0.035, ["brass", 5.6]) // prettier-ignore
        })
    }),
    /** The hand of a metronome, that beats a few times for nobody. */
    metronome: () => ({
        act: "rock",
        top: 0.12,
        still: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.36, 0.08, 0.28, ["oakDark", 4.6], low)
            mesh.box(0, 0.08, -0.05, 0.3, 0.56, 0.16, ["oakDark", 5.4], {skip: "bottom", taper: 0.09})
            mesh.box(0, 0.12, 0.028, 0.13, 0.4, 0.02, ["paper", 6], {skip: "back", taper: [0.03, 0]})
            for (let at = 0; at < 5; at++) mesh.box(0, 0.18 + at * 0.065, 0.034, 0.07 - at * 0.006, 0.01, 0.014, ["ink", 3], {skip: "back"}) // prettier-ignore
        }),
        moving: meshOf(mesh => {
            mesh.box(0, 0, 0.065, 0.022, 0.62, 0.016, ["brass", 6])
            mesh.box(0, 0.38, 0.065, 0.09, 0.075, 0.035, ["brass", 5], {taper: [0.02, 0]})
            mesh.cylinder(0, -0.02, 0.06, 0.035, 0.05, 8, ["brass", 4.4])
        })
    }),
    /** A picture that will not hang straight. */
    crooked: () => ({
        act: "rock",
        top: 0.86,
        still: meshOf(mesh => {
            // an easel behind it, with the nail it hangs from
            for (const side of [-1, 1]) mesh.beam([side * 0.24, 0, -0.03], [side * 0.05, 0.94, -0.07], 0.045, 0.035, ["oak", 4.6], {up: [0, 0, 1]}) // prettier-ignore
            mesh.beam([0, 0, -0.24], [0, 0.86, -0.08], 0.045, 0.035, ["oak", 4])
            mesh.box(0, 0.84, -0.04, 0.06, 0.05, 0.08, ["brass", 6])
        }),
        moving: meshOf(mesh => {
            for (const side of [-1, 1]) mesh.beam([0, 0, 0.01], [side * 0.2, -0.13, 0.01], 0.014, 0.014, ["straw", 5.6], {up: [0, 0, 1]}) // prettier-ignore
            mesh.box(0, -0.6, 0.02, 0.6, 0.48, 0.05, ["brass", 5], {faces: {front: ["brass", 5.6]}})
            mesh.panel(-0.24, 0.24, -0.54, -0.18, 0.048, ["foam", 5])
            mesh.face([[-0.24, -0.54, 0.052], [0.24, -0.54, 0.052], [0.24, -0.42, 0.052], [0.03, -0.32, 0.052], [-0.24, -0.45, 0.052]], ["leaf", 5]) // prettier-ignore
            mesh.group(() => plate(mesh.translate(0.12, -0.26, 0.05), 0.045, 0.008, ["ochre", 6]))
        })
    }),
    /** A plumb line from its bracket, that finds the upright again. */
    plumb: () => ({
        act: "swing",
        top: 0.8,
        still: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.44, 0.05, 0.26, ["straw", 5], low)
            mesh.box(-0.18, 0.05, -0.05, 0.05, 0.78, 0.05, ["oak", 5], low)
            mesh.beam([-0.2, 0.82, -0.05], [0.05, 0.82, -0.05], 0.05, 0.05, ["oak", 5.6])
            mesh.beam([-0.17, 0.62, -0.05], [-0.02, 0.8, -0.05], 0.035, 0.035, ["oak", 4.6])
            // the mark it is to stand over
            mesh.group(() =>
                mesh
                    .translate(0, 0.052, 0.02)
                    .rotateX(-Math.PI / 2)
                    .ring(0.05, 0.075, 0.006, 12, ["clothRed", 5])
            )
        }),
        moving: meshOf(mesh => {
            mesh.box(0, -0.46, 0, 0.014, 0.46, 0.014, ["clothRed", 5.4])
            mesh.group(() => mesh.translate(0, -0.7, 0).lathe([[0.006, 0], [0.06, 0.13], [0.068, 0.19], [0.03, 0.25]], 9, ["brass", 5], {topPaint: ["brass", 6.6], paints: [["brass", 4], ["brass", 5.4], ["brass", 6.4]]})) // prettier-ignore
        })
    }),
    /** A windmill as high as a hand is long, in no wind. */
    windmill: () => ({
        act: "turn",
        top: 0.6,
        still: meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.27, 0.05, 12, ["grass", 4], {topPaint: ["grass", 5]})
            mesh.cylinder(0, 0.05, -0.08, 0.16, 0.46, 8, ["limewash", 5], {topRadius: 0.11})
            mesh.cylinder(0, 0.51, -0.08, 0.14, 0.17, 8, ["clothRed", 4.6], {topRadius: 0.015})
            mesh.box(0, 0.05, 0.075, 0.08, 0.13, 0.02, ["oakDark", 4], {skip: "back"})
            mesh.box(0, 0.3, 0.055, 0.055, 0.06, 0.02, ["clothBlue", 4], {skip: "back"})
            mesh.beam([0, 0.6, -0.02], [0, 0.6, 0.12], 0.035, 0.035, ["oakDark", 5])
        }),
        moving: meshOf(mesh => {
            for (let at = 0; at < 4; at++)
                mesh.group(() => {
                    mesh.rotateZ((at * Math.PI) / 2)
                    mesh.box(0, 0.02, 0.12, 0.018, 0.34, 0.018, ["oakDark", 5])
                    mesh.box(0.045, 0.09, 0.125, 0.07, 0.25, 0.012, [at ? "paper" : "ochre", 5.6])
                })
            mesh.box(0, -0.03, 0.13, 0.06, 0.06, 0.04, ["clothRed", 5])
        })
    })
}
export const isMotion = name => Object.hasOwn(MOTIONS, name)
