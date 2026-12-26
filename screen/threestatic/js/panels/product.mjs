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
// The product preset's checked view and its text: one product at its recorded size, beside a thing everyone knows that the viewer may
// change. The interface is js/panels/box.mjs's.
import {L, itemsOf, isNumber, sizeOf, textOf} from "./given.mjs"

/** The things that can be drawn (js/pure/known-things.mjs), with the icon of each. */
const ICONS = {person: "sym_o_person", chair: "sym_o_chair", book: "sym_o_menu_book", cup: "sym_o_coffee", coin: "sym_o_paid"}

export function read(raw) {
    const [item] = itemsOf(raw.items, given => {
        const size = sizeOf(given.size)
        return {
            size,
            round: given.shape === "cylinder",
            sides: (Array.isArray(given.sides) ? given.sides : []).map(textOf),
            sizeText: textOf(given.sizeText),
            metricText: textOf(given.metricText),
            volumeText: textOf(given.volumeText),
            note: textOf(given.note) || (size ? "" : L("No size that can be drawn")),
            hint: size && raw.kind !== "shipping" ? L("Drawn from the recorded size. The shape is not known.") : ""
        }
    })
    if (!item) return null
    const references = itemsOf(raw.references, ({height}) => ({height: isNumber(height) && height > 0 ? height : 0})).filter(
        ({id, height}) => Object.hasOwn(ICONS, id) && height
    )
    return {
        item,
        kind: raw.kind === "shipping" ? "shipping" : "product",
        references,
        reference: references.some(({id}) => id === raw.reference) ? raw.reference : ""
    }
}

// What was chosen by hand for a product, kept while the page is: a save, and the shell too, load the screen again under it.
const chosen = new Map()
export function begin({item, references, reference}) {
    const own = chosen.get(item.id)
    return {beside: references.some(({id}) => id === own) ? own : reference}
}
export const pictured = ({item}) => !!item.size

export function controls(h, {L, view, state, set, button}) {
    if (!view.item.size || !view.references.length || state.phase === "failed") return null
    const choose = id => {
        chosen.set(view.item.id, id)
        set({beside: id})
    }
    return [
        h("div", {class: "m-three-view-choice", role: "group", "aria-label": L("Compare with")}, [
            h("span", {class: "m-three-view-choice-name", "aria-hidden": "true"}, L("Compare with")),
            view.references.map(({id, label}) =>
                button(label, ICONS[id], () => choose(id), {"aria-pressed": state.beside === id ? "true" : "false"})
            )
        ])
    ]
}

export const panel = (h, {view, list}) => list([view.item])
