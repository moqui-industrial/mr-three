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
// Who sees the person in the village and whom they see, in words: the question that the town asks once, what is chosen in its menu People, why
// nobody can be told of there, and "Who is here" on the pages of text (the directory and a room). All of it is of the presence of the village
// behind the page (presence.mjs).
import {isShownIn} from "./presence.mjs"
import {STATUSES, behindText, countText, nameOf, ownText} from "./pure/people.mjs"

const t = (text, values) => window.moqui.t(text, values)

/** Where others see the person, as it is offered here, and what comes of it while they work; the settings of the village have the same words. */
export const choices = (isVisit = false) => [
    {
        value: "all",
        label: t("In the streets and in the houses"),
        note: isVisit ? "" : t("And at the house of the app you have open")
    },
    {
        value: "town",
        label: t("In the streets only"),
        note: isVisit ? "" : t("Not while you have an app open, and you come back where you stood")
    },
    {value: "none", label: t("Nowhere")}
]

/** Why nobody can be told of in a place ("street" or the id of a house): {text, isChosen, isUnseen, isComing}, or null where the server says who is
 *  there. isChosen: false where the person's own choice is why; isUnseen: that or their chat status is why; isComing: they have only just come there.
 *  presence is null without the town in 3D. */
export function whyNobody(place, presence) {
    const none = (text, how = {}) => ({text, isChosen: true, isUnseen: false, isComing: false, ...how}),
        unseen = () => none(t("Nobody sees you here, so you see nobody."), {isChosen: false, isUnseen: true})
    if (!presence || !presence.client || presence.wanted !== place)
        return none(place === "street" ? t("You are not in the streets now, so nobody sees you there and you see nobody.") : t("You are not in this house now, so nobody sees you there and you see nobody.")) // prettier-ignore
    if (!isShownIn(presence.choice, place, presence.isAtWork)) return unseen()
    if (presence.state === "away" && !presence.isOpen()) return none(t("Not connected. Trying again."))
    if (presence.state === "refused")
        return none(presence.why === "elsewhere" ? t("Another tab of yours took the place of this one, as there may be no more than four: this one is not seen and sees nobody until you go to another place or load the page again.") : t("Who is here cannot be told now.")) // prettier-ignore
    if (presence.state !== "in") return none(t("Looking who is here…"), {isComing: true})
    if (!presence.shown)
        return presence.isInvisible ? none(t("Your chat status is invisible, so nobody sees you and you see nobody."), {isUnseen: true}) : unseen() // prettier-ignore
    return null
}

