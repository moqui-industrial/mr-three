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
// The racks preset's checked view, its controls and its 2D picture (js/panels/box.mjs says what a panel is): a location is found
// by its id or description, its facts are written out, and the bins are colored by stock, holds or open work. The 2D picture has
// the aisles from above and one of them from the front, each bin a button. It needs no three.js, and stands in for the 3D one
// where that cannot be drawn. The table by aisle over it is the page's own (template/RackWidgets.xml).
import {L, countOf, isNumber, textOf} from "./given.mjs"
import {firstOf} from "../pure/clicks.mjs"
import {
    PAINTS,
    SHOWS,
    countStates,
    elevationOf,
    findBins,
    firstAisle,
    joined,
    markOf,
    planOf,
    racksOf,
    shareOf,
    stateOf,
    stepFrom
} from "../pure/racks.mjs"

const {moqui, Vue} = globalThis
moqui.loadStylesheet("/threestatic/css/three-racks.css")

// ===== the view =====

// a location of the view is a list in this order (service/ironstone/three/RackView.js)
const countAt = (row, at) => (row[at] > 0 && isNumber(row[at]) ? row[at] : 0)
const binOf = row => ({
    id: textOf(row[0]),
    description: textOf(row[1]),
    type: countAt(row, 2),
    aisle: isNumber(row[3]) ? row[3] : -1,
    section: textOf(row[4]),
    level: textOf(row[5]),
    position: textOf(row[6]),
    closed: !!row[7],
    products: countAt(row, 8),
    onHand: countAt(row, 9),
    held: countAt(row, 10),
    picks: countAt(row, 11),
    counts: countAt(row, 12),
    capacity: row[13] > 0 && isNumber(row[13]) ? row[13] : null,
    used: isNumber(row[14]) ? row[14] : null,
    unit: isNumber(row[15]) ? row[15] : -1,
    allHeld: !!row[16]
})
const listOf = value => (Array.isArray(value) ? value : [])

export function read(given) {
    // thousands of locations are read as they came, not through Vue's proxies
    const raw = Vue.toRaw(given)
    const aisles = listOf(raw.aisles)
        .filter(Array.isArray)
        .map(([area, name, label, facts, share]) => ({
            area: textOf(area),
            name: textOf(name),
            label: textOf(label) || textOf(name),
            facts: textOf(facts),
            share: isNumber(share) ? share : null
        }))
    const ids = new Set()
    const bins = listOf(raw.locations)
        .filter(Array.isArray)
        .map(binOf)
        .filter(({id}) => id && !ids.has(id) && ids.add(id))
    if (!bins.length) return null
    const {picks, counts} = raw.shows || {}
    const {stock, edit, form} = raw.links || {}
    const {height, label} = raw.person || {}
    const view = {
        aisles,
        bins,
        types: listOf(raw.types).map(textOf),
        units: listOf(raw.units).map(textOf),
        full: raw.full > 0 && raw.full <= 1 ? raw.full : 0.9,
        shows: SHOWS.filter(show => show !== "work" || picks || counts),
        mayKnow: {picks: !!picks, counts: !!counts},
        links: {stock: textOf(stock), edit: textOf(edit), form: textOf(form)},
        note: L("Standard racks, not to scale"),
        // who stands beside the racks in the 3D picture
        person: height > 0 && isNumber(height) ? {height, label: textOf(label)} : null,
        more: countOf(raw.more)
    }
    return {...view, racks: racksOf(view)}
}

// ===== what was chosen last, on this device =====

const KEPT = "mThreeRacks"
function kept() {
    try {
        const {mode, show} = JSON.parse(localStorage.getItem(KEPT)) || {}
        return {mode, show}
    } catch (err) {
        return {}
    }
}
function keep({mode, show}) {
    try {
        localStorage.setItem(KEPT, JSON.stringify({mode, show}))
    } catch (err) {
        /* a browser that keeps nothing starts with the 2D picture each time */
    }
}

