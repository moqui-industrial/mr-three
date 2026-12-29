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
// The parts of what lies over the town that are not the page's own (screen/village/Town.qvue): the way back from a screen that is open over
// the town, which must be there when the town's page is not, and the stick for a finger. Styles: css/three-world.css.
import {satchelButton} from "./satchel.mjs"
import {readTalk} from "./talk-page.mjs"

const t = (text, values) => window.moqui.t(text, values)

/** The button that closes the screen over the town: beside the frame's left corner, or a bar under the page where it fills a phone. What the
 *  shell opens beside or over a page (a call, the tray, Assist, a window) comes from the right, so it is never under that.
 *  three-boot.js makes it once, with the first screen that is framed; venue.mjs has one of its own, which says so (wayBack), without a shell. */
export function returnBar(three, shell = window.moqui.webrootVue) {
    const button = document.createElement("button"),
        icon = document.createElement("span"),
        text = document.createElement("span")
    button.type = "button"
    button.className = "m-three-return"
    // where it is a bar at the foot, as on a phone, what of a call lies over a page stands above it (webroot js/WebrootCall.js)
    button.dataset.pageFoot = ""
    // of the town, and not of the page it stands beside: nothing is counted of it (js/WebrootRum.js), nor of those below
    button.dataset.noAnalytics = ""
    icon.className = "m-three-return-icon"
    icon.setAttribute("aria-hidden", "true")
    button.append(icon, text)
    button.hidden = true
    button.addEventListener("click", () => three.closeScreen())
    // what of the town goes on behind the page, or is of use there
    const beside = shell ? [satchelButton(three, shell), earButton(three, button)] : []
    document.body.append(button, ...beside.map(({element}) => element))
    // it stands beside the frame, whose edges move with the drawers and the windows: that of the page, or of an Assist canvas in its place
    const frames = () => [...document.querySelectorAll(".m-layout-page, .m-assist-canvas")]
    const place = () => {
        const frame = !button.hidden && frames().find(one => one.getClientRects().length),
            rect = frame && frame.getBoundingClientRect()
        if (!rect) return
        for (const {style} of [button, ...beside.map(({element}) => element)]) {
            style.setProperty("--m-three-x", Math.round(rect.left) + "px")
            style.setProperty("--m-three-y", Math.round(rect.top) + "px")
        }
    }
    const watch = new ResizeObserver(place)
    const update = () => {
        const isOpen = !!three.framed
        button.hidden = !isOpen
        button.title = text.textContent = three.wayBack || (three.room ? t("Back to the room##Town") : t("Back to the town"))
        // the town has one and a meeting has one, and only one of them is there at a time
        document.body.classList.toggle("m-three-returns", !!document.querySelector(".m-three-return:not([hidden])"))
        watch.disconnect()
        // the room of both too, as a canvas comes and goes
        if (isOpen) for (const one of document.querySelectorAll("#m-canvas, .m-layout-page")) watch.observe(one)
        for (const one of beside) one.update()
        place()
    }
    window.addEventListener("resize", place)
    update()
    return {
        button,
        update,
        dispose() {
            window.removeEventListener("resize", place)
            watch.disconnect()
            document.body.classList.remove("m-three-returns")
            button.remove()
            for (const one of beside) {
                one.dispose()
                one.element.remove()
            }
        }
    }
}

/** That they go on hearing who is near while a page lies over the town, and the way to end it there: a press on it, or L as in the town. There only for as
 *  long as they listen: turned on again it is in the town, where what is to be known of it stands. back: what has the focus after it. */
// hemp: mr-three:outline/TownWalk#etalk
function earButton(three, back) {
    const element = document.createElement("button"),
        [icon, words, text, stop, key] = ["i", "span", "span", "b", "kbd"].map(name => document.createElement(name)),
        said = document.createElement("span")
    element.type = "button"
    element.className = "m-three-ear"
    element.dataset.noAnalytics = ""
    element.hidden = true
    icon.className = "q-icon notranslate material-symbols-outlined"
    icon.setAttribute("aria-hidden", "true")
    key.className = "m-kbd"
    key.setAttribute("aria-hidden", "true")
    key.textContent = "L"
    stop.textContent = t("Stop")
    words.append(text, " ", stop, " ", key)
    element.append(icon, words)
    element.setAttribute("aria-keyshortcuts", "L")
    said.className = "m-visually-hidden"
    said.setAttribute("role", "status")
    document.body.append(said)
    let off = null,
        of = null,
        offKeys = null
    const end = () => {
        const isHere = document.activeElement === element
        three.village.voices.listen(false)
        said.textContent = t("You hear nobody any more")
        if (isHere) back.focus({preventScroll: true})
    }
    const {keymap} = window.moqui
    // a page that has a key L of its own keeps it
    const isFree = () => !keymap.screenBindings().some(({keys}) => keys === "l")
    const update = () => {
        const {village} = three
        if (village !== of) {
            if (off) off()
            of = village
            off = village && village.on ? village.on((one, what) => what === "voices" && update()) : null
        }
        const talk = three.framed && village ? readTalk(village) : null
        element.hidden = !(talk && talk.listen.isOn)
        if (element.hidden) {
            if (offKeys) offKeys()
            offKeys = null
            return
        }
        said.textContent = ""
        icon.textContent = talk.icon.replace("sym_o_", "")
        text.textContent = talk.label
        if (!offKeys && keymap)
            offKeys = keymap.registerScope("Village", [
                {keys: "l", action: "listen", label: t("Talk: hear who is near, or no longer"), when: isFree, run: end}
            ])
    }
    element.addEventListener("click", end)
    return {
        element,
        update,
        dispose() {
            if (off) off()
            if (offKeys) offKeys()
            said.remove()
        }
    }
}

/** Walking with a finger: `element` is the ring, its first child the knob. steer([x, z] | null, {run}) is the village's: x to the right, z
 *  toward the viewer; pushed to the edge the person runs. Answers the function that lets go of it. */
export function stick(element, steer) {
    const knob = element.firstElementChild
    let id = null
    const move = event => {
        if (event.pointerId !== id) return
        const rect = element.getBoundingClientRect(),
            reach = rect.width / 2,
            [x, y] = [event.clientX - rect.left - reach, event.clientY - rect.top - reach],
            far = Math.hypot(x, y) || 1,
            part = Math.min(1, far / reach)
        knob.style.transform = `translate(${(x / far) * part * reach * 0.6}px, ${(y / far) * part * reach * 0.6}px)`
        steer(part < 0.18 ? null : [(x / far) * part, (y / far) * part], {run: far > reach * 0.9})
    }
    const end = event => {
        if (event && event.pointerId !== id) return
        id = null
        knob.style.transform = ""
        steer(null, {})
    }
    const start = event => {
        if (id !== null) return
        id = event.pointerId
        element.setPointerCapture(id)
        event.preventDefault()
        move(event)
    }
    const on = [
        ["pointerdown", start],
        ["pointermove", move],
        ["pointerup", end],
        ["pointercancel", end],
        ["lostpointercapture", end]
    ]
    for (const [name, listener] of on) element.addEventListener(name, listener)
    return () => {
        for (const [name, listener] of on) element.removeEventListener(name, listener)
        if (id !== null) end()
    }
}
