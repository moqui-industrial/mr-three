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
// What a meeting shows on its furniture, as arrays in the frame of its place in the layout: the quill that writes while it is written down, the page
// of the agenda, the glass with the time that is left, the tokens of who wants to speak, and the book of the notes. Each has a form of its own for
// each state, so that no color alone says it; what they say in words is the page's.
import {flat, low, plate} from "./fitting.mjs"
import {LEAN, leaning, sheet} from "./marks.mjs"
import {buildDecoration} from "./decorations.mjs"
import {meshOf} from "./mesh.mjs"

/** The pegs of the speakers' rail: how many, and how far apart. Of more hands than these the last one says how many more there are. */
export const PEGS = {count: 6, pitch: 0.36}
/** Milliseconds before the end from which a sandglass runs: the whole of it is an hour. */
const HOUR = 3600000

/** A quill, its point at the origin, that leans to the right. The stage moves it. */
export const buildQuill = () =>
    meshOf(mesh => {
        mesh.beam([0, 0, 0], [0.09, 0.2, -0.02], 0.025, 0.02, ["ink", 2], flat)
        mesh.beam([0.09, 0.2, -0.02], [0.3, 0.62, -0.06], 0.025, 0.02, ["straw", 6], flat)
        // the vane, wider on one side of the shaft
        const at = (along, out) => [0.09 + 0.21 * along + out * 0.9, 0.2 + 0.42 * along - out * 0.45, -0.02 - 0.04 * along]
        for (const [a, b, c, d] of [[[0.2, 0], [0.34, 0.09], [0.86, 0.1], [1.1, 0]], [[0.12, 0], [1.1, 0], [0.9, -0.055], [0.3, -0.05]]]) for (const side of [1, -1]) mesh.faceTo([at(...a), at(...b), at(...c), at(...d)], [0, 0.3, side], ["paper", side > 0 ? 6.4 : 5]) // prettier-ignore
    })
/** What lies on the scribe's slope: a sheet with writing on it, or an empty one under a ruler. */
export const buildRecord = isWritten =>
    meshOf(mesh =>
        leaning(
            mesh,
            [0, 0, 0],
            () => {
                sheet(mesh, 0.5, 0.56, {lines: isWritten ? [0.7, 0.95, 0.9, 0.95, 0.5] : [], shade: 6})
                if (!isWritten) mesh.box(0, 0.24, 0.03, 0.56, 0.07, 0.03, ["oak", 6])
            },
            FLAT
        )
    )
/** The page of the agenda, or the bare slope with its brass weight where there is no event. */
export const buildAgenda = hasEvent =>
    meshOf(mesh =>
        leaning(
            mesh,
            [0, 0, 0],
            () => {
                if (hasEvent) {
                    sheet(mesh, 0.66, 0.62, {lines: [0.5, 0.95, 0.85, 0.9], shade: 6, rule: ["clothRed", 5]})
                    mesh.box(0, 0.58, 0.03, 0.2, 0.07, 0.04, ["brass", 5.6])
                } else mesh.group(() => plate(mesh.translate(0, 0.12, 0), 0.08, 0.06, ["brass", 5.6], {side: ["brass", 3.6]}))
            },
            FLAT
        )
    )
/** A slope of 0.26 m over its depth: the sheets lie on it. */
const FLAT = Math.PI / 2 - 0.36

/** In how many steps the sand runs, and in which one it is with so many milliseconds left; null without an end, 0 after it. */
export const SANDS = 12
export const sandOf = left => (left === null ? null : left <= 0 ? 0 : Math.max(1, Math.min(SANDS, Math.ceil((left / HOUR) * SANDS)))) // prettier-ignore
/** The milliseconds until it is in the next step, with so many left of them all. */
export const sandUntil = left => Math.min(HOUR, left - ((sandOf(left) - 1) * HOUR) / SANDS)
/** The sandglass at one of these steps: it runs, or it lies on its side once the end has passed. */
export const buildSand = step =>
    step > 0
        ? buildDecoration({kind: "timeleft", look: "hourglass", state: "ok", value: step, of: SANDS})
        : meshOf(mesh => {
              mesh.group(() => {
                  mesh.translate(0.33, 0.23, 0).rotateZ(Math.PI / 2)
                  mesh.append(buildDecoration({kind: "timeleft", look: "hourglass", state: "ok", value: 0.01, of: SANDS}))
              })
          })

