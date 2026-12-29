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
import {amount, isPoint, sound} from "./theme.mjs"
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
 * reading: {kind, look, state, value, of, other, before, normal, unit, late, rows}. Answers arrays (mesh.mjs) with `hang`, the height of its hook, or null where there is nothing to see: a kind that is not
 * known, no reading, and one that is missing.
 */
export function buildDecoration(reading, theme = MILLRACE_ROOMS) {
    const {kind, state} = reading
    if (!STATES.includes(state) || state === "missing") return null
    return theme.use("look", keysOf(kind, reading.look), (look, isBase) => drawn(look, reading, isBase))
}
/** How far beside a thing its seal and its tag may be, and how large a thing may be each way, in metres. */
const BESIDE = 0.4,
    MOST = 3
/** How far a seal and a tag reach from their place: [to the left and the right, down and up, back and forward]. */
const SEAL = [[-0.17, 0.17], [0, 0.32], [-0.22, 0.06]], // prettier-ignore
    TAG = [[-0.17, 0.17], [-0.3, 0.08], [-0.05, 0.25]] // prettier-ignore
/** Whether a mark can be there: near what is drawn, {min, max}, and before, beside or over it, never within or behind it, where nobody would see it. */
function isSeenAt(at, {min, max}, [across, up, out]) {
    if (!isPoint(at) || at[1] < 0 || at.some((value, axis) => value < min[axis] - BESIDE || value > Math.max(max[axis], axis === 1 ? 0.1 : -MOST) + BESIDE)) return false // prettier-ignore
    const [x, y, z] = at,
        fine = 0.03
    return (
        x + across[1] <= min[0] + fine ||
        x + across[0] >= max[0] - fine ||
        y + up[0] >= max[1] - fine ||
        z + out[0] >= max[2] - fine
    )
}
/** Where the marks of somebody else's look are, and the ground they are about: by what it drew, as its `size` is only what it says of itself. */
function marksOf({size, tagAt, sealAt}, own) {
    const [w, h, d] = size,
        box = own?.triangles ? own.bounds : {min: [-w / 2, 0, -d / 2], max: [w / 2, h, d / 2]},
        {min, max} = box,
        middle = axis => (min[axis] + max[axis]) / 2
    if (min.some((low, axis) => max[axis] - low > MOST || Math.abs(middle(axis)) > MOST))
        throw new Error(`it is larger than ${MOST} m`)
    return {
        sealAt: isSeenAt(sealAt, box, SEAL) ? sealAt : [middle(0), 0.1, max[2] - SEAL[2][0]],
        tagAt: isSeenAt(tagAt, box, TAG) ? tagAt : [max[0] - TAG[0][0], 0.42, middle(2) + (max[2] - min[2]) * 0.3],
        at: [middle(0), 0, middle(2)],
        size: min.map((low, axis) => (axis === 1 ? Math.max(max[1], 0.1) : max[axis] - low))
    }
}
/** The six states are drawn here about what a look draws, whoever brought it. Where the seal and the tag are such a one may say, but not that they are
 *  nowhere: only what is built in may be without a seal, as it draws nothing in a way of its own. */
function drawn(look, {kind, look: name, state, value = 0, of, other, before, normal, late = 0, rows = []}, isBase = true) {
    const {size, draw, hang = 0} = look,
        isZero = state === "zero" || (state === "ok" && !value && !late && !other && !before),
        among = isZero ? 0 : value
    if (!isBase) {
        if (!isPoint(size) || !size.every(one => one > 0 && one <= MOST))
            throw new Error(`it has no size of up to ${MOST} m each way`)
        amount(hang, "what it hangs from", 0, MOST)
    }
    const made = meshOf(mesh => {
        if (state === "failed") {
            trestle(mesh, size)
            return
        }
        if (state === "withheld") {
            lacedCover(mesh, size)
            return
        }
        const told = {
            random: randomOf(`${kind} ${name}`),
            value: among,
            level: stepOf(among, normal || undefined),
            share: shareOf(among, of),
            of,
            other: isZero ? 0 : other,
            before: isZero ? 0 : before,
            rows: isZero && !["progress", "model", "pegs"].includes(kind) ? [] : rows
        }
        let marks = {tagAt: [size[0] / 2 + 0.16, 0.42, size[2] * 0.3], sealAt: [0, 0.1, size[2] / 2 + 0.03], at: [0, 0, 0], size}
        if (isBase) {
            draw(mesh, told)
            marks = {
                ...marks,
                ...(look.tagAt ? {tagAt: look.tagAt} : {}),
                ...(look.sealAt !== undefined ? {sealAt: look.sealAt} : {})
            }
        } else {
            const own = meshOf(one => draw(one, told))
            if (among > 0 && !own.triangles) throw new Error(`it draws nothing for ${among}`)
            marks = marksOf(look, sound(own))
            mesh.append(own)
        }
        if (isZero && marks.sealAt) zeroSeal(mesh, marks.sealAt)
        if (late > 0 && !isZero) lateTag(mesh, marks.tagAt, stepOf(late))
        if (state === "stale") mesh.group(() => clockSleeve(isBase ? mesh : mesh.translate(...marks.at), marks.size))
    })
    // of whoever drew it, which need not be the first that has a look of the name
    return Object.defineProperty(made, "hang", {value: hang})
}
