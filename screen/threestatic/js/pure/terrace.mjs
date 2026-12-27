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
// The terrace on the ledge of the ridge, over the roofs of the works: a wall of stone with the staff of a banner, an hourglass and the basket
// of a beacon. They stand there for everybody; the cloth, the sand and the fire are what the person may read: the organization they
// work in, a month that is over and not closed, and the checks that are not ready.
import {LAMP} from "./palette.mjs"
import {stepsOf} from "./carts.mjs"
import {plate, trestle} from "./marks.mjs"
import {meshOf, randomOf} from "./mesh.mjs"

/** The wall under one of the three, down to the slope of the ridge: they stand side by side, so that the three make one terrace. */
function ground(mesh, random, wide) {
    mesh.box(0, -3.6, 0, wide, 3.6, 3, ["stone", 4], {skip: "bottom back"})
    // courses of single stones on the front that is seen
    for (let row = 0; row < 5; row++) {
        let x = -wide / 2
        while (x < wide / 2 - 0.05) {
            const long = Math.min(random.between(0.6, 1.1), wide / 2 - x)
            if (random.next() < 0.45)
                mesh.box(x + long / 2, -0.75 - row * 0.62, 1.5, long - 0.05, 0.54, 0.1, [random.pick(["stone", "stone", "ironstone"]), random.between(3, 5)], {skip: "back bottom"}) // prettier-ignore
            x += long
        }
    }
    // a low wall along the edge, with a gap in every second place
    mesh.box(0, 0, 1.36, wide, 0.26, 0.34, ["stone", 5], {skip: "bottom"})
    for (let x = -wide / 2 + 0.5; x < wide / 2; x += 1)
        mesh.box(x, 0.26, 1.36, 0.56, 0.34, 0.34, ["stone", 4.6], {skip: "bottom"})
}
const terrace =
    draw =>
    ({seed = 1, size: [wide = 3] = []} = {}) =>
        meshOf(mesh => {
            ground(mesh, randomOf(seed), wide + 1)
            draw(mesh)
        })

/** How high the staff is, and the hourglass and the fire basket stand. */
const STAFF = 6.4
export const buildBannerStaff = terrace(mesh => {
    mesh.cylinder(-0.9, 0, 0, 0.12, STAFF, 6, ["oakDark", 4], {topRadius: 0.08})
    mesh.box(-0.9, 0, 0, 0.7, 0.5, 0.7, ["stone", 5], {skip: "bottom", taper: 0.08})
    mesh.at(-0.9, STAFF, 0, 0, () => mesh.lathe([[0.02, -0.02], [0.18, 0.12], [0.02, 0.42]], 6, ["brass", 5], {top: false})) // prettier-ignore
    mesh.beam([-0.95, STAFF - 0.45, 0], [1.35, STAFF - 0.45, 0], 0.1, 0.1, ["oakDark", 5])
})

const GLASS = {foot: 0.62, high: 3, wide: 0.86}
const glassAt = part => {
    // from the foot, 0, to the head, 1: two bulbs with a narrow waist
    const out = Math.abs(part - 0.5) * 2
    return 0.1 + (GLASS.wide - 0.1) * Math.sqrt(Math.min(1, out * 1.25)) * (out > 0.92 ? 0.94 : 1)
}
export const buildHourglass = terrace(mesh => {
    const {foot, high, wide} = GLASS
    mesh.box(0, 0, 0, 2.3, 0.4, 1.7, ["stone", 5], {skip: "bottom", taper: 0.1})
    for (const y of [foot - 0.22, foot + high]) mesh.cylinder(0, y, 0, wide + 0.32, 0.22, 8, ["oakDark", 5])
    for (let post = 0; post < 4; post++) {
        const angle = ((post + 0.5) * Math.PI) / 2,
            [x, z] = [Math.sin(angle) * (wide + 0.16), Math.cos(angle) * (wide + 0.16)]
        mesh.beam([x, foot, z], [x, foot + high, z], 0.14, 0.14, ["brass", 4], {skip: "top bottom"})
    }
    // the glass is open work: bands of light, through which the sand is seen
    for (const part of [0.03, 0.3, 0.5, 0.7, 0.97])
        mesh.group(() => mesh.translate(0, foot + high * part, 0).rotateX(-Math.PI / 2).ring(glassAt(part) - 0.05, glassAt(part) + 0.02, 0.06, 8, ["foam", 5], {skip: "back"})) // prettier-ignore
})

const BASKET = {foot: 2.5, high: 0.9, wide: 0.8}
export const buildBeacon = terrace(mesh => {
    const {foot, high, wide} = BASKET
    mesh.box(0, 0, 0, 1.2, 0.5, 1.2, ["stone", 5], {skip: "bottom", taper: 0.1})
    mesh.cylinder(0, 0.5, 0, 0.16, foot - 0.5, 6, ["iron", 3], {topRadius: 0.12})
    for (const [part, out] of [[0, 0.5], [0.5, 0.86], [1, 1]]) // prettier-ignore
        mesh.group(() => mesh.translate(0, foot + high * part, 0).rotateX(-Math.PI / 2).ring(wide * out - 0.06, wide * out + 0.03, 0.08, 8, ["iron", 4])) // prettier-ignore
    for (let bar = 0; bar < 8; bar++) {
        const angle = (bar * Math.PI) / 4,
            at = (out, y) => [Math.sin(angle) * wide * out, y, Math.cos(angle) * wide * out]
        mesh.beam(at(0.2, foot - 0.1), at(0.86, foot + high * 0.5), 0.06, 0.06, ["iron", 4], {skip: "top bottom"})
        mesh.beam(at(0.86, foot + high * 0.5), at(1.02, foot + high + 0.14), 0.06, 0.06, ["iron", 4], {skip: "top bottom"})
    }
})

