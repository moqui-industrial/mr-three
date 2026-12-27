/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// The guided walks (script/Walks.js): a person is led from stop to stop, and at each is told one sentence, what waits there, and a page to
// try. A walk can be left at any stop and taken up there again (THREE_TOUR), also on another device. Its way lies in the streets as a path of
// the business does, with its numbers. Styles: css/three-hud.css. The data are pure/guided.mjs's.
// hemp: mr-three:outline/TownWalk#eguid
import {pathOf} from "./pure/guided.mjs"
import {shownOf} from "./pure/paths.mjs"

const t = (text, values) => window.moqui.t(text, values)

/** The walks there are for the user, asked for once in a page. */
export async function loadWalks(shell) {
    const user = shell.userId || "",
        kept = window.moqui.threeWalks
    if (kept && kept.user === user) return kept.walks
    const {json} = await window.moqui.request((shell.linkBasePath || "/qapps") + "/village/Town/walks"),
        walks = (json && json.walks) || []
    window.moqui.threeWalks = {user, walks}
    return walks
}
/** The stop at which a walk was left, by what is kept of it ("distribution 3"): {id, index}, or null. */
export function leftAt(kept) {
    const [, id, stop] = /^([\w-]+) (\d+)/.exec(kept || "") || []
    return id ? {id, index: Number(stop) - 1} : null
}

/** Where in its walk a stop is, by the numbers that lie in the streets: one that is behind shut gates has none there. */
const placeIn = ({title: walk, count}, {number}) =>
    number ? t("{walk}, stop {number} of {count}", {walk, number, count}) : t("{walk}, between its stops", {walk})

