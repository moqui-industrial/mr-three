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
// A visitor from outside has no Assist. They ask Grok on his card itself, one question at a time, and are answered from the published help articles
// (AskHelp, and m-three-ask-help on Room.xml), where the server offers it (script/Help.js).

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

/** The most characters of a question (script/Help.js). */
const LONGEST = 300

// hemp: mr-three:outline/HouseRoom#ehelp
export const AskHelp = {
    name: "ThreeAskHelp",
    // {days, host}: how long questions are kept, and where outside this organization they are sent, or ""; or the text of it from a page of the server's
    props: {help: {type: [Object, String], required: true}},
    // host: the one in the notice, which the server compares with where it would send the question. told: what came of the last question
    data: () => ({question: "", days: 0, host: "", isAsking: false, told: null, LONGEST}),
    watch: {
        help: {
            immediate: true,
            handler(help) {
                Object.assign(this, typeof help === "string" ? JSON.parse(help) : help)
            }
        }
    },
    computed: {
        /** What stands below an answer: the articles it is from with their title, what is said of every answer, and the other links. */
        below() {
            const {articles, links} = this.told
            return [
                {text: articles.length ? t("From these articles:") : "", links: articles},
                {text: t("This is no promise or decision. Only Support can give one."), links}
            ]
        }
    },
    methods: {
        t,
        async ask() {
            if (this.isAsking) return
            this.isAsking = true
            this.told = null
            this.told = await this.answerTo(this.question.trim())
            this.isAsking = false
            // the question stays until it is answered, or where it is to be asked again
            if (this.told.state === "answered") this.question = ""
            if (this.told.state === "notice") this.host = this.told.host
            await this.$nextTick()
            if (this.$refs.said) this.$refs.said.scrollIntoView({block: "nearest"})
        },
        /** {state, text, answer, articles, links, host}, as the server has it. */
        async answerTo(question) {
            try {
                const {json} = await window.moqui.request((this.$root.basePath || "/apps") + "/village/Town/askHelp", {
                    method: "POST",
                    params: {question, shownHost: this.host}
                })
                return json
            } catch (err) {
                const status = err && err.status
                if (status === 401) window.moqui.handleAjaxError(err)
                return {
                    text:
                        status === 429
                            ? t("You have asked a lot of questions just now. Try again later.")
                            : t("Grok cannot answer now. The links here still work.")
                }
            }
        },
        // a question is one line or a few: Enter asks, but not while a letter is being composed
        enter(event) {
            if (event.shiftKey || event.isComposing) return
            event.preventDefault()
            this.ask()
        }
    },
    template: `
<form class="m-three-ask-help" @submit.prevent="ask()">
    <p id="ThreeHelpNotice" class="m-three-help-note">{{ t('A machine answers, from the published help articles. It can be wrong. Questions and answers are kept for {days} days, and staff can read them.', {days}) }}
        <template v-if="host">{{ t('Your question may be sent to {host} for the answer.', {host}) }}</template></p>
    <label for="ThreeHelpQuestion">{{ t('Your question') }}</label>
    <textarea id="ThreeHelpQuestion" v-model="question" rows="2" :maxlength="LONGEST" aria-describedby="ThreeHelpNotice ThreeHelpCount" @keydown.enter="enter"></textarea>
    <div class="m-three-help-ask">
        <q-btn type="submit" unelevated dense no-caps color="primary" class="q-px-sm" :label="t('Ask Grok')" :aria-disabled="isAsking ? 'true' : undefined"></q-btn>
        <span id="ThreeHelpCount" class="m-three-help-note">{{ t('{count} of {most} characters', {count: question.length, most: LONGEST}) }}</span>
    </div>
    <div ref="said" class="m-three-help-said" role="status">
        <p v-if="isAsking">{{ t('Grok is reading the articles…') }}</p>
        <template v-else-if="told">
            <p v-if="told.text">{{ told.text }}</p>
            <template v-if="told.state === 'answered'">
                <p class="m-three-help-answer">{{ told.answer }}</p>
                <template v-for="({text, links}, at) in below" :key="at">
                    <p v-if="text" class="m-three-help-note">{{ text }}</p>
                    <ul v-if="links.length"><li v-for="link in links" :key="link.url"><a :href="link.url" target="_blank" rel="noopener">{{ link.title }}<q-icon name="sym_o_open_in_new" size="1rem" class="q-ml-xs" role="img" :aria-label="t('Opens in a new tab')"></q-icon></a></li></ul>
                </template>
            </template>
        </template>
    </div>
</form>`
}
