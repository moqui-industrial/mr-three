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
// The sign of a house inside it, over its Home: the emblem that hangs before its door in the street (emblems.mjs), and for the houses whose emblem is a
// part of the building itself, gables, a clock or a dovecote, the same in relief on a round plate. About its own middle, 1.3 m across, facing +z.
import {EMBLEMS, drawEmblem} from "./emblems.mjs"
import {plate} from "./marks.mjs"

const flat = {up: [0, 0, 1]}
const [PALE, WARM, DARK] = [["paper", 6], ["brass", 5.8], ["oak", 5]] // prettier-ignore
const bar = (mesh, from, to, wide, paint = PALE) => mesh.beam([...from, 0.11], [...to, 0.11], wide, 0.05, paint, flat)
const slab = (mesh, points, paint = PALE) => mesh.group(() => mesh.translate(0, 0, 0.09).extrude(points, 0.05, paint, {side: [paint[0], paint[1] - 2], skip: "back"})) // prettier-ignore
const block = (mesh, x, y, wide, high, paint = PALE, out = 0.05) => mesh.box(x, y, 0.09 + out / 2, wide, high, out, paint, {skip: "back"}) // prettier-ignore

const RELIEFS = {
    gables(mesh) {
        for (const side of [-1, 1]) {
            slab(mesh, [[side * 0.2 - 0.2, -0.32], [side * 0.2 + 0.2, -0.32], [side * 0.2 + 0.2, 0.06], [side * 0.2, 0.3], [side * 0.2 - 0.2, 0.06]]) // prettier-ignore
            bar(mesh, [side * 0.2 - 0.24, 0.03], [side * 0.2, 0.33], 0.07, ["roofOchre", 5])
            bar(mesh, [side * 0.2, 0.33], [side * 0.2 + 0.24, 0.03], 0.07, ["roofOchre", 5])
        }
        block(mesh, 0, -0.32, 0.16, 0.26, ["clothRed", 4.4], 0.08)
    },
    clock(mesh) {
        mesh.group(() => plate(mesh.translate(0, 0, 0.09), 0.4, 0.04, PALE, {side: ["brass", 3]}))
        for (let at = 0; at < 12; at++) mesh.group(() => mesh.rotateZ((at * Math.PI) / 6).box(0, 0.29, 0.135, at % 3 ? 0.025 : 0.05, 0.075, 0.02, ["ink", 3])) // prettier-ignore
        mesh.beam([0, -0.04, 0.15], [0, 0.26, 0.15], 0.045, 0.02, ["ink", 2], flat)
        mesh.beam([0, 0, 0.155], [0.17, 0.08, 0.155], 0.05, 0.02, ["ink", 2], flat)
    },
    dovecote(mesh) {
        block(mesh, 0, -0.36, 0.44, 0.46)
        slab(mesh, [[-0.32, 0.08], [0.32, 0.08], [0, 0.4]], ["roofSlate", 5]) // prettier-ignore
        for (const [x, y] of [[-0.11, -0.12], [0.11, -0.12], [0, -0.3]]) block(mesh, x, y, 0.11, 0.13, ["ink", 2], 0.06) // prettier-ignore
        block(mesh, 0, -0.18, 0.5, 0.035, DARK, 0.1)
    },
    awning(mesh) {
        for (let at = 0; at < 5; at++) slab(mesh, [[-0.36 + at * 0.144, 0.0], [-0.36 + (at + 1) * 0.144, 0.0], [-0.3 + (at + 1) * 0.12, 0.3], [-0.3 + at * 0.12, 0.3]], at % 2 ? PALE : ["clothRed", 5]) // prettier-ignore
        for (const side of [-1, 1]) block(mesh, side * 0.32, -0.36, 0.05, 0.36, WARM)
        block(mesh, 0, -0.36, 0.6, 0.18, WARM)
    },
    broadsides(mesh) {
        for (const [x, y, role] of [
            [-0.2, -0.3, "paper"],
            [0.06, -0.2, "straw"],
            [0.26, -0.34, "paper"]
        ]) {
            // prettier-ignore
            block(mesh, x, y, 0.26, 0.52, [role, 6], 0.04)
            for (const row of [0.36, 0.27, 0.18]) block(mesh, x, y + row, 0.17, 0.035, ["ink", 4], 0.06)
        }
    },
    ladder(mesh) {
        for (const side of [-1, 1]) bar(mesh, [side * 0.12 - 0.14, -0.4], [side * 0.12 + 0.06, 0.4], 0.055)
        for (let at = 0; at < 5; at++) bar(mesh, [-0.23 + at * 0.045, -0.28 + at * 0.14], [0.01 + at * 0.045, -0.28 + at * 0.14], 0.045) // prettier-ignore
        bar(mesh, [0.28, -0.36], [0.28, 0.16], 0.055, WARM)
        block(mesh, 0.28, 0.14, 0.26, 0.17, DARK, 0.09)
    },
    table(mesh) {
        block(mesh, 0, -0.1, 0.78, 0.08, WARM, 0.08)
        for (const side of [-1, 1]) block(mesh, side * 0.3, -0.36, 0.07, 0.28, WARM)
        slab(mesh, [[-0.17, -0.02], [0.17, -0.02], [0.13, 0.17], [-0.13, 0.17]], ["roofOchre", 5]) // prettier-ignore
        for (const x of [-0.07, 0.07]) bar(mesh, [x, 0.23], [x + 0.03, 0.38], 0.03)
    },
    anvil(mesh) {
        slab(mesh, [[-0.36, 0.2], [-0.4, 0.1], [-0.12, 0.02], [-0.1, -0.16], [-0.24, -0.3], [0.24, -0.3], [0.1, -0.16], [0.12, 0.02], [0.34, 0.04], [0.34, 0.2]], ["iron", 6]) // prettier-ignore
    },
    frame(mesh) {
        for (const side of [-1, 1]) {
            block(mesh, side * 0.3, -0.24, 0.06, 0.54, WARM)
            bar(mesh, [side * 0.02, 0], [side * 0.26, 0], 0.025)
        }
        for (const y of [-0.3, 0.26]) block(mesh, 0, y, 0.66, 0.06, WARM)
        for (const side of [-1, 1]) bar(mesh, [0, side * 0.03], [0, side * 0.24], 0.025)
        mesh.group(() => mesh.translate(0, 0, 0.1).ring(0.08, 0.12, 0.04, 14, ["clothRed", 5], {skip: "back"}))
    },
    key(mesh) {
        mesh.group(() => mesh.translate(0, 0.22, 0.09).ring(0.09, 0.17, 0.05, 14, WARM, {skip: "back"}))
        block(mesh, 0, -0.4, 0.075, 0.48, WARM)
        for (const [y, wide] of [[-0.38, 0.2], [-0.25, 0.15]]) block(mesh, wide / 2, y, wide, 0.075, WARM) // prettier-ignore
    },
    governor(mesh) {
        block(mesh, 0, -0.38, 0.055, 0.72)
        block(mesh, 0, -0.4, 0.34, 0.08, WARM)
        for (const side of [-1, 1]) {
            bar(mesh, [0, 0.3], [side * 0.28, -0.02], 0.045)
            bar(mesh, [0, -0.16], [side * 0.16, 0.1], 0.035)
            mesh.group(() =>
                plate(mesh.translate(side * 0.3, -0.08, 0.09), 0.12, 0.08, ["roofOchre", 5.6], {side: ["roofOchre", 3]})
            )
        }
    },
    frames(mesh) {
        for (const [x, y, wide, high] of [
            [-0.24, -0.18, 0.26, 0.34],
            [0.08, -0.26, 0.3, 0.52],
            [0.36, -0.12, 0.2, 0.24]
        ]) {
            // prettier-ignore
            block(mesh, x, y, wide, high, WARM)
            block(mesh, x, y + 0.045, wide - 0.09, high - 0.09, ["water", 5], 0.06)
        }
    },
    plumb(mesh) {
        for (const side of [-1, 1]) bar(mesh, [side * 0.34, -0.34], [0, 0.36], 0.07, WARM)
        bar(mesh, [-0.22, -0.1], [0.22, -0.1], 0.055, WARM)
        bar(mesh, [0, 0.3], [0, -0.16], 0.02)
        slab(mesh, [[-0.06, -0.16], [0, -0.36], [0.06, -0.16]], ["iron", 6.4]) // prettier-ignore
    }
}
export const isSign = name => EMBLEMS.includes(name) || Object.hasOwn(RELIEFS, name)

/** The sign of a house by the name of its emblem. */
export function drawSign(mesh, name) {
    if (!Object.hasOwn(RELIEFS, name)) return drawEmblem(mesh, name)
    plate(mesh, 0.62, 0.05, ["brass", 5], {sides: 22, side: ["brass", 3]})
    mesh.group(() => plate(mesh.translate(0, 0, 0.05), 0.56, 0.03, ["ink", 4.4], {sides: 22}))
    return RELIEFS[name](mesh)
}