export function begin(view, state) {
    const {mode, show} = state.mode ? state : kept()
    const known = view.racks.aisles.some(({at}) => at === state.aisle)
    return {
        mode: mode === "3d" ? "3d" : "2d",
        show: view.shows.includes(show) ? show : view.shows[0],
        // the aisle seen from the front, and the bin the arrow keys start from
        aisle: known ? state.aisle : firstAisle(view.racks),
        at: "",
        found: []
    }
}

export const pictured = (view, {mode}) => mode === "3d"

// ===== the facts of a location =====

const number = value => (moqui.l10n ? moqui.l10n.format(value, "#,##0.###") : String(value))
// a share that is not yet full is never rounded up to one that is
const shareIn = ({full}, share) => percent(share < full ? Math.min(share, full - 0.01) : share)
const percent = share => (moqui.l10n ? moqui.l10n.format(share, "0%") : Math.round(share * 100) + "%")

function placeOf({racks}, {bin, aisle}) {
    if (aisle < 0) return L("On the floor")
    const {section, level, position} = bin
    const where = position
        ? L("Section {section}, level {level}, position {position}", {section, level, position})
        : L("Section {section}, level {level}", {section, level})
    return racks.aisles[aisle].label + " · " + where
}
function stockOf({products, onHand, held, allHeld}) {
    if (!products) return L("No stock recorded")
    const one = products === 1
    const stock = one
        ? L("1 product, {count} on hand", {count: number(onHand)})
        : L("{count} products", {count: number(products)})
    if (!held) return stock
    const part = one ? L("{count} of it on hold", {count: number(held)}) : L("some of it on hold")
    return stock + L(", ##Town") + (allHeld ? L("all of it on hold") : part)
}
function roomOf(view, bin) {
    if (bin.capacity === null) return L("No capacity recorded")
    const share = shareOf(bin)
    const values = {capacity: number(bin.capacity), unit: view.units[bin.unit] || "", used: number(bin.used || 0)}
    return share === null
        ? L("Room for {capacity} {unit}, the stock has no measure in it", values)
        : L("{share} in use, {used} of {capacity} {unit}", {...values, share: shareIn(view, share)})
}
function workOf({mayKnow}, {picks, counts}) {
    if (!mayKnow.picks && !mayKnow.counts) return ""
    const work = [
        picks ? L("Open picks: {count}", {count: number(picks)}) : "",
        counts ? L("Open counts: {count}", {count: number(counts)}) : ""
    ].filter(Boolean)
    return work.join(L(", ##Town")) || (mayKnow.picks && mayKnow.counts ? L("No open work") : "")
}
/** What is known of a location, a line each. */
function factsOf(view, bin) {
    const type = view.types[bin.type] || ""
    return [
        placeOf(view, view.racks.places.get(bin.id)),
        [type, bin.description].filter(Boolean).join(": "),
        ...(bin.closed ? [L("Closed")] : [stockOf(bin), roomOf(view, bin), workOf(view, bin)])
    ].filter(Boolean)
}
export function said(view, id) {
    const place = view.racks.places.get(id)
    return place ? [id, ...factsOf(view, place.bin)].join(L(". ##Town")) : null
}

// ===== the marks and their key =====

const NAMES = {
    stock: {
        closed: "Closed",
        none: "No stock",
        some: "Stock, share not known",
        low: "Less than half in use",
        mid: "Half or more",
        full: "Full, {full} or more"
    },
    holds: {closed: "Closed", none: "No stock", stock: "Stock, none on hold", held: "On hold##Town"},
    work: {closed: "Closed", none: "No open work", picks: "Open picks", counts: "In an open count", both: "Picks and a count"}
}
const TITLES = {stock: "Stock", holds: "Holds", work: "Open work"}
// how high a state's bar stands in the key
const PART = {low: 0.3, mid: 0.65, full: 1}

