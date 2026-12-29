/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// A record is put into the satchel from its own page: a button beside the way back (hud.mjs), where a page lies over the town and the shell
// knows of what record it is ($root.screenRecord). What is in the satchel is shown by tracker.mjs, and kept by the server (Tracker.js).
// hemp: mr-three:outline/TownWalk#esatc
const t = (text, values) => window.moqui.t(text, values)

/** The button, for the bar it stands in: {element, update, dispose}. update is called as another page is opened. */
export function satchelButton(three, shell) {
    const button = document.createElement("button"),
        icon = document.createElement("i")
    button.type = "button"
    button.className = "m-three-keep"
    button.dataset.noAnalytics = ""
    icon.className = "q-icon notranslate material-symbols-outlined"
    icon.setAttribute("aria-hidden", "true")
    icon.textContent = "backpack"
    button.append(icon)
    button.hidden = true
    const tracker = () => three.village && three.village.tracker
    let off = null,
        of = null,
        isAsked = false
    const update = () => {
        const {village} = three,
            record = shell.screenRecord,
            kept = tracker()
        // another town than the one that was listened to
        if (village !== of) {
            if (off) off()
            of = village
            off = village && village.on ? village.on((one, what) => what === "hud" && update()) : null
        }
        // who opened the page itself has not been in the town yet
        if (three.framed && record && kept && !kept.hud && !kept.isRead && !isAsked) {
            isAsked = true
            kept.read()
        }
        button.hidden = !(three.framed && record && kept && kept.satchel)
        if (button.hidden) return
        const isIn = kept.isPinned(record),
            title = record.title || record.id
        button.setAttribute("aria-pressed", isIn ? "true" : "false")
        button.setAttribute("aria-label", isIn ? t("Take out: {title}", {title}) : t("Put into the satchel: {title}", {title}))
        button.title = isIn ? t("Take out of the satchel") : t("Put into the satchel")
    }
    button.addEventListener("click", async () => {
        const {screenRecord: record} = shell,
            {text, isRefused} = await tracker().pin(record)
        // over a page there is no line of the town's to say it in
        if (isRefused) window.moqui.notifyMessages(null, text)
        update()
    })
    const unwatch = shell.$watch ? shell.$watch("screenRecord", update) : () => {}
    return {
        element: button,
        update,
        dispose() {
            unwatch()
            if (off) off()
        }
    }
}