/** The bare pegs. */
export const buildPegs = () =>
    meshOf(mesh => {
        for (let at = 0; at < PEGS.count; at++) {
            const x = pegAt(at)
            mesh.beam([x, 0, 0], [x, 0.03, 0.16], 0.045, 0.045, ["brass", 5], flat)
        }
    })
const pegAt = at => (at - (PEGS.count - 1) / 2) * PEGS.pitch
/** The token of each hand that is up, from the left in their order: {person, more, isFirst, at, wide}, `at` the middle of its lower edge in the room for the
 *  rail's place, and how wide. The next to speak has the largest, held out; the last one stands for all there is no peg for. */
export function tokensOf(hands, {at: [x, y, z], turn = 0}) {
    const {count} = PEGS,
        isMore = hands.length > count,
        [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    return hands.slice(0, count).map((person, index) => {
        const isLast = isMore && index === count - 1,
            [along, out, wide] = [pegAt(index), index ? 0.3 : 0.38, index ? 0.45 : 0.56]
        return {
            person: isLast ? null : person,
            more: isLast ? hands.length - count + 1 : 0,
            isFirst: !index,
            at: [x + along * cos + out * sin, y - wide * 0.62, z - along * sin + out * cos],
            wide
        }
    })
}
/** What is over the big screen while the meeting is recorded: a red lamp in a dark ring. */
export const buildRecorded = () =>
    meshOf(mesh =>
        leaning(
            mesh,
            [0, 0, 0],
            () => {
                mesh.box(0, -0.12, -0.02, 0.1, 0.2, 0.06, ["iron", 3])
                mesh.translate(0, 0.27, 0)
                plate(mesh, 0.28, 0.06, ["ink", 1], {sides: 20, side: ["iron", 3]})
                mesh.group(() => mesh.translate(0, 0, 0.06).ring(0.22, 0.28, 0.03, 20, ["paper", 6.4], {skip: "back"}))
                mesh.translate(0, 0, 0.06)
                plate(mesh, 0.15, 0.05, ["clothRed", 4.2], {sides: 18, side: ["clothRed", 3]})
            },
            LEAN * 0.45
        )
    )
/** The meeting's notes: an open book with writing and a ribbon, or a closed one where no page is bound to the room. */
export const buildNotes = hasNotes =>
    meshOf(mesh => {
        if (!hasNotes) {
            mesh.box(0, 0, 0, 0.5, 0.11, 0.62, ["clothBlue", 4], {...low, chamfer: 0.015})
            mesh.box(0, 0.03, 0.008, 0.46, 0.05, 0.62, ["paper", 5.6], low)
            return
        }
        for (const side of [-1, 1])
            mesh.group(() => {
                mesh.translate(side * 0.28, 0, 0).rotateZ(side * 0.1)
                mesh.box(0, 0, 0, 0.56, 0.03, 0.7, ["clothBlue", 4], low)
                mesh.box(0, 0.03, 0, 0.52, 0.045, 0.64, ["paper", 6], low)
                for (let line = 0; line < 5; line++) mesh.box(-0.02 * side, 0.076, -0.23 + line * 0.11, 0.4 - (line % 3) * 0.07, 0.004, 0.028, ["ink", 5], low) // prettier-ignore
            })
        mesh.box(0.05, 0.085, 0.2, 0.05, 0.012, 0.46, ["clothRed", 5], low)
    })