const drawn = (h, marks) =>
    joined(marks).map(({paint, d}) =>
        h("path", {key: paint, d, class: "m-rack-" + paint, style: PAINTS[paint] ? {fill: PAINTS[paint]} : null})
    )
function svg(h, {width, height}, children, more) {
    return h(
        "svg",
        {viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: "none", "aria-hidden": "true", focusable: "false", ...more},
        children
    )
}

function legend(h, view, {show}) {
    const cell = {x: 0, y: 0, width: 1, height: 1}
    return h(
        "ul",
        {class: "m-rack-key", "aria-label": L("What the marks say")},
        countStates(view.bins, show, view.full).map(({state, count}) =>
            h("li", {key: state}, [
                h("span", {class: "m-rack-mark"}, [svg(h, cell, drawn(h, markOf(cell, state, PART[state])))]),
                L(NAMES[show][state], {full: percent(view.full)}),
                h("span", {class: "m-rack-count"}, number(count))
            ])
        )
    )
}

// ===== the controls =====

const part = name => Vue.resolveComponent(name)
function toggle(h, label, value, options, onChoose) {
    return h("div", {role: "group", "aria-label": label}, [
        h(part("q-btn-toggle"), {
            modelValue: value,
            options,
            dense: true,
            noCaps: true,
            unelevated: true,
            toggleColor: "primary",
            "onUpdate:modelValue": onChoose
        })
    ])
}
const optionOf = view => bin => {
    const where = placeOf(view, view.racks.places.get(bin.id))
    return {value: bin.id, label: bin.id, about: [where, bin.description || view.types[bin.type]].filter(Boolean).join(" · ")}
}

/** Choose a location: it is lit, its facts are written and read out, and the pictures go to it. */
function choose(api, id) {
    const {view} = api
    const place = id ? view.racks.places.get(id) : null
    if (place && place.aisle >= 0) api.set({aisle: place.aisle, at: id})
    api.select(id)
    api.say(place ? said(view, id) : L("All are shown"))
}

/** Go to a location, which is chosen then: what the first of its links does, to its stock or else to its form, with the keys that are held. */
export function open(api, id, event) {
    const viewer = event.target.closest(".m-three-view"),
        {ctrlKey, metaKey} = event
    if (id !== api.state.selected) choose(api, id)
    // the links are there once it is chosen
    Vue.nextTick(() => {
        const link = viewer && viewer.querySelector(".m-rack-facts [href]")
        if (link) link.dispatchEvent(new MouseEvent("click", {bubbles: true, cancelable: true, ctrlKey, metaKey}))
    })
}
/** A click on a location: it is chosen, or no more where it was; the second one of a double click opens it. */
function press(api, id, event) {
    // a key that presses the button is no click
    const first = event.detail ? firstOf(id, event) : ""
    if (first) open(api, first, event)
    else choose(api, id === api.state.selected ? "" : id)
}
/** Enter on the location that is chosen opens it; on another one it is a click, which chooses it. Held down it does only the first. */
function enter(api, id, event) {
    if (event.key !== "Enter" || !id || id !== api.state.selected) return
    event.preventDefault()
    // the field tells of a key a second time as it comes up from its input
    event.stopPropagation()
    if (!event.repeat) open(api, id, event)
}

