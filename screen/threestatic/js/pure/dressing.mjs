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
// What hangs on the walls of the rooms and lies about in nobody's way, by the name a layout gives it in `piece`. On a wall it is drawn in the
// wall's frame about its own place: x along the wall, y up, z into the room. A lamp is fitting.mjs'.
import {drawSign} from "./house-signs.mjs"
import {bookRow, flat, low, piece, plate, sheet, wallLamp} from "./fitting.mjs"
import {dialOnWall} from "./dial.mjs"
import {DIAL} from "./palette.mjs"
import {HALL_HANGS} from "./fittings-venues.mjs"
import {dial} from "./props.mjs"

const HANGS = {
    ...HALL_HANGS,
    /** The middle of its sill is its place. Its panes are drawn apart (part "sky"), since they are bright by day and dark in the evening. */
    window(mesh, {size: [wide, high] = [1, 1.1]}, {part}) {
        const [half, edge] = [wide / 2, 0.12]
        if (part === "sky") {
            mesh.panel(-half, half, 0, high, 0.03, ["foam", 6])
            return
        }
        for (const side of [-1, 1])
            mesh.box(side * (half + edge / 2), -edge, 0.06, edge, high + 2 * edge, 0.12, ["oak", 5.6], {skip: "back"})
        mesh.box(0, high, 0.06, wide, edge, 0.12, ["oak", 6], {skip: "back"})
        mesh.box(0, -edge, 0.12, wide + 2 * edge + 0.1, edge, 0.24, ["oak", 6], {skip: "back"})
        mesh.box(0, 0, 0.055, 0.06, high, 0.05, ["limewash", 5], {skip: "back"})
        mesh.box(0, high / 2 - 0.03, 0.055, wide, 0.06, 0.05, ["limewash", 5], {skip: "back"})
    },
    /** Black shutters stand open beside a window. */
    shutters(mesh, {size: [wide, high] = [1, 1.1]}) {
        for (const side of [-1, 1])
            mesh.at(side * (wide / 2 + 0.42), 0, 0, 0, () => {
                mesh.box(0, -0.04, 0.05, 0.5, high + 0.08, 0.05, ["charcoal", 4.6], {skip: "back"})
                for (let slat = 0; slat < 5; slat++) mesh.box(0, 0.06 + (slat * (high - 0.1)) / 5, 0.085, 0.38, high / 5 - 0.09, 0.03, ["charcoal", 5.6], {skip: "back"}) // prettier-ignore
            })
    },
    /** The two leaves of the loading door, shut, with a line of light between them. */
    gates(mesh, {size: [wide, high] = [3, 2.2]}, {random}) {
        for (const side of [-1, 1]) {
            const [from, to] = side < 0 ? [-wide / 2, -0.03] : [0.03, wide / 2]
            mesh.planks(from, to, 0, high, 0.05, 6, ["riverGreen", 4.2], random)
            for (const y of [0.16, high - 0.34]) mesh.box((from + to) / 2, y, 0.08, to - from - 0.06, 0.18, 0.07, ["riverGreen", 5.4], {skip: "back"}) // prettier-ignore
            mesh.beam([side < 0 ? from + 0.1 : to - 0.1, 0.3, 0.07], [side * 0.14, high - 0.34, 0.07], 0.16, 0.05, ["riverGreen", 5.2], {up: [0, 0, 1], skip: "back top bottom"}) // prettier-ignore
            for (const y of [0.24, high - 0.26])
                mesh.box(side * (wide / 2 - 0.2), y, 0.13, 0.5, 0.07, 0.04, ["iron", 4], {skip: "back"})
        }
        mesh.panel(-0.03, 0.03, 0, high, 0.04, ["foam", 7])
        mesh.box(0, high, 0.08, wide + 0.3, 0.16, 0.16, ["oak", 4], {skip: "back"})
        mesh.box(0, high * 0.48, 0.13, 1.1, 0.12, 0.09, ["oak", 6], {skip: "back"})
        for (const x of [-0.42, 0.42]) mesh.box(x, high * 0.48 - 0.05, 0.12, 0.1, 0.24, 0.12, ["iron", 4], {skip: "back"})
    },
    picture(mesh, {size = 1, look = 0}, {kit}) {
        piece(mesh, kit, "picture", [0, 0, 0.08], 0, size)
        mesh.group(() => {
            mesh.scale(size).translate(0, 0.46, 0.13)
            // a hill with a mill on it, a ship, or an old face
            const sky = [["foam", 5], ["straw", 6], ["oakDark", 3]][look] // prettier-ignore
            mesh.panel(-0.27, 0.27, -0.34, 0.34, 0.01, sky)
            if (look === 0) {
                mesh.face([[-0.27, -0.34, 0.016], [0.27, -0.34, 0.016], [0.27, -0.02, 0.016], [0.02, 0.1, 0.016], [-0.27, -0.1, 0.016]], ["leaf", 5]) // prettier-ignore
                mesh.panel(0, 0.09, 0.06, 0.2, 0.02, ["limewash", 6])
            } else if (look === 1) {
                mesh.panel(-0.27, 0.27, -0.34, -0.08, 0.016, ["water", 4])
                mesh.face([[-0.16, -0.06, 0.02], [-0.1, -0.15, 0.02], [0.12, -0.15, 0.02], [0.18, -0.06, 0.02]], ["oakDark", 3]) // prettier-ignore
                mesh.face([[-0.02, -0.04, 0.02], [0.15, -0.04, 0.02], [-0.02, 0.24, 0.02]], ["paper", 6]) // prettier-ignore
            } else {
                mesh.panel(-0.15, 0.15, -0.34, -0.1, 0.016, ["doorBlue", 3])
                mesh.panel(-0.085, 0.085, -0.1, 0.12, 0.018, ["skinLight", 4])
                mesh.panel(-0.11, 0.11, 0.08, 0.2, 0.022, ["limewash", 6])
            }
        })
    },
    shelf(mesh, {count = 6, first = 0}, {kit}) {
        piece(mesh, kit, "wall-shelf", [0, 0, 0.2])
        // plain books of this room, which open nothing: they lie and lean where the real ones stand upright on their stations
        mesh.group(() => bookRow(mesh.translate(-0.12, 0.12, 0.18).scale(0.92), 1.1, count, first))
    },
    /** A coil of rope on a peg. */
    coil(mesh) {
        mesh.beam([0, 0.3, 0], [0, 0.34, 0.2], 0.06, 0.06, ["oakDark", 5])
        for (const [radius, z] of [[0.24, 0.05], [0.27, 0.1]]) mesh.group(() => mesh.translate(0, 0.08, z).ring(radius - 0.055, radius + 0.02, 0.05, 12, ["straw", 5])) // prettier-ignore
        mesh.beam([0.2, -0.02, 0.12], [0.12, -0.42, 0.1], 0.05, 0.05, ["straw", 5])
    },
    hooks(mesh) {
        mesh.box(0, 0, 0.03, 1.3, 0.13, 0.06, ["oakDark", 5], {skip: "back"})
        for (const [at, x] of [-0.48, -0.16, 0.16, 0.48].entries()) {
            mesh.beam([x, 0.05, 0.05], [x, 0.09, 0.16], 0.045, 0.045, ["brass", 5])
            if (at === 0) mesh.box(x, -0.62, 0.13, 0.34, 0.68, 0.1, ["clothBlue", 4], {taper: [0.06, 0.02]})
            if (at === 1) mesh.group(() => mesh.translate(x, -0.02, 0.12).rotateX(0.25).lathe([[0.2, -0.05], [0.19, -0.02], [0.11, 0.0], [0.1, 0.11]], 10, ["straw", 4.6], {bottom: true})) // prettier-ignore
            if (at === 3) mesh.box(x, -0.4, 0.12, 0.24, 0.46, 0.05, ["limewash", 5], {taper: [0.07, 0.01]})
        }
    },
    /** Tongs, hammers and a file on their board. */
    tools(mesh) {
        mesh.box(0, 0, 0.03, 1.7, 0.95, 0.05, ["oakDark", 4], {skip: "back"})
        mesh.box(0, 0.78, 0.07, 1.6, 0.06, 0.07, ["oak", 6], {skip: "back"})
        const hammer = (x, long, wide) => {
            mesh.box(x, 0.8 - long, 0.12, 0.05, long, 0.05, ["straw", 5])
            mesh.box(x, 0.74, 0.12, wide, 0.13, 0.12, ["iron", 6])
        }
        hammer(-0.62, 0.62, 0.26)
        hammer(-0.28, 0.5, 0.2)
        for (const side of [-1, 1]) {
            mesh.beam([0.08 + side * 0.03, 0.8, 0.11], [0.08 - side * 0.07, 0.36, 0.11], 0.04, 0.035, ["iron", 5.6], flat)
            mesh.beam([0.08 - side * 0.07, 0.36, 0.11], [0.08 + side * 0.02, 0.16, 0.11], 0.04, 0.035, ["iron", 5.6], flat)
        }
        mesh.box(0.42, 0.24, 0.1, 0.07, 0.56, 0.03, ["iron", 6.4]).box(0.42, 0.7, 0.1, 0.06, 0.16, 0.05, ["oak", 5])
        mesh.group(() => mesh.translate(0.68, 0.62, 0.09).ring(0.1, 0.15, 0.05, 10, ["iron", 6], {from: -1, to: 4.1}))
    },
    /** The trade's own sign, as it hangs over its door in the street. */
    emblem(mesh, {emblem = "coin", size = 1}) {
        mesh.group(() => drawSign(mesh.translate(0, 0, 0.05).scale(size), emblem))
    },
    /** Drawings pinned up beside each other. */
    drawings(mesh, _, {random}) {
        for (const [
            x,
            y,
            wide,
            high,
            role
        ] of [[-0.62, 0.02, 0.62, 0.84, "paper"], [0.06, 0.12, 0.54, 0.7, "foam"], [0.68, 0, 0.5, 0.8, "paper"]]) // prettier-ignore
            mesh.at(x, y, 0.04, 0, () => {
                mesh.rotateZ(random.around(0, 0.05))
                sheet(mesh, wide, high, {role, shade: 5.6, lines: []})
                // a plan of a gate, in a few lines
                const ink = ["doorBlue", 4]
                for (const part of [0.22, 0.5, 0.78]) mesh.panel(-wide * 0.36, wide * 0.36, high * part - 0.012, high * part + 0.012, 0.018, ink) // prettier-ignore
                for (const part of [-0.36, 0, 0.36]) mesh.panel(wide * part - 0.012, wide * part + 0.012, high * 0.22, high * 0.78, 0.018, ink) // prettier-ignore
                mesh.box(0, high - 0.05, 0.02, 0.05, 0.05, 0.03, ["clothRed", 5], {skip: "back"})
            })
    },
    /** Three dials on a plate, each with its hand elsewhere. */
    gauges(mesh) {
        mesh.box(0, 0, 0.03, 1.6, 0.6, 0.06, ["iron", 4], {skip: "back", chamfer: 0.02})
        for (const [at, x] of [-0.52, 0, 0.52].entries())
            mesh.group(() => dial(mesh.translate(x, 0.3, 0.06), at === 1 ? 0.25 : 0.19, {hand: [-0.9, 0.4, 1.3][at]}))
    },
    /** Pipes along the wall, with a wheel to close them. */
    pipes(mesh) {
        for (const [y, radius] of [[0.1, 0.055], [0.36, 0.04]]) mesh.beam([-0.9, y, 0.12], [0.9, y, 0.12], radius * 2, radius * 2, ["brass", 4.4], flat) // prettier-ignore
        for (const x of [-0.8, 0.8]) mesh.box(x, 0, 0.09, 0.1, 0.5, 0.18, ["iron", 4], {skip: "back"})
        mesh.beam([0.3, 0.1, 0.12], [0.3, 0.75, 0.12], 0.07, 0.07, ["brass", 4.4], flat)
        mesh.group(() => mesh.translate(-0.2, 0.36, 0.2).ring(0.12, 0.17, 0.04, 12, ["clothRed", 5]))
        for (const turn of [0.4, 0.4 + Math.PI / 2]) mesh.group(() => mesh.translate(-0.2, 0.36, 0.22).rotateZ(turn).box(-0.0, -0.14, 0, 0.035, 0.28, 0.03, ["clothRed", 4.4])) // prettier-ignore
    },
    /** A clock in its case; what it shows is no time. */
    clock(mesh) {
        mesh.box(0, -0.42, 0.09, 0.4, 1.0, 0.18, ["oakDark", 5], {skip: "back", chamfer: 0.03})
        mesh.gable(0, 0.58, 0.09, 0.5, 0.16, 0.22, ["oakDark", 5.8])
        mesh.group(() => {
            mesh.translate(0, 0.34, 0.18)
            plate(mesh, 0.16, 0.03, ["brass", 5])
            mesh.translate(0, 0, 0.03)
            plate(mesh, 0.13, 0.008, DIAL)
            mesh.beam([0, 0, 0.012], [0, 0.1, 0.012], 0.02, 0.008, ["ink", 2], flat)
            mesh.beam([0, 0, 0.012], [0.07, 0.03, 0.012], 0.02, 0.008, ["ink", 2], flat)
        })
        mesh.box(0, -0.34, 0.185, 0.2, 0.42, 0.012, ["foam", 3], {skip: "back"})
        mesh.group(() => plate(mesh.translate(0.03, -0.22, 0.195), 0.06, 0.02, ["brass", 6]))
    },
    banner(mesh, {role = "clothRed"}) {
        mesh.beam([-0.42, 1.2, 0.1], [0.42, 1.2, 0.1], 0.05, 0.05, ["brass", 5], flat)
        mesh.group(() => mesh.translate(0, 0, 0.07).extrude([[-0.34, 0.16], [0, 0], [0.34, 0.16], [0.34, 1.2], [-0.34, 1.2]], 0.04, [role, 4.4], {side: [role, 3], skip: "back"})) // prettier-ignore
        mesh.group(() => mesh.translate(0, 0.68, 0.112).ring(0.12, 0.18, 0.012, 14, ["brass", 5.6], {skip: "back"}))
    },
    /** The glass dial of a tower clock, size its radius, about its middle: as high as it needs, it rises over the wall. Its glass and its hands are
     *  the stage's (room-stage.mjs). */
    dial: (mesh, {size = 3}) => dialOnWall(mesh, size),
    /** A shaft along the wall with its wheels, and the belts that go down from them. */
    shaft(mesh) {
        for (const x of [-0.82, 0.82]) {
            mesh.box(x, 0.32, 0.03, 0.2, 0.5, 0.06, ["iron", 3.8], {skip: "back"})
            mesh.box(x, 0.46, 0.13, 0.11, 0.15, 0.24, ["iron", 4.6], {skip: "back"})
        }
        mesh.beam([-0.95, 0.54, 0.2], [0.95, 0.54, 0.2], 0.07, 0.07, ["iron", 6], flat)
        // a wheel is a drum across the shaft, and its belt lies round it
        for (const [x, radius, wide] of [
            [-0.42, 0.24, 0.13],
            [0.1, 0.16, 0.15],
            [0.5, 0.21, 0.11]
        ]) {
            mesh.group(() => mesh.translate(x - wide / 2, 0.54, 0.24).rotateZ(-Math.PI / 2).cylinder(0, 0, 0, radius, wide, 14, ["oak", 5.4], {bottom: true, topPaint: ["oak", 6.2]})) // prettier-ignore
            for (const side of [-1, 1]) mesh.box(x, -0.62, 0.24 + side * (radius - 0.01), wide * 0.6, 1.16, 0.018, ["bark", 3.6])
        }
    },
    /** A ladder on two pegs. */
    ladder(mesh) {
        for (const x of [-0.7, 0.7]) mesh.beam([x, 0.1, 0], [x, 0.14, 0.2], 0.06, 0.06, ["oakDark", 5])
        for (const y of [0.16, 0.5]) mesh.beam([-1.05, y, 0.12], [1.05, y + 0.02, 0.12], 0.075, 0.06, ["straw", 4.4], flat)
        for (let at = 0; at < 7; at++) mesh.box(-0.9 + at * 0.3, 0.17, 0.12, 0.045, 0.36, 0.045, ["straw", 5.6])
        // one rung is newer than the others
        mesh.box(0.3, 0.17, 0.12, 0.055, 0.37, 0.055, ["clothRed", 5.4])
    },
    /** Pans of copper on a rail, from the widest to the least. */
    pots(mesh) {
        mesh.box(0, 0.5, 0.04, 1.6, 0.09, 0.08, ["oakDark", 5], {skip: "back"})
        mesh.beam([-0.78, 0.44, 0.13], [0.78, 0.44, 0.13], 0.03, 0.03, ["iron", 5.4], flat)
        for (const [x, radius, role] of [
            [-0.58, 0.19, "roofOchre"],
            [-0.16, 0.16, "roofOchre"],
            [0.2, 0.13, "iron"],
            [0.5, 0.11, "roofOchre"]
        ]) {
            // prettier-ignore
            mesh.beam([x, 0.46, 0.14], [x, 0.18, 0.12], 0.04, 0.02, ["iron", 5], flat)
            mesh.group(() => {
                mesh.translate(x, 0.2 - radius, 0.05)
                plate(mesh, radius, 0.09, [role, 5.6], {side: [role, 4]})
                mesh.translate(0, 0, 0.09)
                plate(mesh, radius * 0.78, 0.006, [role, 6.6])
            })
        }
        // a ladle
        mesh.box(0.7, 0.06, 0.13, 0.025, 0.4, 0.02, ["iron", 6])
        mesh.group(() => plate(mesh.translate(0.7, 0.03, 0.11), 0.055, 0.05, ["iron", 6]))
    },
    /** Keys on their hooks, in rows, and a hook that has none. */
    keyboard(mesh) {
        mesh.box(0, 0, 0.03, 1.2, 0.86, 0.06, ["oakDark", 5], {skip: "back", chamfer: 0.02})
        mesh.box(0, 0.05, 0.062, 1.08, 0.76, 0.01, ["clothRed", 4.6], {skip: "back"})
        for (let at = 0; at < 10; at++) {
            const [x, y] = [-0.44 + (at % 5) * 0.22, at < 5 ? 0.7 : 0.33]
            mesh.box(x, y, 0.09, 0.03, 0.03, 0.05, ["brass", 5], {skip: "back"})
            if (at === 7) continue
            const long = 0.17 - (at % 3) * 0.025
            mesh.group(() => mesh.translate(x, y - 0.015, 0.09).ring(0.022, 0.046, 0.018, 8, ["brass", 6], {skip: "back"}))
            mesh.box(x, y - 0.06 - long, 0.1, 0.022, long, 0.018, ["brass", 5.6], {skip: "back"})
            mesh.box(x + 0.032, y - 0.055 - long, 0.1, 0.05, 0.035, 0.018, ["brass", 5.6], {skip: "back"})
        }
    },
    /** Gilt frames of three sizes: a shore, a face and one that holds nothing yet. */
    frames(mesh) {
        for (const [at, [x, y, wide, high]] of [
            [-0.56, 0, 0.78, 0.86],
            [0.17, 0.3, 0.5, 0.6],
            [0.72, 0.02, 0.4, 0.5]
        ].entries())
            mesh.at(x, y, 0, 0, () => {
                mesh.box(0, 0, 0.05, wide, high, 0.1, ["brass", 5], {skip: "back", chamfer: 0.03})
                const [w, h] = [wide / 2 - 0.08, high - 0.08]
                if (at === 0) {
                    mesh.panel(-w, w, 0.08, h, 0.105, ["foam", 5])
                    mesh.panel(-w, w, 0.08, h * 0.42, 0.11, ["water", 4])
                    mesh.face([[-w, 0.08, 0.115], [w * 0.7, 0.08, 0.115], [-w * 0.1, h * 0.3, 0.115], [-w, h * 0.34, 0.115]], ["straw", 5]) // prettier-ignore
                    mesh.face([[0.05, h * 0.42, 0.115], [0.21, h * 0.42, 0.115], [0.05, h * 0.78, 0.115]], ["paper", 6.4]) // prettier-ignore
                } else if (at === 1) {
                    mesh.panel(-w, w, 0.08, h, 0.105, ["oakDark", 3])
                    mesh.panel(-w * 0.75, w * 0.75, 0.08, h * 0.42, 0.11, ["clothRed", 4])
                    mesh.panel(-w * 0.4, w * 0.4, h * 0.42, h * 0.8, 0.112, ["skinMid", 5])
                    mesh.panel(-w * 0.5, w * 0.5, h * 0.7, h * 0.92, 0.116, ["hairDark", 4])
                } else mesh.panel(-w, w, 0.08, h, 0.105, ["paper", 4])
            })
    },
    /** A rule, a set square and a pair of dividers on their pegs. */
    rules(mesh) {
        mesh.box(-0.05, 0.62, 0.05, 1.5, 0.08, 0.05, ["straw", 5.6], {skip: "back"})
        for (let at = 0; at < 14; at++)
            mesh.panel(-0.74 + at * 0.1, -0.73 + at * 0.1, 0.62, at % 5 ? 0.65 : 0.68, 0.077, ["ink", 3])
        for (const x of [-0.7, 0.6]) mesh.box(x, 0.64, 0.05, 0.035, 0.035, 0.1, ["brass", 6], {skip: "back"})
        const wood = ["oak", 5.6]
        mesh.box(-0.62, 0, 0.05, 0.06, 0.5, 0.035, wood, {skip: "back"})
        mesh.box(-0.4, 0, 0.05, 0.42, 0.06, 0.035, wood, {skip: "back"})
        mesh.beam([-0.61, 0.49, 0.05], [-0.18, 0.04, 0.05], 0.06, 0.035, wood, flat)
        for (const side of [-1, 1]) mesh.beam([0.3, 0.5, 0.06], [0.3 + side * 0.17, 0.02, 0.06], 0.035, 0.03, ["brass", 5.6], flat) // prettier-ignore
        mesh.group(() => plate(mesh.translate(0.3, 0.5, 0.05), 0.045, 0.04, ["brass", 6.4]))
    },
    /** A street of small fronts on a board, each of another paint. */
    houses(mesh) {
        mesh.box(0, 0, 0.14, 1.6, 0.05, 0.28, ["oakDark", 5], {skip: "back"})
        for (const [at, [role, high, roof]] of [
            ["ochre", 0.4, "clothRed"],
            ["foam", 0.54, "doorBlue"],
            ["clothRed", 0.34, "riverGreen"],
            ["limewash", 0.48, "roofOchre"],
            ["grass", 0.42, "clothRed"]
        ].entries()) {
            // prettier-ignore
            const x = -0.62 + at * 0.31
            mesh.box(x, 0.05, 0.12, 0.26, high, 0.18, [role, 5], {skip: "back bottom"})
            mesh.at(x, 0.05 + high, 0.12, at % 2 ? 0 : Math.PI / 2, () => at % 2 ? mesh.gable(0, 0, 0, 0.29, 0.14, 0.2, [roof, 5]) : mesh.gable(0, 0, 0, 0.2, 0.19, 0.29, [roof, 5], {ends: [role, 5]})) // prettier-ignore
            mesh.panel(x - 0.03, x + 0.03, 0.05, 0.17, 0.214, ["oakDark", 4])
            for (const side of [-0.065, 0.065]) mesh.panel(x + side - 0.028, x + side + 0.028, high * 0.72, high * 0.72 + 0.075, 0.214, ["glass", 0]) // prettier-ignore
        }
    },
    /** Two charts of the night sky: a figure of stars on each, with the lines between them. */
    stars(mesh) {
        const charts = [
            [-0.5, 0.5, [[-0.28, -0.12], [-0.1, 0.04], [0.06, -0.04], [0.24, 0.1], [0.2, 0.3], [-0.02, 0.26]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1]]],
            [0.55, 0.4, [[-0.2, 0.2], [-0.04, 0.08], [0.02, -0.1], [0.2, -0.2], [0.16, 0.16]], [[0, 1], [1, 2], [2, 3], [1, 4]]]
        ] // prettier-ignore
        for (const [x, radius, stars, lines] of charts)
            mesh.group(() => {
                mesh.translate(x, 0.5, 0.03)
                plate(mesh, radius, 0.05, ["brass", 5.4])
                mesh.translate(0, 0, 0.05)
                plate(mesh, radius - 0.05, 0.01, ["doorBlue", 3.4])
                mesh.group(() => mesh.ring(radius * 0.62, radius * 0.64, 0.014, 24, ["foam", 3.4], {skip: "back"}))
                for (const [from, to] of lines) mesh.beam([...stars[from], 0.014], [...stars[to], 0.014], 0.012, 0.006, ["foam", 5], flat) // prettier-ignore
                for (const [at, [sx, sy]] of stars.entries()) mesh.group(() => plate(mesh.translate(sx, sy, 0.014), at % 3 ? 0.03 : 0.045, 0.014, ["paper", 6])) // prettier-ignore
            })
    }
}
export const canHang = name => name === "lamp" || Object.hasOwn(HANGS, name)

