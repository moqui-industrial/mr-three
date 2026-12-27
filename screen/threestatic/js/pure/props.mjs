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
// The small things that stand on the furniture of a room and open nothing, by the names a layout gives a station in `on`: they say what is
// done there. Each is drawn about its own foot, no wider than 0.36 m, with its front to +z. how: {metal, shade, wood, cloth} of the trade.
import {deskLamp, flat, leaning, low, plate, sheet} from "./fitting.mjs"
import {DIAL} from "./palette.mjs"

const dial = (mesh, radius, {metal = ["brass", 5], hand = 0.8, face = ["paper", 6]} = {}) => {
    plate(mesh, radius, 0.05, metal, {side: [metal[0], metal[1] - 2]})
    mesh.translate(0, 0, 0.05)
    plate(mesh, radius * 0.8, 0.01, face)
    mesh.beam(
        [0, 0, 0.016],
        [Math.sin(hand) * radius * 0.62, Math.cos(hand) * radius * 0.62, 0.016],
        0.024,
        0.01,
        ["ink", 3],
        flat
    )
}
const PROPS = {
    lamp: (mesh, {shade}) => deskLamp(mesh, [0, 0, 0], {shade}),
    inkwell(mesh) {
        mesh.cylinder(0, 0, 0, 0.075, 0.08, 8, ["ink", 3], {topRadius: 0.06, topPaint: ["ink", 1.6]})
        mesh.beam([0, 0.05, 0], [0.11, 0.34, -0.05], 0.03, 0.012, ["paper", 6])
    },
    papers(mesh) {
        for (const [at, turn] of [0.1, -0.12, 0.04].entries()) mesh.at(0, at * 0.02, 0, turn, () => mesh.box(0, 0, 0, 0.26, 0.018, 0.34, ["paper", 4.6 + at * 0.7], low)) // prettier-ignore
        mesh.box(-0.02, 0.054, 0.02, 0.17, 0.004, 0.02, ["ink", 5], low)
        mesh.box(-0.02, 0.054, -0.05, 0.17, 0.004, 0.02, ["ink", 5], low)
    },
    // what is done with lies on a spike
    spike(mesh, {metal}) {
        mesh.cylinder(0, 0, 0, 0.09, 0.03, 9, metal)
        mesh.beam([0, 0.03, 0], [0, 0.32, 0], 0.02, 0.02, ["iron", 6])
        for (const [at, y] of [0.05, 0.1, 0.15].entries())
            mesh.at(0, y, 0, at * 0.5, () => mesh.box(0, 0, 0, 0.21, 0.012, 0.16, ["paper", 5 + (at % 2)]))
    },
    scrolls(mesh) {
        mesh.cylinder(0, 0, 0, 0.14, 0.3, 9, ["oakDark", 5], {topPaint: ["oakDark", 2.4]})
        for (const [x, z, high] of [[-0.05, 0.03, 0.52], [0.06, 0.01, 0.46], [0, -0.06, 0.6]]) mesh.cylinder(x, 0.05, z, 0.045, high, 7, ["paper", 5.4], {topPaint: ["paper", 3.6]}) // prettier-ignore
    },
    globe(mesh, {metal}) {
        mesh.cylinder(0, 0, 0, 0.12, 0.05, 9, ["oakDark", 5], {topRadius: 0.08})
        mesh.cylinder(0, 0.05, 0, 0.02, 0.08, 6, metal)
        mesh.group(() => {
            mesh.translate(0, 0.28, 0).rotateZ(0.4)
            mesh.lathe([[0.02, -0.15], [0.11, -0.1], [0.15, 0], [0.11, 0.1], [0.02, 0.15]], 10, ["water", 5], {topPaint: ["water", 6], paints: [["water", 4], ["leaf", 5], ["water", 5.4], ["leaf", 6]]}) // prettier-ignore
            mesh.ring(0.165, 0.19, 0.02, 14, metal)
        })
    },
    // a handbell, to call someone
    bell(mesh, {metal}) {
        mesh.lathe([[0.12, 0], [0.11, 0.05], [0.07, 0.12], [0.03, 0.15]], 10, metal, {topPaint: [metal[0], metal[1] + 1]}) // prettier-ignore
        mesh.cylinder(0, 0.15, 0, 0.03, 0.14, 7, ["oakDark", 6], {topRadius: 0.04})
    },
    weights(mesh, {metal}) {
        mesh.box(0, 0, 0, 0.36, 0.04, 0.16, ["oakDark", 5], low)
        for (const [at, size] of [0.075, 0.06, 0.045].entries()) {
            mesh.cylinder(-0.11 + at * 0.12, 0.04, 0, size, size * 1.7, 8, metal, {topRadius: size * 0.85})
            mesh.cylinder(-0.11 + at * 0.12, 0.04 + size * 1.7, 0, size * 0.4, size * 0.6, 6, metal)
        }
    },
    bottles(mesh) {
        for (const [x, z, role, high] of [
            [-0.09, 0, "riverGreen", 0.2],
            [0.09, 0.03, "ochre", 0.16],
            [0.01, -0.1, "foam", 0.25]
        ]) {
            // prettier-ignore
            mesh.cylinder(x, 0, z, 0.065, high, 8, [role, 4.6], {topRadius: 0.055, topPaint: [role, 6]})
            mesh.cylinder(x, high, z, 0.028, 0.08, 6, [role, 5.4], {topPaint: ["oakDark", 5]})
        }
    },
    vice(mesh) {
        mesh.box(0, 0, 0, 0.22, 0.07, 0.26, ["iron", 3.6], low)
        for (const z of [-0.07, 0.08]) mesh.box(0, 0.07, z, 0.2, 0.16, 0.06, ["iron", 5], {faces: {top: ["iron", 6.6]}})
        mesh.beam([0, 0.12, 0.08], [0, 0.12, 0.24], 0.05, 0.05, ["iron", 6])
        mesh.beam([-0.12, 0.12, 0.24], [0.12, 0.12, 0.24], 0.03, 0.03, ["brass", 6])
    },
    gauge(mesh, {metal}) {
        mesh.cylinder(0, 0, 0, 0.12, 0.05, 9, ["iron", 4])
        mesh.cylinder(0, 0.05, 0, 0.035, 0.12, 7, metal)
        leaning(mesh, [0, 0.16, 0], () => dial(mesh.translate(0, 0.14, 0), 0.16, {metal}), 0.4)
    },
    // a mouth of brass on a pipe: what is said there is heard elsewhere
    horn(mesh, {metal}) {
        mesh.cylinder(0, 0, 0, 0.11, 0.05, 9, ["oakDark", 5])
        mesh.cylinder(0, 0.05, 0, 0.035, 0.24, 7, metal)
        mesh.group(() => {
            mesh.translate(0, 0.3, 0.02).rotateX(0.9)
            mesh.lathe([[0.035, 0], [0.05, 0.1], [0.14, 0.22]], 11, metal, {topPaint: ["charcoal", 3]}) // prettier-ignore
        })
    },
    keys(mesh, {metal}) {
        mesh.box(0, 0, 0, 0.3, 0.34, 0.09, ["oakDark", 4.6], {skip: "bottom", faces: {top: ["oakDark", 6]}})
        for (const [at, x] of [-0.09, 0, 0.09].entries()) {
            mesh.group(() => mesh.translate(x, 0.25, 0.05).ring(0.018, 0.036, 0.02, 7, metal, {skip: "back"}))
            mesh.box(x, 0.1 + at * 0.02, 0.055, 0.018, 0.13 - at * 0.02, 0.015, metal)
            mesh.box(x + 0.018, 0.1 + at * 0.02, 0.055, 0.03, 0.025, 0.015, metal)
        }
    },
    stamps(mesh, {metal}) {
        mesh.box(0, 0, 0, 0.32, 0.05, 0.14, ["clothRed", 2.6], low)
        for (const x of [-0.1, 0.02, 0.13]) {
            mesh.cylinder(x, 0.05, 0, 0.045, 0.05, 8, metal)
            mesh.cylinder(x, 0.1, 0, 0.022, 0.12, 6, ["oakDark", 6], {topRadius: 0.035})
        }
    },
    kettle(mesh, {metal}) {
        mesh.lathe([[0.13, 0], [0.15, 0.08], [0.11, 0.18], [0.05, 0.21]], 10, metal, {topPaint: [metal[0], metal[1] + 1]}) // prettier-ignore
        mesh.beam([0.12, 0.09, 0], [0.24, 0.19, 0], 0.045, 0.045, metal)
        mesh.group(() => mesh.translate(0, 0.17, -0.01).ring(0.1, 0.125, 0.025, 10, ["oakDark", 4], {from: 0.2, to: 2.94}))
    },
    brushes(mesh) {
        mesh.cylinder(0, 0, 0, 0.08, 0.16, 8, ["limewash", 5], {topPaint: ["ink", 3]})
        for (const [x, z, role] of [
            [-0.04, 0, "clothRed"],
            [0.03, 0.03, "doorBlue"],
            [0.01, -0.04, "ochre"]
        ]) {
            // prettier-ignore
            mesh.beam([x * 0.5, 0.1, z * 0.5], [x * 2, 0.36, z * 2], 0.02, 0.02, ["straw", 5.4])
            mesh.box(x * 2.1, 0.35, z * 2.1, 0.035, 0.07, 0.035, [role, 5])
        }
    },
    compass(mesh, {metal}) {
        mesh.box(0, 0, 0, 0.34, 0.025, 0.26, ["paper", 6], low)
        for (const side of [-1, 1]) mesh.beam([0, 0.3, 0], [side * 0.11, 0.025, 0.02], 0.025, 0.025, metal)
        mesh.cylinder(0, 0.29, 0, 0.03, 0.05, 7, metal)
    },
    // the sight of a surveyor on its three legs
    glass(mesh, {metal}) {
        for (let at = 0; at < 3; at++) {
            const angle = (at * 2 * Math.PI) / 3
            mesh.beam([0, 0.2, 0], [Math.sin(angle) * 0.13, 0, Math.cos(angle) * 0.13], 0.025, 0.025, ["oakDark", 5])
        }
        mesh.group(() => {
            mesh.translate(-0.17, 0.2, 0).rotateZ(-Math.PI / 2 + 0.25)
            mesh.cylinder(0, 0, 0, 0.035, 0.2, 8, metal)
            mesh.cylinder(0, 0.2, 0, 0.055, 0.15, 8, ["oakDark", 5], {topPaint: ["foam", 5]})
        })
    },
    clock(mesh, {wood}) {
        mesh.box(0, 0, 0, 0.32, 0.36, 0.16, wood, {skip: "bottom", chamfer: 0.03})
        mesh.group(() => {
            mesh.translate(0, 0.21, 0.08)
            plate(mesh, 0.12, 0.02, ["brass", 5])
            mesh.translate(0, 0, 0.02)
            plate(mesh, 0.095, 0.008, DIAL)
            mesh.beam([0, 0, 0.012], [0, 0.075, 0.012], 0.018, 0.008, ["ink", 2], flat)
            mesh.beam([0, 0, 0.012], [0.05, -0.02, 0.012], 0.018, 0.008, ["ink", 2], flat)
        })
    },
    card(mesh) {
        mesh.box(0, 0, 0, 0.3, 0.03, 0.14, ["oakDark", 5], low)
        leaning(mesh, [0, 0.03, 0], () => sheet(mesh, 0.28, 0.26, {lines: [0.6, 0.95, 0.8]}), 0.35)
    },
    // cloth in rolls, and what else is sold by its feel
    cloth(mesh) {
        for (const [at, role] of ["clothRed", "doorBlue", "ochre"].entries())
            mesh.at(0, at === 2 ? 0.13 : 0, at === 2 ? 0 : at * 0.15 - 0.075, 0, () => {
                mesh.group(() => mesh.translate(-0.17, 0.07, 0).rotateZ(-Math.PI / 2).cylinder(0, 0, 0, 0.07, 0.34, 9, [role, 5], {bottom: true, topPaint: ["paper", 5]})) // prettier-ignore
            })
    },
    // a small wheel held fast in the blocks of a jig
    jig(mesh, {metal}) {
        mesh.box(0, 0, 0, 0.36, 0.06, 0.2, ["oak", 5], low)
        for (const side of [-1, 1]) mesh.box(side * 0.14, 0.06, 0, 0.07, 0.16, 0.16, ["oak", 6], low)
        mesh.group(() => mesh.translate(0, 0.2, -0.025).ring(0.07, 0.13, 0.05, 12, metal))
        for (const turn of [0, Math.PI / 3, (2 * Math.PI) / 3]) mesh.group(() => mesh.translate(0, 0.2, 0).rotateZ(turn).box(0, -0.1, 0, 0.025, 0.2, 0.025, metal)) // prettier-ignore
    },
    // for what will not go in by itself
    mallet(mesh) {
        mesh.box(0, 0, 0, 0.3, 0.17, 0.17, ["bark", 5], {skip: "bottom", chamfer: 0.03})
        mesh.beam([0, 0.14, 0], [0.05, 0.48, -0.04], 0.05, 0.05, ["straw", 5])
        for (const side of [-1, 1]) mesh.box(side * 0.09, 0, 0, 0.03, 0.176, 0.176, ["iron", 5], low)
    },
    oilcan(mesh, {metal}) {
        mesh.lathe([[0.11, 0], [0.11, 0.07], [0.035, 0.16], [0.02, 0.2]], 10, metal, {topPaint: [metal[0], metal[1] + 1]}) // prettier-ignore
        mesh.beam([0, 0.17, 0], [0.17, 0.33, 0], 0.022, 0.022, metal)
        mesh.group(() => mesh.translate(-0.11, 0.09, -0.01).ring(0.03, 0.055, 0.02, 8, metal))
    },
    // three mugs, one of them taken by nobody
    mugs(mesh) {
        for (const [x, z, role] of [
            [-0.11, 0.02, "doorBlue"],
            [0.02, -0.06, "clothRed"],
            [0.12, 0.05, "ochre"]
        ]) {
            // prettier-ignore
            mesh.cylinder(x, 0, z, 0.055, 0.12, 9, [role, 5], {topPaint: ["oakDark", 3]})
            mesh.group(() => mesh.translate(x + 0.06, 0.065, z - 0.01).ring(0.022, 0.042, 0.02, 7, [role, 5.6]))
        }
    },
    loaf(mesh) {
        mesh.box(0, 0, 0, 0.36, 0.025, 0.22, ["oak", 6], low)
        mesh.box(-0.03, 0.025, 0, 0.24, 0.13, 0.15, ["roofOchre", 5], {skip: "bottom", chamfer: 0.045, faces: {top: ["roofOchre", 6]}}) // prettier-ignore
        for (const x of [-0.09, -0.02, 0.05]) mesh.box(x, 0.152, 0, 0.018, 0.008, 0.11, ["straw", 6.4], low)
        mesh.box(0.135, 0.025, 0, 0.025, 0.12, 0.13, ["straw", 6.2], low)
    },
    // the dies of a seal in their tray, each with its own mark
    dies(mesh, {metal}) {
        mesh.box(0, 0, 0, 0.36, 0.05, 0.24, ["clothRed", 2.6], low)
        for (const [at, [x, z]] of [
            [-0.1, -0.05],
            [0.1, -0.05],
            [-0.1, 0.06],
            [0.1, 0.06]
        ].entries()) {
            mesh.cylinder(x, 0.05, z, 0.05, 0.07 + at * 0.012, 8, ["iron", 5], {topPaint: metal})
            mesh.box(x, 0.12 + at * 0.012, z, at % 2 ? 0.055 : 0.018, 0.012, at > 1 ? 0.055 : 0.02, ["oakDark", 3], low)
        }
        mesh.cylinder(0, 0.05, 0.005, 0.035, 0.14, 8, ["oakDark", 6], {topRadius: 0.05})
    },
    // a gilt frame that waits for its picture
    frame(mesh) {
        leaning(mesh, [0, 0, 0.02], () => {
            for (const side of [-1, 1]) mesh.box(side * 0.14, 0, 0, 0.05, 0.38, 0.04, ["brass", 5.6])
            for (const y of [0, 0.33]) mesh.box(0, y, 0, 0.23, 0.05, 0.04, ["brass", 6])
            mesh.panel(-0.115, 0.115, 0.05, 0.33, -0.012, ["paper", 4.6])
        }, 0.24) // prettier-ignore
    },
    // the set square of a drawing table, stood on its long side
    square(mesh, {metal}) {
        mesh.box(0, 0, 0, 0.36, 0.04, 0.1, ["oakDark", 5], low)
        mesh.box(-0.13, 0.04, 0, 0.05, 0.36, 0.02, metal)
        mesh.box(0.03, 0.04, 0, 0.27, 0.05, 0.02, metal)
        mesh.beam([-0.12, 0.38, 0], [0.15, 0.08, 0], 0.045, 0.02, metal, flat)
    },
    // the front of a house, as high as a hand
    dollhouse(mesh) {
        mesh.box(0, 0, 0, 0.34, 0.03, 0.22, ["grass", 4.6], low)
        mesh.box(0, 0.03, -0.01, 0.26, 0.2, 0.14, ["limewash", 5.4], low)
        mesh.gable(0, 0.23, -0.01, 0.3, 0.13, 0.18, ["clothRed", 5], {ends: ["limewash", 5]})
        mesh.box(0, 0.03, 0.062, 0.05, 0.1, 0.008, ["doorBlue", 4], {skip: "back"})
        for (const x of [-0.08, 0.08]) mesh.box(x, 0.12, 0.062, 0.045, 0.05, 0.008, ["foam", 4], {skip: "back"})
        mesh.box(0.08, 0.27, -0.03, 0.035, 0.11, 0.035, ["ironstone", 5])
    }
}
export const isProp = name => Object.hasOwn(PROPS, name)
export const drawProp = (mesh, name, at, how, turn = 0) => mesh.at(...at, turn, () => PROPS[name](mesh, how))
export {dial}