export class Tour {
    constructor(village) {
        Object.assign(this, {village, walks: null, walk: null, index: 0})
        const {tour} = village.choices
        this.left = leftAt(tour)
        // a page that is loaded again goes on with it
        const {tour: going} = village.three.store.read()
        if (going) this.start(going.id, going.index, true)
    }
    get stop() {
        return this.walk ? this.walk.stops[this.index] : null
    }
    async load() {
        try {
            this.walks = await loadWalks(this.village.shell)
        } catch (err) {
            console.info("The guided walks were not read", err && err.status)
        }
        this.isFailed = !this.walks
        return !this.isFailed
    }
    /** Begin a walk, or go on with it at a stop. isAgain: they were on it as the page was loaded, so they are not sent anywhere. */
    async start(id, index = 0, isAgain = false) {
        if (!this.walks && !(await this.load())) {
            if (!this.village.closed) this.village.acts.tell({text: t("The guided walks could not be read."), isRefused: true})
            return false
        }
        const walk = this.walks.find(one => one.id === id),
            {village} = this
        if (!walk || village.closed) return false
        this.walk = walk
        this.lay()
        this.to(Math.min(index, walk.stops.length - 1), !isAgain)
        return true
    }
    /** To a stop, which is told at once; they go there meanwhile. */
    to(index, isGoing = true) {
        const {walk, village} = this
        if (!walk || !walk.stops[index]) return
        this.index = index
        village.three.store.write({tour: {id: walk.id, index}})
        this.keep()
        village.look(null)
        village.way.look()
        village.tell("tour")
        if (isGoing) this.go()
    }
    next() {
        this.to(this.index + 1)
    }
    back() {
        this.to(this.index - 1)
    }
    get isLast() {
        return !!this.walk && this.index === this.walk.stops.length - 1
    }
    /** To the door of the stop's house. One who stands at it already goes in where the stop is a station of its room, and in the room to that. */
    go() {
        const {stop, village} = this,
            {inside, state} = village
        if (!stop) return
        const isAtHouse = inside ? inside.house === stop.at : state.house === stop.at
        if (this.canGoIn && isAtHouse) {
            // as soon as the room is there
            this.isGoingIn = true
            village.goIn(stop.at)
        } else village.way.go()
    }
    get isInRoom() {
        const {stop, village} = this
        return !!(stop && village.inside && village.inside.house === stop.at)
    }
    /** Whether the stop is at a station that is there for them, and they are not in its room. */
    get canGoIn() {
        const {stop} = this
        return !!(stop && stop.station) && !this.isInRoom
    }
    goIn() {
        this.isGoingIn = true
        this.village.goIn(this.stop.at)
    }
    changedSpace() {
        if (!this.isGoingIn) return
        this.isGoingIn = false
        const {stop, village} = this
        if (stop && village.inside && village.inside.house === stop.at) village.way.go()
    }
    /** Ends at its last stop, and before that it is left, to be taken up again there. Answers whether they came to the end. */
    leave() {
        const {village, walk, index, isLast} = this
        if (!walk) return false
        this.left = isLast ? null : {id: walk.id, index}
        if (isLast) village.sounds.play("bell")
        this.walk = null
        village.three.store.write({tour: null})
        this.keep()
        this.lay()
        village.way.look()
        village.tell("tour")
        return isLast
    }
    /** The stop to go on from, for the user and not for the tab. */
    keep() {
        const {walk, index, left, village} = this,
            at = walk ? {id: walk.id, index} : left,
            text = at ? `${at.id} ${at.index + 1}` : ""
        if (text === this.kept) return
        this.kept = text
        if (village.shell.setPreference) village.shell.setPreference("THREE_TOUR", text)
    }
    /** What lies in the streets for it, as shownOf has it: the path it goes along, unless that is on already, or one of its own. */
    shown(paths, chosen) {
        const {walk, village} = this
        if (!walk) return []
        if (walk.path) return chosen.includes(walk.path) ? [] : shownOf(paths, [walk.path])
        const path = pathOf(walk, id => village.town.houseOf(id))
        return path ? [{...path, legs: path.stops.slice(1).map(({at}, index) => ({from: path.stops[index].at, to: at}))}] : []
    }
    lay() {
        this.village.layPaths(this.village.chosen)
    }
    /** What stands on the handcarts of the stop: what waits there to go on, each with its list. */
    get waits() {
        const {walk, stop, village} = this,
            {street} = village.standing
        if (!stop || !walk.path) return []
        return ((street && street.handoffs) || []).filter(({way, stop: at}) => way === walk.path && at === stop.index)
    }
    /** For the page: the stop with all that is told of it, or null. */
    get told() {
        const {walk, stop, index, isLast, village} = this
        if (!walk) return null
        const {inside} = village,
            isIn = !!inside && inside.house === stop.at,
            station = isIn && stop.station && inside.view.stations.find(({id}) => id === stop.station),
            // in the room it is the station alone that says whether it is theirs, whoever has the app
            isAtStation = isIn && !!stop.station,
            isShutThere = isAtStation ? !station : stop.isStationShut,
            isClosed = stop.door === "shuttered" && !isAtStation
        return {
            id: walk.id,
            title: walk.title,
            index,
            place: placeIn(walk, stop),
            at: stop.at,
            names: [stop.title, stop.appTitle].filter(Boolean),
            station: station ? station.title : "",
            stationId: station ? station.id : "",
            // what is to be said of a door that is not open to them, or of a station that is not there for them
            shut: isClosed
                ? stop.room
                    ? t("Its front is open to you")
                    : t("Not open to you")
                : isShutThere
                  ? t("The place for this is not open to you")
                  : "",
            say: stop.say,
            waits: this.waits.map(({text, path, parameters}) => ({text, path, parameters})),
            try: stop.try,
            isFirst: index === 0,
            isLast,
            canGoIn: this.canGoIn,
            // the way in that does not lead to the stop's own place says so
            front: (!isIn && stop.front) || ""
        }
    }
}

