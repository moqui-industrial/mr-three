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
// The characters that stand in the rooms as landmarks (plan/design-world-interiors.md): the Tallystick on its peg beside the hoist, Counterfoil, the
// little book on its ribbon at the cashier's desk, Touchmark, the proof stamp on its anvil, Grok the Rock at the help counter, and Survey
// Glass, the mirror on its legs. Each is {still, moving}: what stands, or null, and what moves of it, both about its own foot with its
// face to +z. They are lively and say nothing themselves: who may ask one does so on its card.
import {plate} from "./marks.mjs"
import {meshOf} from "./mesh.mjs"
import {amount, arrays, seen} from "./theme.mjs"

const low = {skip: "bottom"}

/** Two eyes and a brow, on a face at z. */
function face(mesh, x, y, z, {apart = 0.075, size = 0.036, brow = null} = {}) {
    for (const side of [-1, 1]) {
        mesh.group(() => {
            mesh.translate(x + side * apart, y, z)
            plate(mesh, size, 0.02, ["paper", 7], {sides: 10, side: ["ink", 4]})
            mesh.translate(size * 0.12, -size * 0.1, 0.02)
            plate(mesh, size * 0.56, 0.008, ["ink", 1], {sides: 8})
        })
        if (brow) mesh.beam([x + side * (apart - 0.03), y + size * 1.7, z + 0.02], [x + side * (apart + 0.035), y + size * 1.45, z + 0.02], 0.022, 0.02, brow, {up: [0, 0, 1]}) // prettier-ignore
    }
}

