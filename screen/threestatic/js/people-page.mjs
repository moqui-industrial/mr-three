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
// The others in the town's page (screen/village/Town.qvue): their names over them, the menu of who is here with what the person can do for
// all to see, the card of one of them, and a line of what somebody did. All of it is what together.mjs knows, as the page reads it. A name over
// somebody is for the pointer; the keyboard and a screen reader have the same people in the menu (O), nearest first. Styles: css/three-hud.css.
// hemp: mr-three:outline/TownWalk#efolk
import {crosses} from "./pure/camera.mjs"
import {GESTURES, STATUSES, arrangePeople, countText, nameOf} from "./pure/people.mjs"
import {project, saidMetres, wayTo} from "./pure/places.mjs"

const t = (text, values) => window.moqui.t(text, values)
/** So many of the nearest may have their name over them, and so many are in the menu before it says how many more there are. */
const NAMED = 12,
    LISTED = 20
/** How high over the ground the foot of a name is, in metres. */
const OVER = 1.92
/** The seconds that a line of what somebody did stays. */
export const NOTED = 6

/** What the page shows of the others, by now: null where nobody is told of. */
export function readOthers(others) {
    if (!others || !others.people.place) return null
    const {people, village, chosen, followed, isPointing, offer} = others,
        {at, yaw} = village.state,
        placeOf = id => (others.presence ? others.presence.at(id, performance.now()) : null)
    const all = people.all
        .map(person => {
            const place = placeOf(person.id)
            if (!place) return null
            const {metres, way} = wayTo(at, yaw, [place.x, place.z]),
                act = people.acts.get(person.id)
            return {
                ...{id: person.id, name: nameOf(person, t), status: STATUSES[person.status] || null, metres, way},
                does: (act && (GESTURES.find(({what}) => what === act.what) || (act.what === "point" && POINT))) || null
            }
        })
        .filter(Boolean)
        .sort((a, b) => a.metres - b.metres)
    const person = all.find(({id}) => id === chosen)
    return {
        ...{all, isShown: people.isShown, count: people.count + people.more, text: countText(people, t), followed, isPointing},
        offer: offer && {title: offer.title},
        person: person ? {...person, offers: others.offersOf(person.id)} : null
    }
}
const POINT = {what: "point", title: "Point at a place", icon: "sym_o_arrow_outward"}

/** "Busy, 5 metres, ahead to the left": what is said of somebody after their name. */
export function whereabouts({status, metres, way}, isInside) {
    const far = isInside ? Math.round(metres) : saidMetres(metres)
    return [status && t(status.text), !far ? t("beside you") : far === 1 ? t("1 metre") : t("{count} metres", {count: far}), far && t(way)].filter(Boolean).join(", ") // prettier-ignore
}

/** The names over the others. place() puts them there after each picture that is drawn, clear of what `taken` has. */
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
            for (const [at, {id}] of this.near.entries()) {
                const element = elements[at],
                    place = element && others.placeOf(id)
                if (!place) continue
                if (!this.sizes.has(id)) this.sizes.set(id, {width: element.offsetWidth, height: element.offsetHeight})
                const {x, y, deep} = project([place.x, OVER, place.z], view, projection, window_),
                    isAsked = id === asked || id === this.chosen,
                    isHidden = solid.some(({blocks}) => blocks.some(block => crosses(eye, [place.x, 1.4, place.z], block)))
                items.push({...{id, element, x: x - edge.left, y: y - edge.top, isAsked, far: deep, isBefore: deep > 1 && !isHidden}, ...this.sizes.get(id)}) // prettier-ignore
            }
            const now = arrangePeople(items, edge, {taken, heads, most, was: this.was})
            for (const {id, element} of items) {
                const spot = now[id]
                element.classList.toggle("is-out", !spot)
                if (spot)
                    element.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y)}px) translate(-50%, -100%)`
            }
            this.was = now
        }
    },
    template: `
<div class="m-three-people" aria-hidden="true">
    <button v-for="one in near" :key="one.id" type="button" tabindex="-1" class="m-three-who is-out" :class="{ 'is-chosen': one.id === chosen }" :data-person="one.id" data-three-controls @click="$emit('choose', one.id)">
        <q-icon v-if="one.does" class="m-three-does" :name="one.does.icon" size="1.1rem"></q-icon><span>{{ one.name }}</span><q-icon v-if="one.status" :name="one.status.icon" size="1rem"></q-icon></button>
</div>`
}

/** Who is here, and what the person can do for all to see. */
export const PeopleList = {
    name: "ThreePeopleList",
    props: {others: {type: Object, required: true}, isInside: Boolean},
    emits: ["choose", "gesture", "point"],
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
    methods: {t, whereabouts},
    template: `
<div class="m-three-folk">
    <p>{{ others.isShown ? others.text : t('You are not shown here, so you see nobody.') }}</p>
    <div class="m-three-gestures" role="group" :aria-label="t('For all to see')">
        <button v-for="one in GESTURES" :key="one.what" type="button" @click="$emit('gesture', one.what)"><q-icon :name="one.icon" size="1.25rem"></q-icon><span>{{ t(one.title) }}</span></button>
        <button type="button" @click="$emit('point')"><q-icon :name="POINT.icon" size="1.25rem"></q-icon><span>{{ t('Point') }}</span></button>
    </div>
    <ul v-if="shown.length"><li v-for="one in shown" :key="one.id"><button type="button" @click="$emit('choose', one.id)">
        <q-icon :name="one.status ? one.status.icon : 'sym_o_person'" size="1.2rem"></q-icon><span><b>{{ one.name }}</b><small>{{ whereabouts(one, isInside) }}</small></span></button></li>
        <li v-if="more > 0" class="m-three-soft">{{ t('and {count} more', { count: more }) }}</li></ul>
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
    <h2><q-icon :name="person.status ? person.status.icon : 'sym_o_person'" size="1.3em"></q-icon>{{ person.name }}</h2>
    <p>{{ whereabouts(person, isInside) }}</p>
    <ul><li v-for="one in person.offers" :key="one.what"><button type="button" :data-do="one.what" @click="$emit('take', one.what)"><q-icon :name="one.icon" size="1.2rem" class="q-mr-xs"></q-icon>{{ t(one.title) }}</button></li></ul>
</section>`
}

/** What somebody did, which the page says in its live region too, and what is offered of the one that is walked with. */
export const PeopleNote = {
    name: "ThreePeopleNote",
    props: {text: {type: String, default: ""}, offer: {type: Object, default: null}},
    emits: ["take", "close"],
    methods: {t},
    template: `
<div class="m-three-note" data-three-controls data-three-cover>
    <q-icon :name="offer ? 'sym_o_directions_walk' : 'sym_o_person'" size="1.25em"></q-icon>
    <button v-if="offer" type="button" class="m-town-do" @click="$emit('take')">{{ offer.title }}</button><span v-else>{{ text }}</span>
    <q-btn flat round dense size="sm" icon="sym_o_close" :aria-label="t('Close')" @click="$emit('close')"></q-btn>
</div>`
}
