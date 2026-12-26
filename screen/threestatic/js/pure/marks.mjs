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
// The marks every reading in a room shares, whatever it looks like: the round seal of a zero, the notched tag of what is late, the striped
// sleeve with a clock of an old reading, the laced cover of one that is withheld, and the folded trestle with a wrench of one that failed. The
// last three belong to the reading and never to the business. Each leans back, since a room is seen from above.
import {drawBasket} from "./street.mjs"

/** How far what is to be read leans back toward the view, in radians. */
export const LEAN = 0.62
const flat = {up: [0, 0, 1]}

/** Draws at a place, leaning back. */
export const leaning = (mesh, [x, y, z], draw, lean = LEAN) =>
    mesh.group(() => {
        mesh.translate(x, y, z).rotateX(-lean)
        draw()
    })
/** A round plate facing +z about the origin. */
export function plate(mesh, radius, depth, paint, {sides = 14, side = paint} = {}) {
    const rim = Array.from({length: sides}, (_, at) => {
        const angle = ((at + 0.5) * 2 * Math.PI) / sides
        return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    })
    mesh.extrude(rim, depth, paint, {side, skip: "back"})
}
/** A sheet of paper lying or standing in the plane that faces +z, with lines of writing; `lines` says how long each is, 0 to 1. */
export function sheet(
    mesh,
    wide,
    high,
    {role = "paper", shade = 5.6, lines = [0.9, 0.7, 0.82], ink = ["ink", 5], rule = null, thick = 0.02} = {}
) {
    mesh.box(0, 0, 0, wide, high, thick, [role, shade], {faces: {left: [role, shade - 1.6], right: [role, shade - 1.6]}})
    const [left, step] = [-wide * 0.38, (high * 0.72) / Math.max(3, lines.length)]
    lines.forEach((long, at) => {
        const y = high * 0.86 - at * step
        mesh.panel(left, left + wide * 0.76 * long, y - step * 0.3, y, thick / 2 + 0.006, ink)
    })
    if (rule) mesh.panel(wide * 0.26, wide * 0.29, high * 0.04, high * 0.96, thick / 2 + 0.008, rule)
}

/** Nothing waits: a small round seal with an empty ring. */
export const zeroSeal = (mesh, at, size = 0.17) =>
    leaning(mesh, at, () => {
        mesh.translate(0, size, 0)
        plate(mesh, size, 0.04, ["paper", 5.6], {side: ["oak", 4]})
        mesh.group(() => mesh.translate(0, 0, 0.04).ring(size * 0.44, size * 0.68, 0.02, 14, ["riverGreen", 3.4], {skip: "back"}))
    })

/** What is late: a square red tag on a hook, with a notch for each step of how many. */
export const lateTag = (mesh, [x, y, z], steps = 1, size = 0.34) => {
    mesh.beam([x, 0, z - 0.02], [x, y + 0.08, z - 0.02], 0.05, 0.05, ["iron", 4], {skip: "bottom"})
    leaning(mesh, [x, y, z], () => {
        const half = size / 2,
            notches = []
        // the notches are cut into its right side, from the top down
        for (let at = 0; at < Math.min(3, steps); at++) {
            const top = -size * (0.16 + at * 0.29)
            notches.push([half, top], [half * 0.45, top - size * 0.09], [half, top - size * 0.18])
        }
        const edge = [[-half, 0], [-half, -size], [half, -size], ...notches.reverse(), [half, 0]] // prettier-ignore
        mesh.group(() => mesh.translate(0, 0, 0.02).extrude(edge, 0.05, ["clothRed", 5], {side: ["clothRed", 2.6]}))
        mesh.at(-half * 0.3, -size * 0.2, 0.07, 0, () => mesh.ring(0.025, 0.055, 0.02, 8, ["brass", 6], {skip: "back"}))
    })
}