function search(h, api) {
    const {view, state} = api
    const chosen = view.racks.places.get(state.selected)
    return h(
        part("q-select"),
        {
            class: "m-rack-find",
            modelValue: chosen ? optionOf(view)(chosen.bin) : null,
            options: state.found,
            label: L("Find a location"),
            hint: undefined,
            dense: true,
            outlined: true,
            optionsDense: true,
            clearable: true,
            useInput: true,
            fillInput: true,
            hideSelected: true,
            hideDropdownIcon: true,
            inputDebounce: 100,
            behavior: "menu",
            // while the list is open Enter takes one from it, and what is typed since is not the one that is chosen
            onKeydown: event => {
                const {target} = event
                if (target.getAttribute("aria-expanded") !== "true" && target.value === state.selected)
                    enter(api, state.selected, event)
            },
            onFilter: (text, update) =>
                update(
                    () => api.set({found: findBins(api.view.racks, text).map(optionOf(api.view))}),
                    select => {
                        // Enter takes the likeliest
                        if (!text || !select.options.length) return
                        select.setOptionIndex(-1)
                        select.moveOptionSelection(1, true)
                    }
                ),
            "onUpdate:modelValue": option => choose(api, option ? option.value : "")
        },
        {
            option: ({itemProps, opt}) =>
                h(part("q-item"), itemProps, () => [
                    h(part("q-item-section"), () => [
                        h(part("q-item-label"), () => opt.label),
                        opt.about ? h(part("q-item-label"), {caption: true}, () => opt.about) : null
                    ])
                ]),
            "no-option": () => h(part("q-item"), () => h(part("q-item-section"), () => L("No location is found by that")))
        }
    )
}

const HINTS = {
    stock: "Find a location, or choose one in the picture. A double click on it, or Enter once it is chosen, opens its stock.",
    edit: "Find a location, or choose one in the picture. A double click on it, or Enter once it is chosen, opens its form.",
    none: "Find a location, or choose one in the picture."
}
function facts(h, {view, state, link}) {
    const place = view.racks.places.get(state.selected)
    if (!place) {
        const leads = ["stock", "edit"].find(name => view.links[name]) || "none"
        return h("div", {class: "m-rack-facts m-rack-none"}, L(HINTS[leads]))
    }
    const {bin} = place
    // the page's list of locations finds an id also within another, and then its first row may be that one
    const text = bin.id.toLowerCase()
    const have = view.bins.filter(({id, description}) => (id + "\n" + description).toLowerCase().includes(text))
    const alone = !view.more && have.length === 1
    const linkTo = (href, text) => (href ? link(href.replaceAll("~id~", encodeURIComponent(bin.id)), text) : null)
    return h("div", {class: "m-rack-facts"}, [
        h("strong", bin.id),
        ...factsOf(view, bin).map(text => h("span", {key: text}, text)),
        linkTo(view.links.stock, L("Stock here")),
        bin.closed ? null : linkTo((alone && view.links.form) || view.links.edit, L("Edit"))
    ])
}

export function controls(h, api) {
    const {view, state, set} = api
    const change = changes => {
        keep({...state, ...changes})
        set(changes)
    }
    return [
        search(h, api),
        toggle(
            h,
            L("Color by"),
            state.show,
            view.shows.map(show => ({label: L(TITLES[show]), value: show})),
            show => change({show})
        ),
        toggle(
            h,
            L("2D or 3D"),
            state.mode,
            [
                {label: "2D", value: "2d"},
                {label: "3D", value: "3d"}
            ],
            mode => change({mode})
        ),
        legend(h, view, state),
        facts(h, api)
    ]
}

// ===== the 2D picture =====

const share = (value, of) => near((100 * value) / of) + "%"
const near = value => Math.round(value * 1000) / 1000