/** How wide each piece is that hangs on a wall, with its frame. */
const WIDTHS = {picture: 0.8, shelf: 1.5, banner: 0.8, hooks: 1.3, coil: 0.6, tools: 1.7, drawings: 1.9, gauges: 1.6, pipes: 1.8, clock: 0.5, lamp: 0.4, emblem: 1.3, shaft: 1.95, ladder: 2.1, pots: 1.6, keyboard: 1.2, frames: 1.9, rules: 1.6, houses: 1.6, stars: 2, hammerbeam: 0.5, gable: 0} // prettier-ignore
/** What has panes, which are drawn apart. */
export const GLAZED = ["window", "lancet", "gable"]
export const wideOf = ({piece, size}) =>
    piece === "lancet"
        ? (size ? size[0] : 1.6) + 0.5
        : piece === "window"
          ? (size ? size[0] : 1) + 0.25
          : piece === "dial"
            ? (size || 3) * 2.5
            : WIDTHS[piece] || 1

/** Draws what hangs on a wall. part: "wall", or "sky" for the panes alone; theme: whose pieces they are (theme.mjs), or none for those here. */
export function hang(mesh, thing, {theme = null, ...how}) {
    if (how.part === "sky" && !GLAZED.includes(thing.piece)) return
    const name = `wall/${thing.piece}`
    if (theme) theme.draw("piece", [name], mesh, thing, how)
    else PIECES[name](mesh, thing, how)
}