/** The cloths and the figures of a banner, which an organization's name chooses among, so that each has its own and keeps it. */
const CLOTHS = [["clothRed", 4.6], ["riverGreen", 3.6], ["clothBlue", 4], ["ochre", 5], ["doorBlue", 4], ["ironstone", 4.6]] // prettier-ignore
const FIGURES = [
    mesh => plate(mesh, 0.46, 0.03, ["paper", 6], {sides: 12}),
    mesh => mesh.extrude([[-0.75, 0.05], [0, -0.5], [0.75, 0.05], [0.75, 0.42], [0, -0.12], [-0.75, 0.42]], 0.03, ["paper", 6], {skip: "back"}), // prettier-ignore
    mesh => mesh.extrude([[0, -0.6], [0.5, 0], [0, 0.6], [-0.5, 0]], 0.03, ["paper", 6], {skip: "back"}), // prettier-ignore
    mesh => [-0.32, 0.32].forEach(y => mesh.box(0, y - 0.12, 0.015, 1.5, 0.24, 0.03, ["paper", 6], {skip: "back"})),
    mesh => [[0, 0, 0.3, 1.2], [0, 0, 1.2, 0.3]].forEach(([x, y, w, h]) => mesh.box(x, y - h / 2, 0.015, w, h, 0.03, ["paper", 6], {skip: "back"})) // prettier-ignore
]
/** The banner of an organization on its staff; a plain one, rolled up, where the person works in all of theirs. */
export function drawBanner(mesh, {name} = {}) {
    const top = STAFF - 0.52
    if (!name) {
        mesh.beam([-0.6, top - 0.1, 0], [1.2, top - 0.1, 0], 0.26, 0.26, ["limewash", 5])
        for (const x of [-0.2, 0.8]) mesh.box(x, top - 0.26, 0, 0.08, 0.32, 0.32, ["clothRed", 4])
        return
    }
    const random = randomOf(`banner ${name}`),
        [role, shade] = random.pick(CLOTHS),
        figure = random.pick(FIGURES),
        [left, right, long] = [-0.68, 1.22, 3]
    // it hangs in folds, and ends in two points
    const folds = 6,
        at = (part, y) => [left + (right - left) * part, y, Math.sin(part * 9) * 0.07 * ((top - y) / long)]
    for (let fold = 0; fold < folds; fold++) {
        const [a, b] = [fold / folds, (fold + 1) / folds],
            foot = part => top - long + Math.abs(part - 0.5) * -0.9 + 0.45
        const cloth = [at(a, foot(a)), at(b, foot(b)), at(b, top), at(a, top)]
        mesh.faceTo(cloth, [0, 0, 1], [role, shade + (fold % 2 ? 0.5 : 0)])
        mesh.faceTo(cloth, [0, 0, -1], [role, shade - 1])
    }
    for (const x of [left + 0.09, right - 0.09])
        mesh.box(x, top - long + 0.4, 0.08, 0.09, long - 0.4, 0.02, ["brass", 5], {skip: "back"})
    mesh.at((left + right) / 2, top - long * 0.45, 0.09, 0, () => figure(mesh))
}

/** The folded trestle of a reading that failed, beside the thing that would show it and large enough to be seen from the square. */
const failedAt = (mesh, side) =>
    mesh.at(side, 0, 0.8, 0, () => {
        mesh.scale(2.3)
        trestle(mesh, [1, 1])
    })

/** The sand of the month to close: all of it has run down, as a month is named once it is over, and a red ribbon hangs from the head. */
export function drawSand(mesh, month) {
    if (!month) return
    const {foot, high} = GLASS
    if (month.state === "failed") return failedAt(mesh, 2)
    mesh.at(
        0,
        foot,
        0,
        0,
        () =>
        mesh.lathe([[0, 0], ...[0.02, 0.16, 0.3].map(part => [glassAt(part) - 0.06, high * part]), [0.05, high * 0.46]], 10, ["ochre", 5.6], {top: false}) // prettier-ignore
    )
    const x = GLASS.wide + 0.34
    for (const [z, long] of [[0.5, 1.5], [0.2, 1.15]]) // prettier-ignore
        mesh.box(x, foot + high - long, z, 0.04, long, 0.22, ["clothRed", 5], {skip: "top"})
}

/** The brands in the beacon: one, some or many by how many checks are not ready, and cold logs where all pass; nothing for who may not read
 *  them. */
export function drawFire(mesh, checks) {
    if (!checks) return
    if (checks.state === "failed") return failedAt(mesh, 1.7)
    const {foot, high} = BASKET,
        steps = stepsOf(checks),
        logs = [0, 1.1, 2.2]
    for (const turn of logs)
        mesh.at(0, foot + high * 0.42 + turn * 0.06, 0, turn, () => mesh.box(0, 0, 0, 1.15, 0.2, 0.2, ["bark", 3 + turn]))
    const flames = [[0, 0, 1.5], [-0.34, 0.1, 1], [0.34, -0.12, 1.15], [0.05, 0.36, 0.85], [-0.12, -0.34, 1]].slice(0, [0, 1, 3, 5][steps]) // prettier-ignore
    for (const [x, z, tall] of flames)
        mesh.at(x, foot + high * 0.62, z, x * 3, () => {
            mesh.lathe([[0.1, 0], [0.26, tall * 0.28], [0.13, tall * 0.68], [0.01, tall]], 5, ["ochre", 5], {top: false}) // prettier-ignore
            mesh.translate(0, 0.02, 0.1).lathe([[0.06, 0], [0.19, tall * 0.2], [0.01, tall * 0.62]], 5, LAMP, {top: false}) // prettier-ignore
        })
}
