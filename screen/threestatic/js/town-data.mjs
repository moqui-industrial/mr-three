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
// The town as it is for the user and what waits in it, asked for in one way by the map (screen/village/Map.qvue) and by the town in 3D
// (village.mjs): asked again after the shortest time a basket gives, when the shell is told that a count changed, and when the
// town is seen again; never while it is not seen. The last answers stay in the page (moqui.threeTown), so coming back from an app
// shows them at once. A failure leaves them, marked as old, and so does a session that ended, which the shell asks to sign in to
// again; a refusal takes them away.
import {changedCounts} from "./pure/map.mjs"
import {ASKED, Reader, pauseOf} from "./reader.mjs"

/** Keeps which of its two pages, "map" or "town", the village opens with next time (THREE_VIEW). Each page says so as it is come to. `answered`
 *  is what the server said when the page was filled, which a switch since has made old: what was last kept is in the page. */
export function keepView(shell, view, answered) {
    const {moqui} = window,
        user = shell.userId || "",
        last = moqui.threeView && moqui.threeView.user === user ? moqui.threeView.view : answered
    moqui.threeView = {user, view}
    if (view !== last && shell.setPreference) shell.setPreference("THREE_VIEW", view)
}

/** The paths of the business that are on, as their ids: what was last kept in this page or answered to it, else what the server `answered` as
 *  the page was filled. */
export function keptPaths(shell, answered) {
    const kept = window.moqui.threePaths
    return kept && kept.user === (shell.userId || "") ? kept.ids : answered || []
}
/** Keeps them for the user (THREE_PATHS), and in the page, so the map and the town show the same without a reload. `since` is when the server
 *  had them, once it has. */
export async function keepPaths(shell, ids) {
    const kept = (window.moqui.threePaths = {user: shell.userId || "", ids, since: Infinity})
    if (shell.setPreference) await shell.setPreference("THREE_PATHS", ids.join(","))
    kept.since = performance.now()
}
/** What the server says is on, which another window of the person's may have changed. It counts where it was asked for, `at` that time, after
 *  the last choice of this page had come to it. Answers whether other paths are on by it. */
function answeredPaths(user, ids = [], at) {
    const kept = window.moqui.threePaths,
        isOurs = !!kept && kept.user === user
    if (isOurs && !(kept.since < at)) return false
    window.moqui.threePaths = {user, ids, since: 0}
    return isOurs && kept.ids.join() !== ids.join()
}

/** A visitor's page asks for the town itself again after so many milliseconds: nothing waits at its doors, and one whose grant has ended is to see it. */
const VISIT_EVERY = 300000

export class TownData extends Reader {
    /** shell: the page's root component. base: where the two addresses are. changed(what, news) is called with "town", "baskets" (news
     *  are the houses where another number waits than before: {house, count}), "stale", "failed" or "refused". */
    constructor({shell, base = (shell.linkBasePath || "/qapps") + "/village/Map", changed = () => {}}) {
        super(shell)
        // `at` is when the town that is shown was asked for (performance.now), and 0 for one that was kept
        Object.assign(this, {base, changed, town: null, baskets: [], at: 0, askedAt: 0})
    }
    get isThere() {
        return !!this.town
    }
    /** Whether it is the town of a visitor, of which there is nothing but itself to ask for: `baskets` would be refused, and close the village. */
    get isVisit() {
        return !!this.town?.visit
    }
    ask(name) {
        if (!name) {
            name = this.isVisit ? "town" : "baskets"
            this.askedAt = performance.now()
        }
        return window.moqui.request(`${this.base}/${name}`)
    }
    /** What this page was answered before, for the same user. */
    kept() {
        const kept = window.moqui.threeTown
        return kept && kept.user === this.user ? kept : null
    }
    /** Shows what was kept, which another page may have asked for since, asks for the town, and then for what waits. asked: the request, and
     *  `at` its time (performance.now), where the page sent it before this module was there. */
    async load(asked = this.ask("town"), at = performance.now()) {
        const kept = this.kept(),
            isOther = town => JSON.stringify(this.town) !== JSON.stringify(town)
        this.failed = this.asleep = false
        this.at = 0
        let isNew = false
        if (kept && isOther(kept.town)) this.show(kept.town, kept.baskets)
        try {
            const {json} = await asked
            if (this.stopped) return
            if (!json || !json.layout) throw new Error("no town")
            window.moqui.threeTown = {user: this.user, town: json, baskets: kept ? kept.baskets : null}
            this.at = at
            isNew = true
            const isChanged = answeredPaths(this.user, json.choices?.paths, at)
            if (isChanged || isOther(json)) this.show(json, kept && kept.baskets)
        } catch (err) {
            if (this.stopped) return
            console.error("The village did not load", err)
            if (err && err.status === 403) this.drop()
            if (!this.town) {
                this.failed = true
                this.changed("failed")
                return
            }
        }
        // who comes back from an app may have done there what waited
        if (this.due !== ASKED) this.due = this.isVisit && isNew ? Date.now() + this.every : 0
        await this.goOn()
    }
    /** Asks for the town alone, for who is in a room of it: a look or a mod may be another. What waits at the doors is read as they come out. */
    async renew() {
        const at = performance.now()
        try {
            const {json} = await this.ask("town")
            if (!this.stopped) this.takeTown(json, at)
        } catch (err) {
            if (this.stopped) return
            console.info("The village was not read again", err?.status)
            if (err?.status === 403) this.drop()
        }
    }
    /** The town as it was asked for at a time; it is shown where it is another. */
    takeTown(json, at) {
        if (!json?.layout) return
        window.moqui.threeTown = {user: this.user, town: json, baskets: this.baskets}
        this.at = at
        if (JSON.stringify(this.town) !== JSON.stringify(json)) this.show(json)
    }
    show(town, baskets) {
        this.town = town
        if (baskets) this.baskets = baskets
        this.changed("town")
    }
    /** Someone who may no longer enter keeps nothing of what was shown. */
    drop() {
        window.moqui.threeTown = null
        Object.assign(this, {town: null, baskets: [], stale: false, failed: true})
        clearTimeout(this.timer)
        this.changed("refused")
    }
    take(json) {
        if (this.isVisit) {
            this.takeTown(json, this.askedAt)
            return
        }
        const before = this.baskets
        this.baskets = (json && json.baskets) || []
        if (window.moqui.threeTown) window.moqui.threeTown.baskets = this.baskets
        this.changed("baskets", this.isRead ? changedCounts(before, this.baskets) : [])
    }
    missed(err) {
        console.info("What waits in the village was not read", err && err.status)
        if (err && err.status === 403) {
            this.drop()
            return
        }
        if (this.isVisit) return
        this.stale = true
        this.changed("stale")
    }
    /** The shortest time any basket gives, in milliseconds. */
    get every() {
        if (this.isVisit) return VISIT_EVERY
        return Math.min(
            ...this.baskets.map(({refreshSeconds}) => pauseOf(refreshSeconds)),
            this.baskets.length ? Infinity : 60000
        )
    }
    /** When the oldest of what is shown was counted: the server keeps an answer for a while, so it can be before it was asked. */
    get asOf() {
        return this.baskets.map(({asOf}) => asOf).filter(Boolean).sort()[0] || "" // prettier-ignore
    }
}
