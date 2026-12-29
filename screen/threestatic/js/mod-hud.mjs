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
// What mods show over the town (screen/village/Town.qvue): the places where each has a part of its own, and a panel. What is there is the ModHost's `hud`
// (mods.mjs). And the colors of the page for who wears a theme pack. Styles: css/three-hud.css.
import {chromeCss, chromeOf} from "./pure/chrome.mjs"

// hemp: mr-three:outline/TownWalk#emods
/** One place, with the parts of all that have one there: items are [{mod, id, component, props}]. A part that throws is gone, `failed` says whose it was
 *  and what it threw, and the page goes on; it is there again when its mod puts another component in its place. */
export const ModSlot = {
    name: "ThreeModSlot",
    props: {name: {type: String, required: true}, items: {type: Array, required: true}},
    emits: ["failed"],
    template: `
<div class="m-three-mods" :data-slot="name"><mod-part v-for="one in items" :key="one.mod + ' ' + one.id" :one="one" @failed="(...of) => $emit('failed', ...of)"></mod-part></div>`,
    components: {
        ModPart: {
            props: {one: {type: Object, required: true}},
            emits: ["failed"],
            data: () => ({isOut: false}),
            computed: {
                // Vue only warns of what is no component, and shows an element of that name
                isPart() {
                    const {component} = this.one
                    return !!component && ["object", "function"].includes(typeof component)
                }
            },
            watch: {
                "one.component"() {
                    this.isOut = false
                },
                isPart: {
                    immediate: true,
                    handler(is) {
                        if (!is) this.$emit("failed", this.one.mod, new Error(`${this.one.id} has no component`))
                    }
                }
            },
            errorCaptured(err) {
                // what throws while it is taken out has been told of
                if (!this.isOut) this.$emit("failed", this.one.mod, err)
                this.isOut = true
                return false
            },
            template: `<div v-if="isPart && !isOut" class="m-three-mod" :data-mod="one.mod"><component :is="one.component" v-bind="one.props"></component></div>`
        }
    }
}

/** The panel of a mod, one at a time: {mod, id, title, component, props}. It stands where the card of a thing does, and what is in it scrolls. */
export const ModPanel = {
    name: "ThreeModPanel",
    components: {ModSlot},
    props: {panel: {type: Object, required: true}},
    emits: ["failed", "close"],
    methods: {
        t: (text, values) => window.moqui.t(text, values),
        // a panel with nothing in it is only in the way
        fail(...of) {
            this.$emit("failed", ...of)
            this.$emit("close")
        }
    },
    template: `
<section class="m-three-told m-three-mod-panel" tabindex="-1" :aria-label="panel.title">
    <q-btn flat round dense icon="sym_o_close" :aria-label="t('Close')" @click="$emit('close')"></q-btn>
    <h2>{{ panel.title }}</h2>
    <mod-slot name="panel" :items="[panel]" @failed="fail"></mod-slot>
</section>`
}

let sheet = null
/** Gives the page the colors of a pack (`theme` of the town), or with null its own again. A sheet that is made here needs no leave of the page's policy. */
export function wearChrome(theme) {
    const data = theme && theme.data
    for (const scheme of data ? ["day", "dark"] : [])
        for (const fault of chromeOf(data, scheme).faults) console.warn(`Village: the look ${theme.id}: ${fault}`)
    const css = chromeCss(data)
    if (!sheet && !css) return
    if (!sheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets, (sheet = new CSSStyleSheet())]
    sheet.replaceSync(css)
}