/** The aisles from above, each a button that opens it. */
function plan(h, api) {
    const {view, state} = api
    const {width, rows} = planOf(view.racks, state.show, view.full)
    if (!view.racks.aisles.length) return null
    const chosen = view.racks.places.get(state.selected)
    const rowOf = ({aisle, cells}) => {
        const lit = chosen && chosen.aisle === aisle.at ? cells[chosen.section] : null
        const line = {x: 0, y: 0, height: 1, width}
        return h(
            "button",
            {
                key: aisle.at,
                type: "button",
                class: "m-rack-aisle",
                title: aisle.label + ": " + aisle.facts,
                "aria-label": aisle.label + ": " + aisle.facts,
                "aria-pressed": aisle.at === state.aisle ? "true" : "false",
                onClick: event => {
                    // on a narrow page the facts of the one just chosen push the picture down, and this under the second click
                    const first = event.detail ? firstOf("", event) : ""
                    if (first) return open(api, first, event)
                    if (chosen && chosen.aisle !== aisle.at) choose(api, "")
                    api.set({aisle: aisle.at, at: ""})
                }
            },
            [
                h("span", {class: "m-rack-name"}, aisle.name),
                svg(
                    h,
                    line,
                    [
                        h("path", {
                            class: "m-rack-line",
                            d: cells.map(({x, y, width, height}) => `M${x} ${y}h${width}v${height}h${-width}Z`).join("")
                        }),
                        ...drawn(
                            h,
                            cells.flatMap(cell => markOf(cell, cell.state, cell.part))
                        ),
                        lit
                            ? h("path", {
                                  key: "lit",
                                  class: "m-rack-lit",
                                  d: `M${lit.x} ${lit.y}h${lit.width}v${lit.height}h${-lit.width}Z`
                              })
                            : null
                    ],
                    {style: {maxWidth: width * 34 + "px"}}
                ),
                h("span", {class: "m-rack-share"}, aisle.share === null ? "" : shareIn(view, aisle.share))
            ]
        )
    }
    return h("section", {key: "plan", class: "m-rack-plan", "aria-label": L("The aisles from above")}, [
        h("div", {class: "m-rack-head"}, L("The aisles from above, a cell for each section")),
        ...rows.map(row =>
            row.aisle ? rowOf(row) : h("div", {key: "area " + row.area, class: "m-rack-area"}, L("Area {area}", {area: row.area}))
        )
    ])
}

const WAYS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}

/** One aisle from the front, each bin a button. The arrow keys go from bin to bin, so the tab key passes them all in one. */
function front(h, api) {
    const {view, state} = api
    const aisle = view.racks.aisles[state.aisle]
    if (!aisle || !aisle.bins.length) return null
    const seen = elevationOf(view.racks, aisle)
    const {width, height, cells} = seen
    const first = [state.at, state.selected, cells[0].bin.id].find(id => cells.some(({bin}) => bin.id === id))
    const boxed = ({x, y, width: across, height: down}) => ({
        left: share(x, width),
        top: share(y, height),
        width: share(across, width),
        height: share(down, height)
    })
    const go = event => {
        const way = WAYS[event.key]
        if (!way || event.ctrlKey || event.metaKey || event.altKey) return
        const next = stepFrom(seen, event.currentTarget.dataset.bin, way)
        event.preventDefault()
        const button = [...event.currentTarget.parentNode.querySelectorAll("button")].find(({dataset}) => dataset.bin === next)
        if (button) button.focus()
    }
    const buttonOf = cell => {
        const {bin} = cell
        const picked = bin.id === state.selected
        return h("button", {
            key: bin.id,
            type: "button",
            class: "m-rack-bin",
            "data-bin": bin.id,
            style: boxed(cell),
            title: said(view, bin.id),
            "aria-label": said(view, bin.id),
            "aria-pressed": picked ? "true" : "false",
            tabindex: bin.id === first ? 0 : -1,
            onClick: event => press(api, bin.id, event),
            onFocus: () => state.at !== bin.id && api.set({at: bin.id}),
            onKeydown: event => (event.key === "Enter" ? enter(api, bin.id, event) : go(event)),
            // one that was found may be far along a long aisle
            onVnodeMounted: ({el}) => picked && el.scrollIntoView({block: "nearest", inline: "center"}),
            onVnodeUpdated: ({el, props}, before) =>
                picked &&
                before.props["aria-pressed"] !== props["aria-pressed"] &&
                el.scrollIntoView({block: "nearest", inline: "center"})
        })
    }
    // a bin is as wide as a finger needs, and no wider than it reads well
    const wide = {minWidth: near(width * 25) + "px", maxWidth: near(width * 84) + "px"}
    return h("section", {key: "front", class: "m-rack-front", "aria-label": L("{aisle} from the front", {aisle: aisle.label})}, [
        h("div", {class: "m-rack-head"}, [
            h("strong", L("{aisle} from the front", {aisle: aisle.label})),
            h("span", aisle.facts),
            h("span", view.note)
        ]),
        h("div", {class: "m-rack-scroll"}, [
            h(
                "div",
                {class: "m-rack-levels", style: {height: height * 34 + "px"}, "aria-hidden": "true"},
                seen.levels.map(({name, y}) => h("span", {key: name, style: {top: share(y + 0.5, height)}}, name))
            ),
            h("div", {class: "m-rack-face", style: wide}, [
                h("div", {class: "m-rack-bins", style: {height: height * 34 + "px"}}, [
                    svg(h, seen, [
                        h("path", {key: "frame", class: "m-rack-frame", d: seen.frame}),
                        h("path", {
                            key: "cells",
                            class: "m-rack-line",
                            d: cells.map(({x, y, width, height}) => `M${x} ${y}h${width}v${height}h${-width}Z`).join("")
                        }),
                        ...drawn(
                            h,
                            cells.flatMap(cell => markOf(cell, stateOf(cell.bin, state.show, view.full), shareOf(cell.bin) ?? 1))
                        )
                    ]),
                    ...cells.map(buttonOf)
                ]),
                h(
                    "div",
                    {class: "m-rack-sections", "aria-hidden": "true"},
                    seen.sections.map(({name, x, width: across}) =>
                        h("span", {key: name, style: {left: share(x, width), width: share(across, width)}}, name)
                    )
                )
            ])
        ])
    ])
}

