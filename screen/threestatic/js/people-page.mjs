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
// The others in the town's page (screen/village/Town.qvue): their names over them, the menu of who is here with what the person can do for all to
// see and with who sees the person, the card of one of them, and a line of what somebody did. All of it is what together.mjs knows, as the page
// reads it. A name over somebody is for the pointer; the keyboard and a screen reader have the same people in the menu (O), nearest first.
// Styles: css/three-hud.css.
// hemp: mr-three:outline/TownWalk#efolk
import {crosses} from "./pure/camera.mjs"
import {signsOf} from "./pure/earshot.mjs"
import {GESTURES, STATUSES, arrangePeople, countText, nameOf} from "./pure/people.mjs"
import {project, saidMetres, wayTo} from "./pure/places.mjs"
import {ShowName, choices, visitText, whyNobody} from "./seen.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** So many of the nearest may have their name over them, and so many are in the menu before it says how many more there are. */
const NAMED = 12,
    LISTED = 20
/** How high over the ground the foot of a name is, in metres. */
const OVER = 1.92,
    /** The same over a visitor, clear of the tag that marks them (`visitor` of SHAPES). */
    OVER_TAG = 2.5
/** The seconds that a line of what somebody did stays. */
export const NOTED = 6

/** What the page shows of the others, by now: null without a connection by which anybody could be told of. isHere: the person is among them, and
 *  otherwise `text` says why nobody is told of. others: how many of `count` are not the person's own other tabs. choice: where they are seen, "" for not chosen yet; made-up people have none.
 *  visit: null for staff, and for a visitor {name: the one that is recorded for them, or "", isShown: whether everybody is told it}. */
export function readOthers(others) {
    const {presence} = others || {}
    if (!presence || presence.client === null) return null
    const {people, village, chosen, followed, isPointing, offer} = others,
        isHere = !!people.place && people.isShown,
        count = people.count + people.more,
        why = !isHere && whyNobody(presence.wanted, presence),
        {at, yaw} = village.state,
        placeOf = id => presence.at(id, performance.now())
    const all = people.all
        .map(person => {
            const place = placeOf(person.id)
            if (!place) return null
            const {metres, way} = wayTo(at, yaw, [place.x, place.z]),
                act = people.acts.get(person.id)
            return {
                ...{id: person.id, name: nameOf(person, t), isOutside: person.isOutside, chosen: (person.isOutside && !person.isOwn && person.name) || "", status: STATUSES[person.status] || null, metres, way}, // prettier-ignore
                signs: signsOf(person),
                does: (act && (GESTURES.find(({what}) => what === act.what) || (act.what === "point" && POINT))) || null
            }
        })
        .filter(Boolean)
        .sort((a, b) => a.metres - b.metres)
    const missed = others.missed.get(chosen),
        // one who is waited for keeps their card
        person =
            all.find(({id}) => id === chosen) ||
            (missed && {id: chosen, name: nameOf(missed.person, t), status: null, signs: [], isMissed: true})
    return {
        ...{all, isHere, count, others: count - people.own, followed, isPointing, choice: presence.choice},
        visit: village.isVisit ? {name: village.choices.recordedName || "", isShown: !!presence.showsName} : null,
        text: why ? why.text : countText(people, t),
        offer: offer && {title: offer.title},
        person: person
            ? {...person, username: (others.personOf(chosen) || {}).username || "", offers: others.offersOf(chosen)}
            : null
    }
}
const POINT = {what: "point", title: "Point at a place", icon: "sym_o_arrow_outward"}

/** "Busy, 5 metres, ahead to the left": what is said of somebody after their name. */
export function whereabouts({status, metres, way, isMissed}, isInside) {
    if (isMissed) return t("Not to be seen just now")
    const far = isInside ? Math.round(metres) : saidMetres(metres)
    return [status && t(status.text), !far ? t("beside you") : far === 1 ? t("1 metre") : t("{count} metres", {count: far}), far && t(way)].filter(Boolean).join(t(", ##Town")) // prettier-ignore
}

/** That somebody listens and that they have the microphone on (pure/earshot.mjs), with what else is said of them. */
const signs = one => `<small v-if="${one}.signs.length" class="m-three-signs"><span v-for="sign in ${one}.signs" :key="sign.what" :data-sign="sign.what"><q-icon :name="sign.icon" size="1.1rem"></q-icon>{{ t(sign.text) }}</span></small>` // prettier-ignore

