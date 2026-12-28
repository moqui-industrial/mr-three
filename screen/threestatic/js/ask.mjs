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
// "Ask" at one of the cast, on their card over the town (screen/village/Town.qvue) and on the pages of text (Room.xml, Directory.xml, as
// m-three-ask-one): it opens Assist at that agent, in a conversation of its own, with where they were asked. Nothing is sent until the person
// writes. Who is offered it is the server's to say (script/Cast.js).

const t = (text, values) => window.moqui.t(text, values)

/** Opens Assist at an agent. state is what it is told of the place, less what is not known. False where Assist or this agent is not there now:
 *  no other takes its place. */
export function openAsk(agentId, state = {}) {
    const {assist} = window.moqui,
        known = Object.fromEntries(Object.entries(state).filter(([, value]) => value))
    return !!(assist && assist.openAt && assist.openAt(agentId, {state: known}))
}

// hemp: mr-three:outline/HouseRoom#easks
export const AskOne = {
    name: "ThreeAskOne",
    // state: a map, or the text of one from a page of the server's; other: {title, href}, the page to read instead
    props: {
        agent: {type: String, required: true},
        name: {type: String, required: true},
        state: {type: [Object, String], default: () => ({})},
        other: {type: Object, default: null}
    },
    emits: ["go"],
    data: () => ({isAway: false}),
    watch: {
        agent() {
            this.isAway = false
        }
    },
    methods: {
        t,
        ask() {
            this.isAway = !openAsk(this.agent, typeof this.state === "string" ? JSON.parse(this.state || "{}") : this.state)
        }
    },
    template: `
<div class="m-three-ask-one">
    <q-btn unelevated dense no-caps color="primary" icon="sym_o_auto_awesome" class="q-px-sm" :label="t('Ask {name}', {name})" @click="ask()"></q-btn>
    <span role="status"><template v-if="isAway">{{ t('Assist is not available here now.') }}</template></span>
    <a v-if="isAway && other" :href="other.href" @click="$emit('go', $event, other.href)">{{ other.title }}</a>
</div>`
}
