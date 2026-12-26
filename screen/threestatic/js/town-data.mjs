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

/** Under way: what is asked for now has no time at which it is to be asked for. */
const ASKED = Infinity

/** Keeps which of its two pages, "map" or "town", the village opens with next time (THREE_VIEW). Each page says so as it is come to. `answered`
 *  is what the server said when the page was filled, which a switch since has made old: what was last kept is in the page. */
export function keepView(shell, view, answered) {
    const {moqui} = window,
        user = shell.userId || "",
        last = moqui.threeView && moqui.threeView.user === user ? moqui.threeView.view : answered
    moqui.threeView = {user, view}
    if (view !== last && shell.setPreference) shell.setPreference("THREE_VIEW", view)
}

export class TownData {
    /** shell: the page's root component. base: where the two addresses are. changed(what, news) is called with "town", "baskets" (news
     *  are the houses where another number waits than before: {house, count}), "stale", "failed" or "refused". */
    constructor({shell, base = (shell.linkBasePath || "/qapps") + "/village/Map", changed = () => {}}) {
        Object.assign(this, {base, changed, user: shell.userId || "", town: null, baskets: [], stale: false, failed: false})
        this.isRead = false
        this.turn = 0
        // when what waits is to be asked for: a time, 0 for at once, or ASKED
        this.due = 0
        // a page lies over the town; whether the window is seen is the browser's to say
        this.asleep = false
        this.onSeen = () => this.goOn()
        document.addEventListener("visibilitychange", this.onSeen)
        // the shell's own numbers; their first answer is no change
        this.offCounts = shell.$watch(
            () => shell.shellCounts,
            (counts, before) => {
                if (!before || !Object.keys(before).length) return
                clearTimeout(this.countsTimer)
                this.countsTimer = setTimeout(() => {
                    this.due = 0
                    this.goOn()
                }, 1000)
            }
        )
    }
    ask(name) {
        return window.moqui.request(`${this.base}/${name}`)
    }
    /** What this page was answered before, for the same user. */
    kept() {
        const kept = window.moqui.threeTown
        return kept && kept.user === this.user ? kept : null
    }
    /** Shows what was kept, which another page may have asked for since, asks for the town, and then for what waits. asked: the request,
     *  where the page sent it before this module was there. */
    async load(asked = this.ask("town")) {
        const kept = this.kept(),
            isOther = town => JSON.stringify(this.town) !== JSON.stringify(town)
        this.failed = this.asleep = false
        if (kept && isOther(kept.town)) this.take(kept.town, kept.baskets)
        try {
            const {json} = await asked
            if (this.stopped) return
            if (!json || !json.layout) throw new Error("no town")
            window.moqui.threeTown = {user: this.user, town: json, baskets: kept ? kept.baskets : null}
            if (isOther(json)) this.take(json, kept && kept.baskets)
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
        if (this.due !== ASKED) this.due = 0
        await this.goOn()
    }
    take(town, baskets) {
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
    /** What waits, asked for now. byPerson: they asked for it themselves, so where the session has ended they are asked to sign in. */
    async read(byPerson = false) {
        clearTimeout(this.timer)
        this.due = ASKED
        const turn = ++this.turn
        try {
            const {json} = await this.ask("baskets")
            if (this.stopped || turn !== this.turn) return
            const before = this.baskets,
                isFirst = !this.isRead
            this.baskets = (json && json.baskets) || []
            this.stale = false
            this.isRead = true
            if (window.moqui.threeTown) window.moqui.threeTown.baskets = this.baskets
            this.changed("baskets", isFirst ? [] : changedCounts(before, this.baskets))
        } catch (err) {
            if (this.stopped || turn !== this.turn) return
            console.info("What waits in the village was not read", err && err.status)
            if (err && err.status === 403) {
                this.drop()
                return
            }
            this.stale = true
            this.changed("stale")
            if (byPerson && err && err.status === 401) window.moqui.handleAjaxError(err)
        }
        // a count that changed meanwhile is due already
        if (this.due === ASKED) this.due = Date.now() + this.every
        this.goOn()
    }
    /** The shortest time any basket gives, in milliseconds: 15 seconds to 10 minutes, and a minute where none does. */
    get every() {
        const seconds = this.baskets.map(({refreshSeconds}) => Number(refreshSeconds) || 60)
        return 1000 * Math.max(15, Math.min(600, ...(seconds.length ? seconds : [60])))
    }
    /** Asks for what waits when it is due, at once or by a timer, while the town is seen. */
    goOn() {
        clearTimeout(this.timer)
        if (!this.town || this.stopped || this.asleep || document.hidden || this.due === ASKED) return
        const wait = this.due - Date.now()
        if (wait <= 0) return this.read()
        this.timer = setTimeout(() => this.read(), wait)
    }
    /** While a page lies over the town nothing is asked for; back in it, at once when the time has passed. */
    pause() {
        this.asleep = true
        clearTimeout(this.timer)
    }
    resume() {
        this.asleep = false
        this.goOn()
    }
    /** When the oldest of what is shown was counted: the server keeps an answer for a while, so it can be before it was asked. */
    get asOf() {
        return this.baskets.map(({asOf}) => asOf).filter(Boolean).sort()[0] || "" // prettier-ignore
    }
    stop() {
        this.stopped = true
        document.removeEventListener("visibilitychange", this.onSeen)
        if (this.offCounts) this.offCounts()
        clearTimeout(this.timer)
        clearTimeout(this.countsTimer)
    }
}
