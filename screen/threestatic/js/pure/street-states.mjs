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
// What the street says of a reading, whoever draws it: that it failed, that something is late, that a count is old, and that something waits at all. A
// look has the baskets, the loads and what stands on the boards, and draws what waits; the marks of the rest are drawn here, about what it drew, as
// decorations.mjs has those of the rooms. What is built in draws its own, which are the same.
import {LATE, stepsOf} from "./carts.mjs"
import {lateTag} from "./marks.mjs"
import {meshOf} from "./mesh.mjs"
import {BOARD} from "./signs.mjs"
import {drawOld} from "./street.mjs"
import {arrays} from "./theme.mjs"
import {MILLRACE} from "./theme-millrace.mjs"

const isBuiltIn = (theme, slot, key) => theme.find(slot, key) === MILLRACE.find(slot, key)
const hasFailed = reading => reading?.state === "failed"

/** What waits as the first draws it who can; there: the same as it is built in. Who draws nothing where there is something to say has not drawn it, and
 *  the next is asked. */
const waiting = (theme, slot, key, there, draw) =>
    theme.use(slot, [key], (built, isBase) => {
        const own = isBase ? there : draw(built)
        if (!own?.triangles) throw new Error("it draws nothing for what waits")
        return own
    })
/** Draws what waits into a mesh; answers how far it reaches where somebody else than what is built in drew it, or null. */
export function drawWaiting(theme, slot, key, mesh, ...args) {
    const drawn = draw => meshOf(own => draw(own, ...args)),
        there = isBuiltIn(theme, slot, key) ? null : drawn(MILLRACE.find(slot, key) || (() => {}))
    // where nothing waits a look may have something to show for that
    if (!there?.triangles) return void theme.draw(slot, [key], mesh, ...args)
    const made = waiting(theme, slot, key, there, drawn)
    mesh.append(made)
    return made.bounds
}
/** What hangs on the barn's sling of the cart at the landing, as arrays or null. */
export function loadOf(theme, reading) {
    const there = MILLRACE.build("ground", ["load"], reading)
    return isBuiltIn(theme, "ground", "load") || !there
        ? there
        : waiting(theme, "ground", "load", there, build => arrays(build(reading)))
}

/** What waits at a door. mark: markOf's answer (map.mjs). */
export function drawDoorstep(theme, mesh, mark, seed) {
    if (mark.failed || isBuiltIn(theme, "ground", "basket")) return void MILLRACE.draw("ground", ["basket"], mesh, mark, seed)
    const bounds = drawWaiting(theme, "ground", "basket", mesh, {...mark, stale: false}, seed)
    if (mark.stale) drawOld(mesh, bounds)
}

/** By kind of what stands in the street: what is left of what is told for who draws it, null for nothing, and what is drawn beside it: (mesh, how
 *  far what somebody else drew reaches). */
const MARKED = {
    handcart({id}, told) {
        const load = told.loads.get(id)
        if (hasFailed(load)) return {left: null}
        if (!(load?.state === "ok" && load.late > 0)) return {left: told}
        return {
            left: {...told, loads: new Map(told.loads).set(id, {...load, late: 0})},
            // beside what somebody else has on it, however large
            marks: (mesh, bounds) =>
                lateTag(
                    mesh,
                    [Math.max(LATE[0], (bounds?.max[0] ?? 0) + 0.2), ...LATE.slice(1)],
                    stepsOf({value: load.late}),
                    0.4
                )
        }
    },
    "job-board"(object, told) {
        const {lists = [], slips = []} = told.jobs || {},
            late = slips.filter(slip => slip.late).length,
            failed = lists.filter(hasFailed)
        if (!late && !failed.length) return {left: told}
        return {
            left: {...told, jobs: {...told.jobs, lists: lists.filter(list => !hasFailed(list)), slips: slips.map(slip => ({...slip, late: false}))}}, // prettier-ignore
            marks(mesh, bounds) {
                if (late)
                    lateTag(
                        mesh,
                        [Math.min(-BOARD.wide / 2 - 0.3, (bounds?.min[0] ?? 0) - 0.2), 1.3, 0.2],
                        stepsOf({value: late}),
                        0.4
                    )
                // of a list that failed alone it draws the mark alone
                if (failed.length) MILLRACE.draw("standing", ["job-board"], mesh, object, {...told, jobs: {lists: failed}})
            }
        }
    },
    hourglass: (object, told) => ({left: hasFailed(told.terrace.month) ? null : told}),
    beacon: (object, told) => ({left: hasFailed(told.terrace.checks) ? null : told})
}
/** What stands on a thing of the street and is the person's own to read. told: as STANDING has it (town-parts.mjs). */
export function drawStanding(theme, mesh, object, told) {
    const {kind} = object
    if (isBuiltIn(theme, "standing", kind)) return void MILLRACE.draw("standing", [kind], mesh, object, told)
    const {left, marks} = MARKED[kind]?.(object, told) || {left: told}
    if (!left) return void MILLRACE.draw("standing", [kind], mesh, object, told)
    const bounds = drawWaiting(theme, "standing", kind, mesh, object, left)
    marks?.(mesh, bounds)
}