/** The names over the others. place() puts them there after each picture that is drawn, clear of what `taken` has. A long name is cut, so what says that
 *  somebody is a visitor stands beside it: the name is their own word. */
export const PeopleNames = {
    name: "ThreePeopleNames",
    props: {all: {type: Array, required: true}, chosen: {type: String, default: ""}},
    emits: ["choose"],
    computed: {
        near() {
            return this.all.slice(0, NAMED)
        }
    },
    watch: {
        near() {
            this.sizes = new Map()
        }
    },
    created() {
        this.sizes = new Map()
        this.was = {}
    },
    methods: {
        t,
        /** others: together.mjs'; edge: the part of the window the names are in; taken: rectangles they keep off; houses: what hides who is
         *  behind it; asked: the one under the pointer. */
        place({others, edge, taken, houses = [], faded = [], asked = "", most = 8}) {
            const {camera} = others.village.world,
                [view, projection] = [camera.matrixWorldInverse.elements, camera.projectionMatrix.elements],
                window_ = {width: window.innerWidth, height: window.innerHeight},
                eye = [camera.position.x, camera.position.y, camera.position.z],
                solid = houses.filter(({id, blocks}) => blocks && !faded.includes(id)),
                elements = [...this.$el.children]
            const items = [],
                // of all who are drawn and of the person themselves, though most have no name in the window
                all = others.stage ? [...others.stage.stands.values()].map(({id, x, z}) => [id, x, z]) : this.near.map(({id}) => [id, others.placeOf(id)]).filter(([, place]) => place).map(([id, {x, z}]) => [id, x, z]), // prettier-ignore
                heads = [...all, ["", ...others.village.walker.at]]
                    .map(([id, x, z]) => ({id, ...project([x, OVER, z], view, projection, window_)}))
                    .filter(({deep}) => deep > 1)
                    .map(({id, x, y}) => ({id, x: x - edge.left, y: y - edge.top}))
            for (const [at, {id, isOutside}] of this.near.entries()) {
                const element = elements[at],
                    place = element && others.placeOf(id)
                if (!place) continue
                const over = isOutside ? OVER_TAG : OVER
                if (!this.sizes.has(id)) this.sizes.set(id, {width: element.offsetWidth, height: element.offsetHeight})
                const {x, y, deep} = project([place.x, over, place.z], view, projection, window_),
                    metre = (project([place.x, 0, place.z], view, projection, window_).y - y) / over,
                    isAsked = id === asked || id === this.chosen,
                    isHidden = solid.some(({blocks}) => blocks.some(block => crosses(eye, [place.x, 1.4, place.z], block)))
                items.push({...{id, element, metre, x: x - edge.left, y: y - edge.top, isAsked, far: deep, isBefore: deep > 1 && !isHidden}, ...this.sizes.get(id)}) // prettier-ignore
            }
            const now = arrangePeople(items, edge, {taken, heads, most, was: this.was})
            for (const {id, element} of items) {
                const spot = now[id]
                element.classList.toggle("is-out", !spot)
                if (!spot) continue
                element.classList.toggle("has-stem", spot.stem > 0)
                element.style.setProperty("--m-stem", Math.round(spot.stem) + "px")
                element.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, -100%)`
            }
            this.was = now
        }
    },
    template: `
<div class="m-three-people" aria-hidden="true">
    <button v-for="one in near" :key="one.id" type="button" tabindex="-1" class="m-three-who is-out" :class="{ 'is-chosen': one.id === chosen }" :data-person="one.id" data-three-controls @click="$emit('choose', one.id)">
        <q-icon v-if="one.does" class="m-three-does" :name="one.does.icon" size="1.1rem"></q-icon><span dir="auto">{{ one.chosen || one.name }}</span><b v-if="one.chosen">{{ t("(visitor)") }}</b><q-icon v-if="one.status" :name="one.status.icon" size="1rem"></q-icon><q-icon v-for="sign in one.signs" :key="sign.what" :name="sign.icon" size="1rem"></q-icon></button>
</div>`
}

/** Who is here, what the person can do for all to see, and who sees them. textHref: the same people on a page of text. */
export const PeopleList = {
    name: "ThreePeopleList",
    components: {ShowName},
    props: {others: {type: Object, required: true}, isInside: Boolean, textHref: {type: String, required: true}},
    emits: ["choose", "gesture", "point", "see", "name", "text"],
    data: () => ({GESTURES, POINT, order: []}),
    computed: {
        // in the order they had as the list was opened, and who came since after them: nobody moves away from under a pointer
        shown() {
            const {order} = this,
                placeOf = ({id}) => order.indexOf(id) + 1 || Infinity
            return [...this.others.all].sort((a, b) => placeOf(a) - placeOf(b) || 0).slice(0, LISTED)
        },
        more() {
            return this.others.count - this.shown.length
        }
    },
    watch: {
        others: {
            immediate: true,
            handler({all}) {
                const came = all.filter(({id}) => !this.order.includes(id)).map(({id}) => id)
                if (came.length) this.order = [...this.order, ...came]
            }
        }
    },
    methods: {t, whereabouts, choices, visitText},
    template: `
<div class="m-three-folk">
    <p>{{ others.text }}</p>
    <div v-if="others.isHere" class="m-three-gestures" role="group" :aria-label="t('For all to see')">
        <button v-for="one in GESTURES" :key="one.what" type="button" @click="$emit('gesture', one.what)"><q-icon :name="one.icon" size="1.25rem"></q-icon><span>{{ t(one.title) }}</span></button>
        <button v-if="!others.visit" type="button" @click="$emit('point')"><q-icon :name="POINT.icon" size="1.25rem"></q-icon><span>{{ t('Point##Town') }}</span></button>
    </div>
    <ul v-if="shown.length"><li v-for="one in shown" :key="one.id"><button type="button" @click="$emit('choose', one.id)">
        <q-icon :name="one.status ? one.status.icon : 'sym_o_person'" size="1.2rem"></q-icon><span><b><bdi>{{ one.name }}</bdi></b><small>{{ whereabouts(one, isInside) }}</small>${signs("one")}</span></button></li>
        <li v-if="more > 0" class="m-three-soft">{{ t('and {count} more', { count: more }) }}</li></ul>
    <fieldset v-if="typeof others.choice === 'string'"><legend>{{ t('Others see you') }}</legend>
        <label v-for="one in choices(!!others.visit)" :key="one.value"><input type="radio" name="TownSeen" :value="one.value" :checked="others.choice === one.value" @change="$emit('see', one.value)"><span>{{ one.label }}<small v-if="one.note">{{ one.note }}</small></span></label>
        <template v-if="others.visit"><p>{{ visitText() }}</p><ShowName :name="others.visit.name" :is-shown="others.visit.isShown" @show="is => $emit('name', is)"></ShowName></template></fieldset>
    <a class="m-three-as-text" :href="textHref" @click="$emit('text', $event)">{{ t('Who is here, as text') }}</a>
</div>`
}

/** One of them: what is known, and what can be done. */
export const PersonCard = {
    name: "ThreePersonCard",
    props: {person: {type: Object, required: true}, isInside: Boolean},
    emits: ["take", "close"],
    methods: {t, whereabouts},
    template: `
<section class="m-three-told m-three-person" data-three-controls data-three-cover tabindex="-1" :aria-label="person.name">
    <q-btn flat round dense icon="sym_o_close" :aria-label="t('Close')" @click="$emit('close')"></q-btn>
    <h2><q-icon :name="person.status ? person.status.icon : 'sym_o_person'" size="1.3em"></q-icon><bdi>{{ person.name }}</bdi><small v-if="person.username" class="m-three-username"><bdi>{{ person.username }}</bdi></small></h2>
    <p>{{ whereabouts(person, isInside) }}${signs("person")}</p>
    <ul><li v-for="one in person.offers" :key="one.what === 'unfollow' ? 'follow' : one.what"><button type="button" :data-do="one.what" @click="$emit('take', one.what)"><q-icon :name="one.icon" size="1.2rem" class="q-mr-xs"></q-icon>{{ t(one.title) }}</button></li></ul>
</section>`
}

/** What somebody did, which the page says in its live region too, and what is offered of the one that is walked with. */
export const PeopleNote = {
    name: "ThreePeopleNote",
    props: {text: {type: String, default: ""}, icon: {type: String, default: ""}, offer: {type: Object, default: null}},
    emits: ["take", "close"],
    methods: {t},
    template: `
<div class="m-three-note" data-three-controls data-three-cover>
    <q-icon :name="offer ? 'sym_o_directions_walk' : icon || 'sym_o_person'" size="1.25em"></q-icon>
    <button v-if="offer" type="button" class="m-town-do" @click="$emit('take')">{{ offer.title }}</button><span v-else>{{ text }}</span>
    <q-btn flat round dense size="sm" icon="sym_o_close" :aria-label="t('Close')" @click="$emit('close')"></q-btn>
</div>`
}
