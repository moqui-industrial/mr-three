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
// (mods.mjs).

/** One place, with the parts of all that have one there: items are [{mod, id, component, props}]. A part that throws is taken for failed, by its mod, and
 *  the page goes on. */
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
            errorCaptured(err) {
                this.isOut = true
                this.$emit("failed", this.one.mod, err)
                return false
            },
            template: `<component v-if="!isOut" :is="one.component" v-bind="one.props"></component>`
        }
    }
}

/** The panel of a mod, one at a time: {mod, id, title, component, props}. */
export const ModPanel = {
    name: "ThreeModPanel",
    components: {ModSlot},
    props: {panel: {type: Object, required: true}},
    emits: ["failed", "close"],
    methods: {t: (text, values) => window.moqui.t(text, values)},
    template: `
<section class="m-three-told m-three-mod-panel" tabindex="-1" :aria-label="panel.title">
    <q-btn flat round dense icon="sym_o_close" :aria-label="t('Close')" @click="$emit('close')"></q-btn>
    <h2>{{ panel.title }}</h2>
    <mod-slot name="panel" :items="[panel]" @failed="(...of) => $emit('failed', ...of)"></mod-slot>
</section>`
}
