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
// What is shown in a meeting, large and flat in the page instead of on the wall of its room ("Open flat"): the shared screen or the board with all that
// the calls of the page can do with it (m-call-presentation), or whoever speaks. It covers its parent, whose other parts take no keys and no pointer
// meanwhile but those marked data-flat-stays, such as the buttons of the call. Styles: css/three-flat.css.

// hemp: mr-three:outline/MeetingRooms
window.moqui.loadStylesheet?.("/threestatic/css/three-flat.css")

const t = (text, values) => window.moqui.t(text, values)

export const MeetingFlat = {
    name: "ThreeMeetingFlat",
    props: {
        /** The Meeting (meeting.mjs) whose stage is shown. */
        meeting: {type: Object, required: true},
        /** The call as the calls of the page have it, for what one may do there. */
        view: {type: Object, default: null}
    },
    emits: ["close"],
    data: () => ({kind: "none", name: "", title: "", hasPicture: false}),
    created() {
        // a stream is the browser's own and is not made reactive
        this.off = this.meeting.on(() => this.read())
        this.read()
    },
    mounted() {
        this.before = document.activeElement
        this.stilled = [...this.$el.parentElement.children].filter(one => one !== this.$el && !one.inert && !one.hasAttribute("data-flat-stays")) // prettier-ignore
        for (const one of this.stilled) one.inert = true
        this.$refs.heading.focus()
        this.play()
        // Esc closes it wherever the focus is, as in the buttons of the call, once nothing of the shell's in front of it has taken the key; so does a phone's Back
        this.offBack = window.moqui.back?.push(() => this.$emit("close"), this.$el)
    },
    updated() {
        this.play()
    },
    beforeUnmount() {
        this.off?.()
        this.offBack?.()
        for (const one of this.stilled || []) one.inert = false
        const {video} = this.$refs
        if (video) video.srcObject = null
        // not away from who is at the buttons beside it
        const {activeElement} = document,
            isHere = activeElement === document.body || this.$el.contains(activeElement)
        if (isHere && this.before?.isConnected) this.before.focus({preventScroll: true})
    },
    methods: {
        t,
        read() {
            const {kind = "none", by, stream, title} = this.meeting.stage || {},
                person = this.meeting.people.find(({legId}) => legId === by)
            Object.assign(this, {kind, name: person?.name || "", title: title || "", hasPicture: !!stream})
            // what was opened is over
            if (kind === "none" || !this.meeting.isLive) this.$emit("close")
            else this.play()
        },
        play() {
            const {video} = this.$refs,
                stream = this.meeting.stage?.stream || null
            if (video && video.srcObject !== stream) video.srcObject = stream
        }
    },
    computed: {
        heading() {
            const {kind, name, title} = this
            if (kind === "speaker") return name || t("Who is speaking")
            return title || (kind === "board" ? t("Whiteboard") : name ? t("Shown by {name}", {name}) : t("What is shown"))
        }
    },
    template: `
<section class="m-three-flat" role="region" aria-labelledby="ThreeFlat" @keydown.esc.stop="$emit('close')">
    <header><h2 id="ThreeFlat" ref="heading" tabindex="-1"><bdi>{{ heading }}</bdi></h2>
        <q-btn no-caps outline icon="sym_o_close_fullscreen" :label="t('Back to the room##Town')" @click="$emit('close')"></q-btn></header>
    <div v-if="kind === 'speaker'" class="m-three-flat-one">
        <video v-show="hasPicture" ref="video" autoplay playsinline muted :aria-label="t('Camera of {name}', {name})"></video>
        <p v-if="!hasPicture">{{ t('The camera is off.') }}</p></div>
    <div v-else class="m-three-flat-page"><m-call-presentation :view="view"></m-call-presentation></div>
</section>`
}
