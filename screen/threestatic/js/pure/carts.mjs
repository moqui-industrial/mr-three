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
// The handcarts at the stops of the paths: the cart itself, which stands there for everybody, with the mark of its path on a post, and what
// is on it, which is what waits there to go on. A number is never drawn as an exact pile: it is in the words, and a load has three
// steps. The front of a cart, away from its handles, is to -z.
import {lateTag, plate, trestle} from "./marks.mjs"
import {meshOf} from "./mesh.mjs"
import {buildCart} from "./nature.mjs"

/** How high the floor of the cart is, and where the post of its mark stands. */
const BED = 0.6
const POST = {x: 0.3, z: -0.8, top: 1.74}
/** Of what a path's mark is painted, and what its carts carry: the box, and the band or cord about it. The marks differ in shape too. */
const TRADES = {
    bale: {mark: ["riverGreen", 2.4], box: ["straw", 3.6], band: ["bark", 3.6]},
    wheel: {mark: ["clothBlue", 2.2], box: ["oak", 4.8], band: ["iron", 4]},
    order: {mark: ["clothRed", 3.4], box: ["paper", 4.8], band: ["clothRed", 3.4]}
}

/** How high a pile is for a number: 0 for none, then little, usual and much, by what is usual there, or else by the number alone. */
export function stepsOf({value, normal} = {}) {
    if (!(value > 0)) return 0
    if (normal) return value < normal.low ? 1 : value > normal.high ? 3 : 2
    return value < 5 ? 1 : value < 20 ? 2 : 3
}

/** An empty handcart with the mark of its path. */
export function buildHandcart({mark = "bale", seed = 1} = {}) {
    const {mark: paint} = TRADES[mark]
    return meshOf(mesh => {
        mesh.append(buildCart({load: null, seed}))
        const {x, z, top} = POST
        mesh.box(x, 0.45, z, 0.06, top - 0.5, 0.06, ["oakDark", 4], {skip: "bottom"})
        // on all four sides, as a door in any street is come to from its front
        for (let side = 0; side < 4; side++)
            mesh.at(x, top, z, (side * Math.PI) / 2, () => {
                mesh.translate(0, 0, 0.14)
                if (mark === "wheel") plate(mesh, 0.21, 0.05, ["paper", 5.6], {side: ["oak", 4]})
                else mesh.extrude(outlineOf(mark, 0.165), 0.05, ["paper", 5.6], {side: ["oak", 4], skip: "back"})
                mesh.translate(0, 0, 0.05)
                if (mark === "wheel") plate(mesh, 0.16, 0.012, paint)
                else mesh.extrude(outlineOf(mark, 0.125), 0.012, paint, {skip: "back"})
            })
        // what is between them, under a small cap
        mesh.box(x, top - 0.16, z, 0.27, 0.32, 0.27, ["oak", 4])
        mesh.box(x, top + 0.18, z, 0.44, 0.05, 0.44, ["oakDark", 4], {taper: 0.06})
    })
}
/** What throws a cart's shadow, simpler than the cart, with what is on it or not. */
export function shadeCart(mesh, handoff) {
    if (handoff) {
        const steps = handoff.state === "ok" ? stepsOf(handoff) : 0
        if (steps) mesh.box(0, BED, -0.12, 0.7, [0.34, 0.62, 1.1][steps - 1], [0.56, 1, 1][steps - 1], ["ink", 0], {taper: 0.06})
        return
    }
    mesh.box(0, 0.5, -0.1, 0.88, 0.32, 1.32, ["ink", 0])
    for (const side of [-1, 1]) {
        mesh.box(side * 0.52, 0, -0.15, 0.08, 0.8, 0.72, ["ink", 0], {skip: "bottom"})
        mesh.beam([side * 0.35, 0.6, 0.5], [side * 0.34, 0.72, 1.35], 0.07, 0.07, ["ink", 0])
    }
    mesh.box(POST.x, 0.45, POST.z, 0.06, POST.top - 0.5, 0.06, ["ink", 0])
}
/** The plate of a path as its numbers have it (LOOKS in paths.mjs): a square, or a tag with a cut corner. */
const outlineOf = (mark, half) =>
    mark === "order"
        ? [[-half, -half], [half, -half], [half, half * 0.35], [half * 0.35, half], [-half, half]] // prettier-ignore
        : [[-half, -half], [half, -half], [half, half], [-half, half]] // prettier-ignore