/** An old reading: a striped sleeve about the foot of what it was, and a small clock on it. */
export function clockSleeve(mesh, [wide, high, deep]) {
    const [w, d, h] = [wide + 0.12, deep + 0.12, Math.min(0.42, Math.max(0.2, high * 0.42))],
        stripes = Math.max(4, Math.round(w / 0.16)),
        sides = Math.max(3, Math.round(d / 0.16))
    for (const [turn, long, out, count] of [
        [0, w, d / 2, stripes],
        [Math.PI, w, d / 2, stripes],
        [Math.PI / 2, d, w / 2, sides],
        [-Math.PI / 2, d, w / 2, sides]
    ])
        mesh.at(0, 0, 0, turn, () => {
            for (let at = 0; at < count; at++) {
                const [from, to] = [-long / 2 + (long * at) / count, -long / 2 + (long * (at + 1)) / count]
                const paint = at % 2 ? ["limewash", 4] : ["roofSlate", 4.4]
                mesh.face([[from, 0, out], [to, 0, out], [to, h, out - 0.03], [from, h, out - 0.03]], paint) // prettier-ignore
                mesh.face([[to, 0, out - 0.03], [from, 0, out - 0.03], [from, h, out - 0.05], [to, h, out - 0.05]], [paint[0], 2]) // prettier-ignore
            }
        })
    leaning(mesh, [0, h * 0.5, d / 2 + 0.02], () => {
        mesh.translate(0, 0.15, 0.02)
        plate(mesh, 0.2, 0.05, ["brass", 5], {side: ["brass", 3]})
        mesh.translate(0, 0, 0.05)
        plate(mesh, 0.155, 0.01, ["paper", 6])
        mesh.beam([0, 0, 0.02], [0, 0.11, 0.02], 0.035, 0.012, ["ink", 3], flat)
        mesh.beam([0, 0, 0.022], [0.08, -0.04, 0.022], 0.035, 0.012, ["ink", 3], flat)
    })
}

/** A reading this person may not have: its place under a cover that is laced shut. */
export function lacedCover(mesh, [wide, high, deep]) {
    const [w, d] = [wide / 2 + 0.05, deep / 2 + 0.05],
        top = Math.max(0.3, high)
    const ring = (y, inX, inZ, wave) =>
        Array.from({length: 16}, (_, at) => {
            // a rounded square, whose hem stands out in folds
            const angle = (at / 16) * 2 * Math.PI + Math.PI / 16,
                [sin, cos] = [Math.sin(angle), Math.cos(angle)],
                square = 1 / Math.max(Math.abs(sin), Math.abs(cos)),
                out = Math.min(square, 1.22) + (at % 2 ? wave : -wave)
            return [sin * out * (w - inX), y, cos * out * (d - inZ)]
        })
    mesh.loft([ring(0, -0.03, -0.03, 0.05), ring(top * 0.55, 0.02, 0.02, 0.03), ring(top * 0.9, 0.1, 0.1, 0.01), ring(top, 0.22, 0.2, 0)], ["clothBlue", 4], {
        paints: [["clothBlue", 3.4], ["clothBlue", 4.4], ["clothBlue", 5.4]], topPaint: ["clothBlue", 6]
    }) // prettier-ignore
    // the lace goes to and fro over the front
    const z = d + 0.05
    for (let at = 0; at < 3; at++) {
        const [low, up] = [top * (0.12 + at * 0.22), top * (0.32 + at * 0.22)]
        for (const way of [-1, 1])
            mesh.beam([way * 0.12, low, z], [-way * 0.12, up, z - 0.03], 0.035, 0.03, ["straw", 6], {skip: "back"})
    }
    mesh.box(0, top * 0.72, z - 0.05, 0.12, 0.1, 0.08, ["straw", 6])
}

/** A reading that failed: the folded trestle with its wrench, as at a door in the street, as large as what it stands for allows. */
export function trestle(mesh, [wide, high]) {
    const size = Math.min(0.95, Math.max(0.6, Math.min(wide, high) * 1.05))
    mesh.group(() => {
        mesh.scale(size)
        drawBasket(mesh, {failed: true})
    })
}
