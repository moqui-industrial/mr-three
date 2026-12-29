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
// The decorations of a room: what a reading looks like, by its kind, its look and its state alone. Each stands on y = 0 about its own middle
// with its front to +z. A number is never drawn as an exact pile: it is on the label, and a pile has three steps. The words are the
// server's (sentenceOf in script/Room.js).
import {meshOf, randomOf} from "./mesh.mjs"
import {clockSleeve, lacedCover, lateTag, trestle, zeroSeal} from "./marks.mjs"
import {MILLRACE_ROOMS} from "./theme-millrace-rooms.mjs"

/** The six states of a reading. `missing` has no look: what is missing is not there. */
export const STATES = ["ok", "zero", "missing", "withheld", "stale", "failed"]
/** How many a pile shows for a number: 1 to 4, 5 to 19, 20 and more; or, where it is said what is normal there, {low, high}: less, that, and
 *  more. */
export const stepOf = (value, {low = 5, high = 19} = {}) => (!(value > 0) ? 0 : value < low ? 1 : value <= high ? 2 : 3)
/** How much of a whole, 0 to 1; null where it is not known. */
export const shareOf = (value, of) => (of > 0 && Number.isFinite(value) ? Math.min(1, Math.max(0, value / of)) : null)

const keysOf = (kind, look) => [`${kind}/${look}`, kind]
/** The look of a kind by its name, or the kind's first. */
export const lookOf = (kind, look, theme = MILLRACE_ROOMS) => theme.find("look", ...keysOf(kind, look))

/**
 * reading: {kind, look, state, value, of, other, before, normal, unit, late, rows}. Answers arrays (mesh.mjs), or null where there is nothing to see: a kind that is not
 * known, no reading, and one that is missing.
 */
export function buildDecoration(reading, theme = MILLRACE_ROOMS) {
    const {kind, state} = reading
    if (!STATES.includes(state) || state === "missing") return null
    return theme.use("look", keysOf(kind, reading.look), (look, isBase) => drawn(look, reading, isBase))
}
/** How far beside a thing its seal and its tag may be, in metres. */
const BESIDE = 0.3
/** The six states are drawn here about what a look draws, whoever brought it. Where the seal and the tag are such a one may say, but not that they are
 *  nowhere: only what is built in may be without a seal, as it draws nothing in a way of its own. */
function drawn(look, {kind, look: name, state, value = 0, of, other, before, normal, late = 0, rows = []}, isBase = true) {
    const {size, draw, hang = 0} = look,
        isThere = at =>
            isBase || (Array.isArray(at) && at.length === 3 && at.every((value, axis) => value >= (axis === 1 ? 0 : -size[axis] / 2 - BESIDE) && value <= (axis === 1 ? size[1] : size[axis] / 2) + BESIDE)), // prettier-ignore
        tagAt = look.tagAt && isThere(look.tagAt) ? look.tagAt : [size[0] / 2 + 0.16, 0.42, size[2] * 0.3],
        sealAt = look.sealAt !== undefined && isThere(look.sealAt) ? look.sealAt : undefined,
        isZero = state === "zero" || (state === "ok" && !value && !late && !other && !before)
    if (!(hang >= 0 && hang <= 3)) throw new Error("it hangs from nowhere")
    return meshOf(mesh => {
        if (state === "failed") {
            trestle(mesh, size)
            return
        }
        if (state === "withheld") {
            lacedCover(mesh, size)
            return
        }
        const amount = isZero ? 0 : value,
            told = {
                random: randomOf(`${kind} ${name}`),
                value: amount,
                level: stepOf(amount, normal || undefined),
                share: shareOf(amount, of),
                of,
                other: isZero ? 0 : other,
                before: isZero ? 0 : before,
                rows: isZero && !["progress", "model", "pegs"].includes(kind) ? [] : rows
            }
        if (isBase) draw(mesh, told)
        else {
            const own = meshOf(one => draw(one, told))
            if (amount > 0 && !own.triangles) throw new Error(`it draws nothing for ${amount}`)
            mesh.append(own)
        }
        if (isZero && sealAt !== null) zeroSeal(mesh, sealAt || [0, 0.1, size[2] / 2 + 0.03])
        if (late > 0 && !isZero) lateTag(mesh, tagAt, stepOf(late))
        if (state === "stale") clockSleeve(mesh, size)
    })
}
