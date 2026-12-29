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
// The packing preset's checked view and its steps (js/panels/box.mjs says what a panel is): one step at a time in words that can be
// read from where one packs, with a slider and buttons, over a picture of the box as it is after that step. The steps as a list are the
// page's own (template/PackWidgets.xml), and so are the answer and the box to choose.
import {L, countOf, isNumber, sizeOf, textOf} from "./given.mjs"

const {moqui, Vue} = globalThis
moqui.loadStylesheet("/threestatic/css/three-packing.css")

const placeOf = at => (Array.isArray(at) && at.length === 3 && at.every(side => isNumber(side) && side >= 0) ? at.slice() : null)

export function read(raw) {
    const box = raw.box && typeof raw.box === "object" ? raw.box : {}
    const size = sizeOf(box.size)
    const items = (Array.isArray(raw.items) ? raw.items : [])
        .filter(item => item && typeof item === "object")
        .map(item => ({
            label: textOf(item.label),
            sizeText: textOf(item.sizeText),
            where: textOf(item.where),
            turn: textOf(item.turn),
            size: sizeOf(item.size),
            at: placeOf(item.at)
        }))
        .map((item, index) => ({...item, id: String(index + 1), step: index + 1}))
    // a step that is left out would make all after it wrong
    if (!size || !items.length || items.some(item => !item.size || !item.at)) return null
    return {
        items,
        box: {label: textOf(box.label), size},
        count: Math.max(items.length, countOf(raw.count)),
        // the same plan of the same shipment: its step is kept while the page is loaded again after each scan
        plan: JSON.stringify([textOf(raw.key), size, items.map(({label, at}) => [label, at])])
    }
}

// ===== the step, kept for the tab =====

const KEPT = "mThreePacking"
function keptStep(plan) {
    try {
        const kept = JSON.parse(sessionStorage.getItem(KEPT)) || {}
        return kept.plan === plan ? kept.step : null
    } catch (err) {
        return null
    }
}
function keep(plan, step) {
    try {
        sessionStorage.setItem(KEPT, JSON.stringify({plan, step}))
    } catch (err) {
        /* a browser that keeps nothing starts with the whole box each time */
    }
}

/** The step after the last piece's, where all are in. */
const wholeOf = view => view.items.length + 1
export function begin(view, state) {
    const step = state.plan === view.plan ? state.step : keptStep(view.plan)
    const known = Number.isInteger(step) && step >= 1 && step <= wholeOf(view)
    return {plan: view.plan, step: known ? step : wholeOf(view)}
}

// ===== a step in words =====

const capital = text => text.charAt(0).toLocaleUpperCase() + text.slice(1)
export function wordsOf(view, step) {
    const item = view.items[step - 1]
    if (item)
        return {number: String(step), of: L("of {count}", {count: view.items.length}), name: item.label, size: item.sizeText,
            lines: [item.where, capital(item.turn)].filter(Boolean)} // prettier-ignore
    const placed = view.items.length
    return {
        number: String(placed),
        of: placed === 1 ? L("step") : L("steps"),
        name:
            view.count > placed
                ? L("{placed} of {count} pieces in the box", {placed, count: view.count})
                : placed === 1
                  ? L("The piece is in the box")
                  : L("All {count} pieces in the box", {count: placed}),
        size: "",
        lines: [L("Go through the steps from the first one.")]
    }
}

function go(api, step) {
    const {view} = api
    const to = Math.min(wholeOf(view), Math.max(1, step))
    if (to === api.state.step) return
    keep(view.plan, to)
    api.set({step: to})
    const {number, name, size, lines} = wordsOf(view, to)
    api.say([view.items[to - 1] ? L("Step {number}", {number}) : "", name, size, ...lines].filter(Boolean).join(L(". ##Town")))
}

export function controls(h, api) {
    const {view, state} = api
    const {step} = state
    const whole = wholeOf(view)
    const {number, of, name, size, lines} = wordsOf(view, step)
    const part = tag => Vue.resolveComponent(tag)
    // one that leads nowhere is not disabled, or it would lose the focus as it is pressed
    const button = (text, icon, to, more) => {
        const isOff = to < 1 || to > whole
        return h(part("q-btn"), {
            key: text,
            class: {"m-pack-off": isOff},
            noCaps: true,
            unelevated: true,
            size: "16px",
            icon,
            label: L(text),
            "aria-disabled": isOff ? "true" : undefined,
            onClick: () => go(api, to),
            ...more
        })
    }
    // Start becomes Back, and who goes on with Enter wants Next
    const start = event => {
        go(api, 1)
        event.currentTarget.parentElement.lastElementChild.focus({preventScroll: true})
    }
    return [
        h("div", {key: "words", class: "m-pack-step"}, [
            h("div", {class: "m-pack-number"}, [h("strong", number), h("span", of)]),
            h("div", {class: "m-pack-words"}, [
                h("div", {class: "m-pack-name"}, [name, " ", size ? h("span", {class: "m-pack-size"}, size) : null]),
                ...lines.map((line, at) => h("div", {key: at, class: ["m-pack-line", step === whole && "m-pack-hint"]}, line))
            ])
        ]),
        h("div", {key: "ways", class: "m-pack-ways"}, [
            step === whole
                ? button("Start", "sym_o_play_arrow", 1, {key: "back", color: "primary", onClick: start})
                : button("Back##TownStep", "sym_o_chevron_left", step - 1, {key: "back", outline: true}),
            h(part("q-slider"), {
                class: "m-pack-slider",
                modelValue: step,
                min: 1,
                max: whole,
                step: 1,
                snap: true,
                thumbSize: "28px",
                trackSize: "6px",
                markers: whole <= 21,
                label: true,
                labelValue: step === whole ? L("All") : step,
                "aria-label": L("Step"),
                "onUpdate:modelValue": to => go(api, to)
            }),
            button("Next", "sym_o_chevron_right", step + 1, {
                key: "next",
                color: step === whole ? undefined : "primary",
                outline: step === whole
            })
        ])
    ]
}
