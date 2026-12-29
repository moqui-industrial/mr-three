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
// The switches of the paths of the business, as the map and the town show them (Map.qvue, Town.qvue): one for each path a town offers,
// with its line, how many stops it has and how long it is, and under one that is on its stops in order. The words for a path and a
// stop, and the look of a stop's number, are here for the places that show them without the list. Styles: css/three-map.css. The
// rules of what is offered, chosen and shown are pure/paths.mjs's.
// hemp: mr-three:outline/TownDirectory#epway
// hemp: mr-three:outline/TownWalk#epath
import {EDGES, LOOKS, WIDE, chosenOf, colorOf, longOf, shownOf} from "./pure/paths.mjs"

const t = (text, values) => window.moqui.t(text, values)

/** How long each path is that a town offers, by its id, in metres: a chain with the ways that join its paths. The first call finds the
 *  ways, which takes a moment, so a page asks for it when the switches are first shown. */
export const lengthsOf = (paths, town) =>
    Object.fromEntries(
        paths.map(({id}) => [id, shownOf(paths, chosenOf([id], paths)).reduce((sum, path) => sum + longOf(path, town), 0)])
    )

/** How many stops a path has: a chain has those of all its paths. */
export const stopCount = ({stops, of}, paths) =>
    stops ? stops.length : of.reduce((sum, id) => sum + paths.find(path => path.id === id).stops.length, 0)

/** "4 stops, 52 m", the metres where they are known. */
export function pathWords(path, paths, metres) {
    const {l10n} = window.moqui,
        count = l10n.format(stopCount(path, paths), "#,##0")
    return metres
        ? t("{count} stops, {metres} m", {count, metres: l10n.format(Math.round(metres), "#,##0")})
        : t("{count} stops", {count})
}

/** What is said as the choice changes by the switch of one path: that path first, and then the chain that went off with it. A chain that is
 *  turned off takes its paths along, and that is said too. */
export const changeWords = (id, before, after, paths, lengths = {}) =>
    paths
        .filter(path => path.id === id || (path.of && before.includes(path.id) && !after.includes(path.id)))
        .sort((a, b) => (b.id === id) - (a.id === id))
        .map(path => {
            const {title} = path
            if (after.includes(path.id))
                return t("{path} is shown: {length}", {path: title, length: pathWords(path, paths, lengths[path.id])})
            return path.of && path.id === id
                ? t("{path} is not shown, nor any of its paths", {path: title})
                : t("{path} is not shown", {path: title})
        })
        .join(t(". ##Town"))

/** A stop (stopsAt) as it is said beside its house's name: "stop 3 of Procurement", and in a chain "stop 11 of the full walk, Distribution". */
export const stopWords = ({number, title}, isChained) =>
    isChained
        ? t("stop {number} of the full walk, {path}", {number, path: title})
        : t("stop {number} of {path}", {number, path: title})

/** The class and the colors of a stop's number, for an element that holds the number alone. */
export const stopLook = (mark, dark = false) => ({
    class: `m-town-stop is-${LOOKS[mark].shape}`,
    style: {"--m-stop": colorOf(mark, dark), "--m-stop-edge": EDGES[dark ? "dark" : "day"]}
})

/** A piece of a path's line as it is in the streets, for the `path` in an `svg.m-town-sample`. A chain has the line that joins its paths. */
export const sampleOf = ({mark = "walk"}, dark = false) => ({
    ...{d: "M0.5 0.7H6.5", fill: "none", "stroke-linecap": "round", stroke: colorOf(mark, dark)},
    ...{"stroke-width": WIDE, "stroke-dasharray": LOOKS[mark].dash.join(" ")}
})

export const PathList = {
    name: "ThreePathList",
    // paths: pathsOf; chosen: their ids; laid: what is drawn of the choice, for its stops; lengths: {id: metres}; nameOf: a house's id to its
    // name; compact: the switches alone
    props: {
        paths: {type: Array, required: true},
        chosen: {type: Array, default: () => []},
        laid: {type: Array, default: () => []},
        lengths: {type: Object, default: () => ({})},
        nameOf: {type: Function, default: id => id},
        dark: Boolean,
        compact: Boolean
    },
    emits: ["toggle", "stop"],
    computed: {
        rows() {
            return this.paths.map(path => {
                const isOn = this.chosen.includes(path.id),
                    {id, title, mark = "walk"} = path
                return {
                    id,
                    title,
                    isOn,
                    words: pathWords(path, this.paths, this.lengths[id]),
                    line: sampleOf(path, this.dark),
                    look: stopLook(mark, this.dark),
                    // a chain's stops are those of its paths, which stand under them
                    stops: isOn && !this.compact ? this.laid.find(one => one.id === id)?.stops || [] : []
                }
            })
        }
    },
    methods: {t},
    template: `
<div class="m-town-paths" role="group" :aria-label="t('Paths')">
    <div v-for="path in rows" :key="path.id" class="m-town-path">
        <button type="button" class="m-town-switch" :aria-pressed="path.isOn ? 'true' : 'false'" :data-path="path.id" @click="$emit('toggle', path.id)">
            <q-icon :name="path.isOn ? 'sym_o_check_box' : 'sym_o_check_box_outline_blank'" size="1.35rem"></q-icon>
            <span class="m-town-lines"><span class="m-town-first">{{ path.title }}</span><span class="m-town-second">{{ path.words }}</span></span>
            <svg class="m-town-sample" viewBox="0 0 7 1.4" aria-hidden="true"><path v-bind="path.line"></path></svg>
        </button>
        <ol v-if="path.stops.length" class="m-town-stops">
            <li v-for="stop in path.stops" :key="stop.number">
                <button type="button" class="m-town-to-stop" @click="$emit('stop', stop.at)">
                    <span v-bind="path.look">{{ stop.number }}</span>
                    <span class="m-town-lines"><span class="m-town-first">{{ nameOf(stop.at) }}</span><span class="m-town-second">{{ stop.what }}</span></span>
                </button>
            </li>
        </ol>
    </div>
</div>`
}