/** The stop one is at: its sentence, what waits there, the page to try, and the way on. */
export const WalkStop = {
    name: "ThreeWalkStop",
    // stop: Tour.told; way: what way.mjs says of it, or null; hrefOf(path, parameters) makes an address
    props: {
        stop: {type: Object, required: true},
        way: {type: Object, default: null},
        hrefOf: {type: Function, required: true},
        isTouch: Boolean
    },
    emits: ["next", "back", "leave", "there", "in", "go"],
    methods: {
        t,
        address({path, parameters}) {
            return this.hrefOf(path, parameters)
        }
    },
    template: `
<section class="m-three-walk" data-three-controls data-three-cover aria-labelledby="TownWalkStop">
    <header><p>{{ stop.place }}</p>
        <h2 id="TownWalkStop">{{ stop.names.join(' · ') }}<small v-if="stop.station"> · {{ stop.station }}</small></h2>
        <q-btn flat round dense size="sm" icon="sym_o_close" :aria-label="t('Leave the walk')" @click="$emit('leave')"></q-btn></header>
    <p v-if="stop.say">{{ stop.say }}</p>
    <p v-if="stop.shut" class="m-three-soft">{{ stop.shut }}</p>
    <p v-for="(one, at) in stop.waits" :key="at" class="m-three-waits"><a v-if="one.path" :href="address(one)" @click="$emit('go', $event, address(one))">{{ one.text }}</a><span v-else>{{ one.text }}</span></p>
    <p v-if="way && !way.isHere" class="m-three-soft m-three-whither"><q-icon name="sym_o_navigation" size="1.2rem" :style="{ transform: 'rotate(' + way.turn + 'rad)' }"></q-icon>{{ way.words }}<button type="button" class="m-three-open" @click="$emit('there')">{{ t('Go there') }}</button></p>
    <footer>
        <!-- not disabled, or the focus would be nowhere for who came back to the first stop by it -->
        <button type="button" class="m-town-do" :aria-disabled="stop.isFirst ? 'true' : undefined" aria-keyshortcuts="B" @click="!stop.isFirst && $emit('back')">{{ t('Back') }}</button>
        <button v-if="stop.canGoIn" type="button" class="m-town-do" @click="$emit('in')">{{ t('Go in') }}</button>
        <button v-else-if="stop.front" type="button" class="m-town-do" @click="$emit('in')">{{ t('Go in: {place}', { place: stop.front }) }}</button>
        <a v-if="stop.try" class="m-town-do" :href="address(stop.try)" aria-keyshortcuts="T" @click="$emit('go', $event, address(stop.try))">{{ t('Try it: {page}', { page: stop.try.title }) }}</a>
        <button type="button" class="m-town-do is-main" aria-keyshortcuts="N" @click="stop.isLast ? $emit('leave') : $emit('next')">{{ stop.isLast ? t('Done') : t('Next') }}</button>
    </footer>
</section>`
}

/** The walks there are, each to begin, or to go on with where it was left. */
export const WalkList = {
    name: "ThreeWalkList",
    // walks: loadWalks; isFailed, that they could not be read; left: where one was left, or null; hrefOf(id) makes the address of a walk where the
    // list stands beside the map. again: they are to be asked for once more
    props: {
        walks: {type: Array, default: null},
        isFailed: Boolean,
        left: {type: Object, default: null},
        hrefOf: {type: Function, default: null}
    },
    emits: ["start", "again"],
    methods: {
        t,
        isLeft({id}) {
            return !!this.left && this.left.id === id
        },
        words(walk) {
            const {count, stops} = walk,
                {number} = (this.isLeft(walk) && stops[this.left.index]) || {}
            return !this.isLeft(walk)
                ? t("{count} stops", {count})
                : number
                  ? t("Go on at stop {number} of {count}", {number, count})
                  : t("Go on where you left it")
        }
    },
    template: `
<ul class="m-town-paths m-town-walks" :aria-label="t('Guided walks')">
    <li v-if="isFailed && !walks" class="m-town-unread"><span class="m-town-second" role="alert">{{ t('The guided walks could not be read.') }}</span> <button type="button" class="m-town-do" @click="$emit('again')">{{ t('Try again') }}</button></li>
    <li v-else-if="!walks"><span class="m-town-second">{{ t('Reading the walks…') }}</span></li>
    <li v-for="walk in walks" :key="walk.id"><component :is="hrefOf ? 'a' : 'button'" :type="hrefOf ? undefined : 'button'" class="m-town-switch" :href="hrefOf ? hrefOf(walk.id) : undefined" :data-walk="walk.id" @click="$emit('start', $event, walk, isLeft(walk) ? left.index : 0)">
        <q-icon :name="isLeft(walk) ? 'sym_o_resume' : 'sym_o_tour'" size="1.35rem"></q-icon>
        <span class="m-town-lines"><span class="m-town-first">{{ walk.title }}</span><span class="m-town-second">{{ walk.about }} · {{ words(walk) }}</span></span></component></li>
</ul>`
}