/** What lies on the cart at each step, as [x, y, z, width, height, depth]: each step has what the one before has. */
const LAYERS = [
    [[-0.1, 0, 0.12, 0.52, 0.34, 0.54]],
    [
        [-0.17, 0, -0.44, 0.4, 0.36, 0.46],
        [0.22, 0, -0.42, 0.3, 0.28, 0.5],
        [0.05, 0.36, -0.36, 0.5, 0.28, 0.42]
    ],
    [
        [0.02, 0.35, 0.14, 0.62, 0.34, 0.54],
        [-0.04, 0.68, -0.14, 0.56, 0.32, 0.6],
        [0.02, 1.01, -0.1, 0.36, 0.24, 0.36]
    ]
]

/** What is on a cart: the load of its reading, a pennant where it is known only that something waits, the notched red tag of what is late, and
 *  the folded trestle of a reading that failed. Drawn about the cart's own middle; nothing for one where nothing waits. */
export function drawCartLoad(mesh, {mark = "bale", state, value, late, normal}) {
    if (state === "failed") {
        mesh.at(0, BED, -0.1, 0, () => trestle(mesh, [0.7, 0.7]))
        return
    }
    if (state !== "ok") return
    if (value == null) {
        pennant(mesh)
        return
    }
    const {box, band} = TRADES[mark]
    LAYERS.slice(0, stepsOf({value, normal})).forEach((layer, step) =>
        layer.forEach(([x, y, z, wide, high, deep], at) =>
            mesh.at(x, BED + y, z, ((at * 7 + step * 5) % 5) * 0.03 - 0.06, () => {
                mesh.box(0, 0, 0, wide, high, deep, [box[0], box[1] + ((at + step) % 3) * 0.5], {skip: "bottom"})
                mesh.box(0, high * 0.42, 0, wide + 0.02, 0.05, deep + 0.02, band, {skip: "bottom"})
                mesh.box(0, 0.01, 0, 0.05, high, deep + 0.02, band, {skip: "bottom"})
            })
        )
    )
    if (late > 0) lateTag(mesh, LATE, stepsOf({value: late}), 0.4)
}
/** Where the tag of what is late hangs on a cart. */
export const LATE = [0.78, 0.95, 0.42]
const pennant = mesh => {
    const {x, z, top} = POST
    mesh.box(x, top + 0.2, z, 0.05, 0.75, 0.05, ["oakDark", 4], {skip: "bottom"})
    const cloth = [[x, top + 0.93, z], [x, top + 0.5, z], [x - 0.78, top + 0.68, z + 0.08]] // prettier-ignore
    mesh.faceTo(cloth, [0, 0, 1], ["clothRed", 5])
    mesh.faceTo(cloth, [0, 0, -1], ["clothRed", 4])
}

/** The load of the barn's sling, a crate for each step of the reading that the cart at the landing has too; its foot is the pan. */
export function buildLoad(reading) {
    const crates = reading?.state === "ok" ? stepsOf(reading) : 0
    if (!crates) return null
    return meshOf(mesh => {
        const at = [
            [-0.24, 0, 0.05, 0.62, 0.1],
            [0.32, 0, -0.12, 0.5, 0.5],
            [-0.04, 0.5, 0, 0.5, -0.3]
        ]
        at.slice(0, crates).forEach(([x, y, z, size, turn], index) =>
            mesh.at(x, y, z, turn, () => {
                mesh.box(0, 0, 0, size, size * 0.8, size * 0.85, ["straw", 4 + index * 0.5], {skip: "bottom"})
                for (const level of [0.05, 0.6]) mesh.box(0, size * level, 0, size + 0.04, size * 0.14, size * 0.85 + 0.04, ["oakDark", 5], {skip: "bottom"}) // prettier-ignore
            })
        )
    })
}