/** Who is in a place beside the person: {people: [{id, name, state}], notes: [what else is to be said], isChosen}, as of whyNobody. */
export function whoIn(place, presence) {
    const why = whyNobody(place, presence)
    if (why) return {people: [], notes: [why.text], isChosen: why.isChosen}
    const {more, marks, tab} = presence,
        own = presence.people.filter(person => person.own).length,
        people = presence.people
            .map(({id, name, status, tab, own, outside}) => ({
                id,
                name: nameOf({name, tab, isOwn: own, isOutside: outside}, t),
                state: STATUSES[status] ? t(STATUSES[status].text) : ""
            }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        // a list says itself how many it has
        notes = people.length
            ? [more && t("and {count} more", {count: more}), ownText({own, tab}, t), behindText(marks.length, t)]
            : [countText({count: 0, more, behind: marks.length}, t)]
    return {people, notes: notes.filter(Boolean), isChosen: true}
}

/** What a visitor is told of what others see and read of them. */
export const visitText = () =>
    t("Others see a figure with the mark of a visitor. They read “Visitor”, or your name if you show it.")

/** Whether a visitor's name is told to everybody: a box where one is recorded for them, and else why there is none. */
export const ShowName = {
    name: "ThreeShowName",
    props: {name: {type: String, default: ""}, isShown: Boolean},
    emits: ["show"],
    methods: {
        t,
        // as the server has it until it says otherwise
        choose({target}) {
            const isShown = target.checked
            target.checked = this.isShown
            this.$emit("show", isShown)
        }
    },
    template: `
<label v-if="name" class="m-three-show-name"><input type="checkbox" :checked="isShown" @change="choose"><span>{{ t('Show my name to everybody: {name}', { name }) }}</span></label>
<p v-else class="m-three-show-name">{{ t('No name is recorded for you here. Whoever gave you access can record one.') }}</p>`
}

/** The question whether others may see the person, asked once: it lies beside the town and is in nobody's way. */
export const SeenAsk = {
    name: "ThreeSeenAsk",
    components: {ShowName},
    props: {isVisit: Boolean, recordedName: {type: String, default: ""}, showsName: Boolean},
    emits: ["choose", "later", "name"],
    methods: {t, choices, visitText},
    template: `
<section class="m-town-notice m-three-ask" aria-labelledby="TownSeenAsk">
    <h2 id="TownSeenAsk">{{ t('May others in the town see you?') }}</h2>
    <template v-if="isVisit"><p>{{ visitText() }} {{ t('You see others only where they can see you. Where you are is not kept. Until you choose, nobody sees you and you see nobody.') }}</p>
        <ShowName :name="recordedName" :is-shown="showsName" @show="is => $emit('name', is)"></ShowName></template>
    <p v-else>{{ t('Others see your name and where you walk, and you see theirs. While you have an app open you stand at its house, so they see which one, unless you choose the streets only. Where you are is not kept. Until you choose, nobody sees you and you see nobody.') }} {{ t('A visitor from outside sees your figure, and your name only if you share a chat.') }}</p>
    <div><button v-for="one in choices(isVisit)" :key="one.value" type="button" class="m-town-do" @click="$emit('choose', one.value)">{{ one.label }}</button></div>
    <q-btn flat round dense size="sm" icon="sym_o_close" :aria-label="t('Ask me later')" @click="$emit('later')"></q-btn>
</section>`
}

/** Who is in a place, on a page of text. It changes as they come and go. */
export const WhoIsHere = {
    name: "ThreeWhoIsHere",
    props: {place: {type: String, required: true}},
    data: () => ({who: null, hasVoices: false}),
    created() {
        const {three} = window.moqui
        this.onThree = () => this.join()
        if (three) three.listeners.add(this.onThree)
        this.join()
    },
    beforeUnmount() {
        const {three} = window.moqui
        if (three) three.listeners.delete(this.onThree)
        if (this.off) this.off()
    },
    methods: {
        t,
        // the village may come after the page, and go before it
        join() {
            const {village} = window.moqui.three || {},
                presence = (village && village.presence) || null
            if (this.off) this.off()
            this.off = presence && presence.on(() => this.read(presence))
            this.read(presence)
        },
        read(presence) {
            const who = whoIn(this.place, presence)
            this.hasVoices = !!presence && presence.voice
            // where they walk is no news here
            if (JSON.stringify(who) !== JSON.stringify(this.who)) this.who = who
        }
    },
    computed: {
        settings() {
            return (this.$root.basePath || "/apps") + "/village/Settings"
        }
    },
    template: `
<section class="m-three-present" aria-labelledby="TownWho">
    <h6 id="TownWho" class="q-mt-md q-mb-xs">{{ t('Who is here') }}</h6>
    <ul v-if="who.people.length" class="q-mt-none q-mb-sm"><li v-for="one in who.people" :key="one.id"><bdi>{{ one.name }}</bdi><span v-if="one.state" class="text-caption m-muted q-ml-xs">{{ one.state }}</span></li></ul>
    <p v-for="note in who.notes" :key="note" class="q-mb-xs">{{ note }}
        <a v-if="!who.isChosen" :href="settings">{{ t('Choose who sees you') }}</a></p>
    <p v-if="hasVoices" class="q-mb-xs">{{ t('There is no sound to turn on here. In the town in 3D you can talk to who is near, under Talk.') }}</p>
</section>`
}
