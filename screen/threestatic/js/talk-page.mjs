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
// Talking to who is near in the town's page (screen/village/Town.qvue): what is said of it before anything is turned on, the two switches that show what
// holds, and the line that stays while the microphone is on. All of it is what voices.mjs knows. Styles: css/three-hud.css.
// hemp: mr-three:outline/TownWalk#etalk
import {countText} from "./pure/earshot.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** What is on, each with a shape of its own. */
const LOOKS = {silent: "sym_o_hearing_disabled", hears: "sym_o_hearing", speaks: "sym_o_mic"}

/** What the page shows of it, by now: null where there are no voices. listen and mic: {isOn, note: what comes of it, or why nothing does}; open: the
 *  line for while the microphone is on or goes on again by itself, or "". */
export function readTalk({voices, others}) {
    if (!voices || !voices.isOffered) return null
    const {state, isAsking, whereText, waitText, offText, lineText} = voices,
        {listen, mic, isReturning} = state,
        // a door is no reason to show another shape for a second
        hears = listen && !state.isSilent && (state.state !== "wait" || state.why === "crossing"),
        isHere = !!others.people.place && others.people.isShown
    return {
        icon: LOOKS[lineText ? "speaks" : hears ? "hears" : "silent"],
        label: mic ? t("Your microphone is on") : isReturning ? lineText : listen ? waitText || t("You hear who is near") : t("You hear nobody, and nobody hears you"), // prettier-ignore
        where: whereText,
        count: isHere ? countText(voices.cards, t) : "",
        listen: {
            isOn: listen,
            note: !listen ? t("You hear nobody") : waitText || t("You hear who is near, the nearer the louder")
        },
        mic: {
            // the choice holds while a lost line may come back, and the switch takes it back
            isOn: mic || !!isReturning,
            isAsking,
            note: mic
                ? t("You can be heard")
                : isReturning
                  ? lineText
                  : isAsking
                    ? t("Turning on…")
                    : offText || t("Nobody hears you")
        },
        open: lineText
    }
}

/** What stands before the switches, always. The second in two, as a key of a translation has 255 letters at the most. */
const SAID = [
    "Anybody in this place can hear you, however far away they stand.",
    "Distance only turns a voice down in the browser of who listens, and each browser here can be sent every voice, up to eight at once.",
    "The server records nothing and keeps nothing of who talked, but it cannot keep anybody from recording at home. For what is private, use a call or a meeting."
]

export const TalkPanel = {
    name: "ThreeTalkPanel",
    // hasKeys: the keys are worth telling of; hasTitle: nothing over it says what it is
    props: {talk: {type: Object, required: true}, hasKeys: Boolean, hasTitle: Boolean},
    emits: ["listen", "speak", "read", "close"],
    data: () => ({SAID}),
    mounted() {
        this.$emit("read")
    },
    computed: {
        switches() {
            const {listen, mic} = this.talk
            return [
                {id: "listen", title: t("Listen"), icon: listen.isOn ? LOOKS.hears : LOOKS.silent, key: "L", ...listen},
                {id: "speak", title: t("Microphone"), icon: mic.isOn ? LOOKS.speaks : "sym_o_mic_off", key: "V", ...mic}
            ]
        }
    },
    methods: {t},
    template: `
<div class="m-three-folk m-three-talking">
    <header v-if="hasTitle"><h2>{{ t('Talk') }}</h2><q-btn flat round dense icon="sym_o_close" :aria-label="t('Close')" @click="$emit('close')"></q-btn></header>
    <p class="m-three-where"><q-icon name="sym_o_location_on" size="1.2rem"></q-icon><b>{{ talk.where }}</b></p>
    <p class="m-three-heed"><b>{{ t(SAID[0]) }}</b> {{ t(SAID[1]) }} {{ t(SAID[2]) }}</p>
    <button v-for="one in switches" :key="one.id" type="button" role="switch" class="m-three-switch" :data-switch="one.id" :aria-checked="one.isOn ? 'true' : 'false'" :aria-busy="one.isAsking ? 'true' : undefined" :aria-keyshortcuts="hasKeys ? one.key : undefined"
            :aria-labelledby="'TownTalk-' + one.id" :aria-describedby="'TownTalkNote-' + one.id" @click="$emit(one.id)">
        <q-icon :name="one.icon" size="1.35rem"></q-icon><span><b :id="'TownTalk-' + one.id">{{ one.title }}</b><small :id="'TownTalkNote-' + one.id">{{ one.note }}</small></span>
        <span v-if="hasKeys" class="m-kbd" aria-hidden="true">{{ one.key }}</span><span class="m-three-knob" aria-hidden="true"></span></button>
    <p v-if="talk.count">{{ talk.count }}</p>
    <p>{{ t('With headphones your microphone does not send back what you hear.') }}</p>
</div>`
}

/** The key that turns the microphone off from anywhere on the page: V does nothing in a field and in a dialog, which also keeps the focus from the
 *  button of the line. */
export const OFF_KEYS = "Mod+Shift+M"

/** That the microphone is on, over everything the page has, for as long as it is. */
export const MicLine = {
    name: "ThreeMicLine",
    // keys: OFF_KEYS as this machine has them, where there is a keyboard
    props: {text: {type: String, required: true}, keys: String},
    emits: ["off"],
    computed: {
        aria() {
            return this.keys ? OFF_KEYS.replace("Mod", this.keys.startsWith("Ctrl") ? "Control" : "Meta") : undefined
        }
    },
    methods: {t},
    template: `
<div class="m-three-mic" role="group" :aria-label="t('Microphone')">
    <q-icon name="sym_o_mic" size="1.35rem"></q-icon><span>{{ text }}</span><button type="button" :aria-keyshortcuts="aria" @click="$emit('off', $event)">{{ t('Turn off') }}<span v-if="keys" class="m-kbd" aria-hidden="true">{{ keys }}</span></button>
</div>`
}