// more places on the floor than this are found by their id only
const MOST_ON_FLOOR = 120

/** The places on the floor, each a button with its name. */
function floor(h, api) {
    const {view, state} = api
    const {floor: bins} = view.racks
    if (!bins.length) return null
    const cell = {x: 0, y: 0, width: 1, height: 1}
    const chosen = view.racks.places.get(state.selected)
    const shown = bins.slice(0, MOST_ON_FLOOR)
    if (chosen && chosen.aisle < 0 && !shown.includes(chosen.bin)) shown.unshift(chosen.bin)
    return h("section", {key: "floor", class: "m-rack-floor", "aria-label": L("On the floor")}, [
        h("div", {class: "m-rack-head"}, L("On the floor, locations with no aisle, section or level")),
        h(
            "div",
            {class: "m-rack-places"},
            shown.map(bin => {
                const picked = bin.id === state.selected
                const mark = markOf(cell, stateOf(bin, state.show, view.full), shareOf(bin) ?? 1)
                return h(
                    "button",
                    {
                        key: bin.id,
                        type: "button",
                        class: "m-rack-place",
                        title: said(view, bin.id),
                        "aria-pressed": picked ? "true" : "false",
                        onClick: event => press(api, bin.id, event),
                        onKeydown: event => enter(api, bin.id, event)
                    },
                    [
                        h("span", {class: "m-rack-mark"}, [svg(h, cell, drawn(h, mark))]),
                        h("span", {class: "m-rack-name"}, bin.id),
                        h("span", bin.description || view.types[bin.type])
                    ]
                )
            })
        ),
        bins.length > MOST_ON_FLOOR
            ? h(
                  "div",
                  {class: "m-rack-head"},
                  L("{count} more are found by their id", {count: number(bins.length - MOST_ON_FLOOR)})
              )
            : null
    ])
}

export const flat = (h, api) => h("div", {class: "m-rack-flat"}, [plan(h, api), front(h, api), floor(h, api)])

export const panel = (h, {view}) =>
    view.more ? h("div", {class: "m-three-view-rest"}, L("{count} more not shown", {count: number(view.more)})) : null
