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
// What stands in the street as lists, for the map (Map.qvue): the handcarts, the job board, the day, the ridge and the signs, each line with the
// page it opens. What the lines are is pure/street-words.mjs's. Styles: css/three-map.css.
// hemp: mr-three:outline/TownStreet#ecart
const t = (text, values) => window.moqui.t(text, values)

export const StreetList = {
    name: "ThreeStreetList",
    // sections: sectionsOf; hrefOf(path, parameters) makes an address; go is sent with the click and the address, for the page to follow,
    // and act with a line that has one
    props: {
        sections: {type: Array, required: true},
        hrefOf: {type: Function, required: true},
        asOf: {type: String, default: ""},
        stale: Boolean,
        // the act that is under way, while no other can be done
        busy: {type: String, default: ""}
    },
    emits: ["go", "act"],
    methods: {
        t,
        countText: count => window.moqui.l10n.format(count, "#,##0"),
        timeText: time => window.moqui.l10n.formatZoned(time, {hour: "numeric", minute: "2-digit"}),
        noteOf({note, isTimed, asOf}) {
            return [note, isTimed && asOf && t("As of {time}", {time: this.timeText(asOf)})].filter(Boolean).join(" · ")
        }
    },
    template: `
<div class="m-town-paths m-town-today">
    <p v-if="stale" class="m-town-second">{{ asOf ? t('What waits is as of {time}.', { time: timeText(asOf) }) : t('What waits could not be read.') }}</p>
    <section v-for="section in sections" :key="section.id" :aria-labelledby="'TownStreet-' + section.id">
        <h2 :id="'TownStreet-' + section.id">{{ section.title }}</h2>
        <ul>
            <li v-for="(line, at) in section.lines" :key="at">
                <component :is="line.path ? 'a' : 'span'" class="m-town-to-stop" :href="line.path ? hrefOf(line.path, line.parameters) : undefined"
                        @click="line.path && $emit('go', $event, hrefOf(line.path, line.parameters))">
                    <q-icon v-if="line.isFailed" name="sym_o_build" size="1.1rem"></q-icon>
                    <span class="m-town-lines"><span class="m-town-first">{{ line.text }}</span><span v-if="noteOf(line)" class="m-town-second">{{ noteOf(line) }}</span></span>
                </component>
                <button v-if="line.act" type="button" class="m-town-do" :aria-disabled="busy ? 'true' : undefined" :aria-label="line.act.title + ': ' + line.text" @click="$emit('act', line, $event)">{{ line.act.title }}</button>
            </li>
            <li v-if="section.more" class="m-town-second">{{ t('and {count} more##Town', { count: countText(section.more) }) }}</li>
        </ul>
    </section>
</div>`
}