const LIES = {
    rug: (mesh, {kit}, {size = 1}) => piece(mesh, kit, "rug", [0, 0, 0], 0, size),
    "rug-oval": (mesh, {kit}, {size = 1}) => piece(mesh, kit, "rug-oval", [0, 0, 0], 0, size),
    broom(mesh) {
        mesh.beam([0, 0.3, 0], [0.12, 1.5, -0.3], 0.045, 0.045, ["straw", 6])
        mesh.box(0, 0, 0.02, 0.34, 0.34, 0.12, ["straw", 4], {taper: [0.1, 0.02]})
        mesh.box(0, 0.3, 0, 0.16, 0.05, 0.1, ["clothRed", 4])
    },
    /** Straw that fell from a bale. */
    straws(mesh, {random}) {
        for (let at = 0; at < 16; at++) {
            const [x, z, turn] = [random.around(0, 0.7), random.around(0, 0.5), random.between(0, 3)]
            mesh.at(x, 0.008 + at * 0.0006, z, turn, () => mesh.box(0, 0, 0, random.between(0.12, 0.26), 0.008, 0.022, ["straw", 5 + (at % 3) * 0.5], low)) // prettier-ignore
        }
    },
    /** Filings and a dropped nail or two beside the anvil. */
    filings(mesh, {random}) {
        for (let at = 0; at < 12; at++)
            mesh.at(random.around(0, 0.5), 0.006, random.around(0, 0.35), random.between(0, 3), () =>
                mesh.box(0, 0, 0, random.between(0.04, 0.12), 0.012, 0.025, ["iron", 6], low)
            )
    }
}
export const canLie = name => Object.hasOwn(LIES, name)

/** All of them as a theme has them: by where they are and their name, each (mesh, thing, how). */
export const PIECES = {
    "wall/lamp": (mesh, _, {out = 0}) => wallLamp(mesh, [0, 0, out]),
    ...Object.fromEntries(Object.entries(HANGS).map(([name, draw]) => [`wall/${name}`, draw])),
    ...Object.fromEntries(Object.entries(LIES).map(([name, draw]) => [`floor/${name}`, (mesh, thing, how) => draw(mesh, how, thing)])) // prettier-ignore
}

/** Draws what lies or stands on the floor in nobody's way, about its own place. */
export function lay(mesh, thing, {theme = null, ...how}) {
    const name = `floor/${thing.piece}`
    if (theme) theme.draw("piece", [name], mesh, thing, how)
    else PIECES[name](mesh, thing, how)
}
