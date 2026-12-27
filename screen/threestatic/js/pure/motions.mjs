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
    })
}
export const isMotion = name => Object.hasOwn(MOTIONS, name)
