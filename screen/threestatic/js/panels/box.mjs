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
// The box preset's checked view and its text: boxes to scale, each a button of the list under the picture.
//
// A preset is two modules, named in PRESETS of js/three-view.js:
//   js/panels/<preset>.mjs, this one, has no three.js. It comes with the first viewer of its kind on a page and exports
//     read(raw)              the view, checked (given.mjs has what checks it), or null when there is nothing to show. Required
//     begin(view, state)     the state to start with, for a view that comes: a color, a step, a mode. {} without it. state is what
//                            was there under the view before it, {} at first
//     pictured(view, state)  whether the 3D picture is to be drawn. Always, without it. three.js comes with the first that is
//     said(view, id)         what is read out for a thing that is chosen, or null when no such thing can be
//     open(api, id, event)   goes to a thing's own page: what a double click on it in the picture does, and Enter once it is chosen.
//                            Without it neither does anything
//     controls(h, api)       its controls, in a line over the picture and with it on a full screen
//     flat(h, api)           what stands in the picture's place when there is none (pictured says no, or it failed), such as an SVG
//     panel(h, api)          the text under the picture
//     h is Vue's, and any of the last three may answer null. They are drawn again when the state changes. A fault in one is told
//     in the console, and the rest stands. api has
//       view, state          the checked view, and its own state with selected (an id or ""), phase (of the picture: text, loading,
//                            drawn, failed) and full (over the whole screen)
//       set(changes)         changes the state; the picture hears of it, and nothing is loaded
//       select(id)           chooses a thing, and the camera goes there; "" for none, and back to all
//       say(text)            has a text read out to who does not see the picture
//       link(href, text)     a link in the app, or the text alone when href is no path of this server
//       button(text, icon, onClick, more), list(items, more)   a round button and the list of facts, as the box viewer has them
//       L(text, values)      a text in the user's language
//   js/views/<preset>.mjs draws the picture; js/views/box.mjs says what it exports.
import {L, countOf, itemsOf, sizeOf, textOf} from "./given.mjs"

export function read(raw) {
    const items = itemsOf(raw.items, item => {
        const size = sizeOf(item.size)
        return {
            size,
            sizeText: textOf(item.sizeText),
            metricText: textOf(item.metricText),
            volumeText: textOf(item.volumeText),
            note: textOf(item.note) || (size ? "" : L("No size that can be drawn"))
        }
    })
    if (!items.length) return null
    const {height, label} = raw.reference && typeof raw.reference === "object" ? raw.reference : {}
    return {
        items,
        reference: height > 0 && height < Infinity ? {height: +height, label: textOf(label)} : null,
        more: countOf(raw.more)
    }
}

export const pictured = view => view.items.some(({size}) => size)

export function said(view, id) {
    const item = view.items.find(one => one.id === id && one.size)
    return item ? item.label + (item.sizeText ? ": " + item.sizeText : "") : null
}

export const panel = (h, {view, list}) => list(view.items, view.more)