export const CAST = {
    /** It hangs from its string: its foot is what swings. */
    tallystick: () => ({
        still: null,
        hang: 1.02,
        moving: meshOf(mesh => {
            // a stick split along its length, with notches of three widths down one side
            const edge = [[-0.12, 0.03], [-0.07, 0], [0.09, 0], [0.12, 0.04]] // prettier-ignore
            for (const [y, wide, deep] of [[0.14, 0.07, 0.06], [0.24, 0.07, 0.06], [0.34, 0.07, 0.06], [0.47, 0.1, 0.085], [0.6, 0.1, 0.085]]) edge.push([0.12, y - wide / 2], [0.12 - deep, y], [0.12, y + wide / 2]) // prettier-ignore
            edge.push([0.12, 0.9], [0.08, 0.95], [-0.08, 0.95], [-0.12, 0.9])
            mesh.group(() => mesh.translate(0, 0, -0.05).extrude(edge, 0.1, ["straw", 5.6], {side: ["oak", 4.6]}))
            mesh.box(0, 0.86, 0, 0.255, 0.045, 0.115, ["clothRed", 4.6])
            mesh.box(0, 0.07, 0, 0.25, 0.04, 0.112, ["clothRed", 4.6])
            face(mesh, -0.015, 0.755, 0.05, {apart: 0.058, size: 0.042, brow: ["oakDark", 3]})
            // a mouth that has seen many deliveries
            mesh.box(-0.02, 0.655, 0.055, 0.075, 0.016, 0.012, ["oakDark", 2])
            for (const side of [-1, 1])
                mesh.beam([side * 0.04, 0.95, 0], [0, 1.02, 0], 0.02, 0.02, ["clothRed", 5], {up: [0, 0, 1]})
        })
    }),
    counterfoil: () => ({
        still: meshOf(mesh => {
            // the ribbon that holds it goes over the desk to a ring, and has some play
            mesh.cylinder(0.42, 0, 0.12, 0.07, 0.03, 9, ["brass", 5])
            mesh.group(() => mesh.translate(0.42, 0.07, 0.12).ring(0.03, 0.06, 0.02, 8, ["brass", 6]))
            const ribbon = [[0.42, 0.05, 0.12], [0.34, 0.012, 0.2], [0.22, 0.012, 0.14], [0.12, 0.012, 0.06]] // prettier-ignore
            ribbon.slice(1).forEach((to, at) => mesh.beam(ribbon[at], to, 0.05, 0.012, ["riverGreen", 5]))
        }),
        moving: meshOf(mesh => {
            const [wide, high, deep] = [0.4, 0.52, 0.2]
            for (const x of [-0.1, 0.1]) mesh.box(x, 0, 0.02, 0.09, 0.05, 0.14, ["oakDark", 4], low)
            mesh.translate(0, 0.045, 0)
            mesh.box(0.01, 0.02, 0, wide - 0.05, high - 0.04, deep - 0.05, ["paper", 5], {faces: {top: ["paper", 6]}})
            for (const z of [-1, 1]) mesh.box(0, 0, z * (deep / 2 - 0.015), wide, high, 0.03, ["roofOchre", 5])
            mesh.box(-wide / 2, 0, 0, 0.045, high, deep, ["roofOchre", 4])
            for (const [x, y] of [[1, 0.03], [1, 0.45]]) mesh.box(x * (wide / 2 - 0.035), y, deep / 2 + 0.004, 0.075, 0.075, 0.012, ["brass", 6]) // prettier-ignore
            face(mesh, 0.01, 0.34, deep / 2, {apart: 0.075, size: 0.045})
            mesh.box(0.01, 0.21, deep / 2 + 0.004, 0.1, 0.02, 0.012, ["oakDark", 3])
            mesh.box(0.04, 0.225, deep / 2 + 0.004, 0.03, 0.02, 0.012, ["oakDark", 3])
            // its marker, tied in a bow round its middle
            mesh.box(0, 0.11, 0, wide + 0.02, 0.055, deep + 0.02, ["riverGreen", 5])
            for (const side of [-1, 1]) mesh.beam([0.1, 0.137, deep / 2 + 0.02], [0.1 + side * 0.09, 0.137 + 0.05, deep / 2 + 0.03], 0.055, 0.02, ["riverGreen", 5.8], {up: [0, 0, 1]}) // prettier-ignore
            mesh.box(0.1, 0.11, deep / 2 + 0.02, 0.045, 0.055, 0.035, ["riverGreen", 4])
        })
    }),
    touchmark: () => ({
        still: meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.4, 0.5, 10, ["bark", 4], {topRadius: 0.36, topPaint: ["oak", 5.4]})
            mesh.cylinder(0, 0.34, 0, 0.385, 0.07, 10, ["iron", 4], {top: false})
            mesh.box(0, 0.5, 0, 0.56, 0.1, 0.36, ["iron", 3], {taper: 0.03})
            mesh.box(0, 0.6, 0, 0.32, 0.12, 0.24, ["iron", 3], low)
            mesh.box(0, 0.72, 0, 0.74, 0.17, 0.34, ["iron", 5], {faces: {top: ["iron", 6.6]}})
            mesh.beam([0.35, 0.81, 0], [0.74, 0.84, 0], 0.28, 0.15, ["iron", 5.4], {taper: [0.12, 0.05], skip: "bottom"})
            mesh.beam([-0.35, 0.83, 0], [-0.52, 0.83, 0], 0.3, 0.12, ["iron", 5], low)
            // a slip lies ready for its mark
            mesh.box(0.02, 0.89, 0.02, 0.4, 0.012, 0.26, ["paper", 6], low)
        }),
        top: 0.9,
        moving: meshOf(mesh => {
            mesh.box(0, 0, 0, 0.2, 0.09, 0.2, ["iron", 6], {skip: "", taper: 0.02})
            mesh.box(0, 0.09, 0, 0.13, 0.13, 0.13, ["iron", 5], low)
            mesh.group(() => mesh.translate(0, 0.21, 0).lathe([[0.11, 0], [0.15, 0.03], [0.15, 0.08], [0.1, 0.11]], 10, ["brass", 5.4], {bottom: true})) // prettier-ignore
            mesh.group(() => mesh.translate(0, 0.31, 0).lathe([[0.075, 0], [0.13, 0.08], [0.17, 0.2], [0.16, 0.3], [0.09, 0.38]], 11, ["oak", 5.4], {topPaint: ["oak", 6.4], paints: [["oak", 4.4], ["oak", 5], ["oak", 5.6], ["oak", 6.2]]})) // prettier-ignore
            face(mesh, 0, 0.52, 0.145, {apart: 0.068, size: 0.044, brow: ["oakDark", 3]})
            mesh.box(0, 0.425, 0.12, 0.07, 0.018, 0.03, ["oakDark", 3])
        })
    }),
    /** A round fellow of limestone with moss on his head. What moves is the hand he rests on the counter: its foot is at his elbow. */
    grok: () => ({
        still: meshOf(mesh => {
            mesh.translate(-0.26, 0, -0.06)
            const layers = [4.2, 4.8, 5.4, 5.8, 6.2].map(shade => ["limewash", shade])
            mesh.group(() => mesh.rotateY(0.3).lathe([[0.23, 0], [0.29, 0.1], [0.28, 0.26], [0.23, 0.42], [0.15, 0.53], [0.05, 0.57]], 9, layers[2], {topPaint: ["leaf", 5], paints: layers})) // prettier-ignore
            // two feet under him, and the arm that holds him up
            for (const side of [-1, 1]) mesh.box(side * 0.12, 0, 0.22, 0.13, 0.07, 0.16, ["limewash", 4.6], {skip: "bottom", taper: 0.02}) // prettier-ignore
            mesh.beam([-0.24, 0.27, 0.06], [-0.34, 0.03, 0.14], 0.09, 0.09, ["limewash", 5])
            mesh.beam([0.22, 0.27, 0.06], [0.26, 0.07, 0.06], 0.095, 0.095, ["limewash", 5])
            // the moss, and what grows in it
            for (const [x, y, z, size, shade] of [[0, 0.53, 0, 0.14, 4.6], [0.09, 0.5, 0.05, 0.085, 5.6], [-0.09, 0.51, 0.03, 0.09, 5], [0.01, 0.51, 0.1, 0.08, 6]]) mesh.group(() => mesh.translate(x, y, z).lathe([[size, -0.03], [size * 1.05, 0.02], [size * 0.6, 0.07], [size * 0.15, 0.09]], 7, ["leaf", shade], {topPaint: ["leaf", shade + 1]})) // prettier-ignore
            mesh.beam([0.03, 0.57, 0], [0.07, 0.72, 0.01], 0.014, 0.014, ["leafDark", 5])
            mesh.group(() => mesh.translate(0.07, 0.72, 0.01).lathe([[0.012, 0], [0.032, 0.02], [0.01, 0.05]], 6, ["ochre", 6], {topPaint: ["ochre", 7], bottom: true})) // prettier-ignore
            face(mesh, 0, 0.36, 0.232, {apart: 0.08, size: 0.046, brow: ["stone", 2.6]})
            mesh.box(0, 0.255, 0.268, 0.1, 0.018, 0.02, ["stone", 2])
            mesh.box(0.055, 0.265, 0.262, 0.03, 0.02, 0.02, ["stone", 2])
        }),
        top: 0.065,
        moving: meshOf(mesh => {
            mesh.beam([0, 0, 0], [0, 0, 0.2], 0.09, 0.085, ["limewash", 5.4])
            // the back of the hand is up while it rests, and its palm is lighter
            mesh.box(0, -0.035, 0.26, 0.15, 0.06, 0.14, ["limewash", 5], {skip: "", faces: {bottom: ["paper", 6.4]}})
            for (const x of [-0.05, 0, 0.05]) mesh.box(x, -0.03, 0.36, 0.04, 0.045, 0.08, ["limewash", 5.6], {skip: "", faces: {bottom: ["paper", 6.4]}}) // prettier-ignore
            mesh.box(-0.09, -0.03, 0.25, 0.045, 0.045, 0.07, ["limewash", 5.6], {skip: ""})
        })
    }),
    /** A mirror between two arms, that tilts and turns: what it shows is painted sky, whoever stands before it. */
    surveyglass: () => ({
        still: meshOf(mesh => {
            for (let at = 0; at < 3; at++) {
                const angle = (at * 2 * Math.PI) / 3 + Math.PI
                mesh.beam([0, 0.3, 0], [Math.sin(angle) * 0.22, 0, Math.cos(angle) * 0.22], 0.045, 0.045, ["oakDark", 5])
                mesh.box(Math.sin(angle) * 0.22, 0, Math.cos(angle) * 0.22, 0.06, 0.03, 0.06, ["brass", 5], low)
            }
            mesh.cylinder(0, 0.26, 0, 0.055, 0.1, 9, ["brass", 5], {topRadius: 0.04, topPaint: ["brass", 6.4]})
        }),
        top: 0.36,
        moving: meshOf(mesh => {
            mesh.beam([-0.27, 0.05, 0], [0.27, 0.05, 0], 0.05, 0.045, ["brass", 4.6])
            for (const side of [-1, 1]) {
                mesh.box(side * 0.27, 0.05, 0, 0.04, 0.3, 0.045, ["brass", 5], low)
                mesh.group(() => plate(mesh.translate(side * 0.27, 0.35, 0.02), 0.045, 0.02, ["brass", 6.4], {sides: 8}))
            }
            mesh.translate(0, 0.35, 0).rotateX(-0.12)
            // the tube behind the mirror, whose rim has the marks of who made it
            mesh.group(() => mesh.translate(0, 0, -0.13).ring(0.001, 0.15, 0.12, 14, ["oakDark", 5], {side: ["oakDark", 5]}))
            mesh.group(() => mesh.translate(0, 0, -0.03).ring(0.17, 0.235, 0.06, 20, ["brass", 5.6], {side: ["brass", 4]}))
            for (let at = 0; at < 12; at++) mesh.group(() => mesh.rotateZ((at * Math.PI) / 6).box(0, 0.186, 0.03, at % 3 ? 0.012 : 0.03, 0.034, 0.006, ["oakDark", 3])) // prettier-ignore
            mesh.group(() => plate(mesh.translate(0, 0, 0), 0.172, 0.01, ["foam", 5], {sides: 20}))
            // a cloud and the edge of a hill, painted
            for (const [x, y, wide] of [[-0.03, 0.1, 0.13], [0.02, 0.122, 0.08], [0.075, -0.01, 0.06]]) mesh.box(x, y, 0.012, wide, 0.024, 0.004, ["paper", 7]) // prettier-ignore
            mesh.face([[-0.155, -0.07, 0.013], [-0.1, -0.138, 0.013], [0, -0.17, 0.013], [0.1, -0.138, 0.013], [0.155, -0.07, 0.013], [0.04, -0.085, 0.013], [-0.05, -0.06, 0.013]], ["leaf", 5.6]) // prettier-ignore
            face(mesh, 0, 0.03, 0.012, {apart: 0.062, size: 0.042, brow: ["oakDark", 3]})
            mesh.box(0, -0.052, 0.014, 0.06, 0.014, 0.01, ["oakDark", 3])
        })
    })
}
/** A character, or what moves by itself, by who has it in a theme; slot: "cast" or "motion". Null where nobody has it. What is wrong with one of a look or a
 *  mod is found out here, so that the next is asked. */
export const memberOf = (theme, slot, name) =>
    theme.use(slot, [name], (build, isBase) => {
        const made = build()
        if (isBase) return made
        seen(made?.moving)
        if (made.still) arrays(made.still)
        amount(made.hang, "what it hangs from", 0, 5)
        amount(made.top, "its foot", 0, 5)
        return made
    })
/** How high a character is, for its name and for what a click finds. */
export const highOf = ({still = null, moving, top = 0}) => Math.max(still ? still.bounds.max[1] : 0, top + moving.bounds.max[1])
