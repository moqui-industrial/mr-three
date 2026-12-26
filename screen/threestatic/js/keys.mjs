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
// The walking keys held down: W A S D and the arrows, run with Shift. A key that is only touched goes one step, and none counts while
// something is typed, a dialog or a menu is open, or an element that has keys of its own ([data-three-keys]) has the focus.
const WAYS = {
    w: [0, -1],
    a: [-1, 0],
    s: [0, 1],
    d: [1, 0],
    ArrowUp: [0, -1],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowRight: [1, 0]
}
const TAP = 130
const OWN =
    "input, textarea, select, [contenteditable], [role=menu], [role=listbox], [data-three-keys], .q-dialog, .q-menu, #m-tray"

/** isOn(): whether the town takes keys now. steer([x, z] | null, {run}): x to the right, z toward the viewer. Answers what ends it. */
export function walkingKeys({isOn, steer}) {
    const held = new Map()
    let run = false,
        steering = false
    const push = () => {
        const sum = [0, 1].map(axis => [...held.keys()].reduce((all, key) => all + WAYS[key][axis], 0)),
            long = Math.hypot(...sum)
        if (!long && !steering) return
        steering = !!long
        steer(long ? sum.map(way => way / long) : null, {run})
    }
    const release = () => {
        for (const {timer} of held.values()) clearTimeout(timer)
        held.clear()
        push()
    }
    const down = event => {
        // a key that is let go while one of these is down is not reported
        if (event.ctrlKey || event.metaKey || event.altKey) {
            release()
            return
        }
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
        if (key === "Shift") {
            run = true
            push()
            return
        }
        if (!WAYS[key] || !isOn() || event.defaultPrevented) return
        const target = event.target
        if ((target && target.closest && target.closest(OWN)) || document.querySelector(".q-dialog, .q-menu")) return
        event.preventDefault()
        event.stopPropagation()
        run = event.shiftKey
        const last = held.get(key)
        if (last) clearTimeout(last.timer)
        held.set(key, {since: last && !last.timer ? last.since : event.timeStamp})
        push()
    }
    const up = event => {
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
        if (key === "Shift") {
            run = false
            push()
            return
        }
        const one = held.get(key)
        if (!one || one.timer) return
        one.timer = setTimeout(
            () => {
                held.delete(key)
                push()
            },
            Math.max(0, TAP - (event.timeStamp - one.since))
        )
    }
    const on = [
        [document, "keydown", down, true],
        [document, "keyup", up, true],
        [window, "blur", release],
        [document, "visibilitychange", release]
    ]
    for (const [target, ...rest] of on) target.addEventListener(...rest)
    return {
        release,
        end() {
            release()
            for (const [target, ...rest] of on) target.removeEventListener(...rest)
        }
    }
}
