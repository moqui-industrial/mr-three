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
// What is asked for again and again while it is seen: the town's baskets (town-data.mjs) and a room's readings (room-data.mjs). A reader asks
// when its answer is due, at once when the shell is told that a count changed, and when it is seen again; never while a page lies over
// what shows it, nor in a window that is not seen. One answer at a time counts, the last one asked for.

/** Under way: what is asked for now has no time at which it is to be asked for. */
export const ASKED = Infinity

export class Reader {
    /** shell: the page's root component. A reader has `isThere` (whether there is something to ask for), `ask()` (the request), `take(json)`
     *  and `every` (milliseconds until it is asked again); failed(err) is told of an answer that did not come. */
    constructor(shell) {
        Object.assign(this, {shell, user: shell.userId || "", stale: false, failed: false, isRead: false})
        this.turn = 0
        // when it is to be asked for: a time, 0 for at once, or ASKED
        this.due = 0
        // a page lies over it; whether the window is seen is the browser's to say
        this.asleep = false
        this.onSeen = () => this.goOn()
        document.addEventListener("visibilitychange", this.onSeen)
        // the shell's own numbers; their first answer is no change
        this.offCounts = shell.$watch(
            () => shell.shellCounts,
            (counts, before) => {
                if (!before || !Object.keys(before).length) return
                clearTimeout(this.countsTimer)
                this.countsTimer = setTimeout(() => this.hurry(), 1000)
            }
        )
        // another token of the session: they signed in again. None from when somebody else did, whose numbers are not for this page
        this.offSession = shell.$watch(
            () => shell.moquiSessionToken,
            token => (token ? this.signedIn() : this.stop())
        )
    }
    /** Due at once, unless it is asked for already. */
    hurry() {
        this.due = 0
        this.goOn()
    }
    /** What was refused while the session had ended is asked for again. */
    signedIn() {
        this.hurry()
    }
    /** Asks now. byPerson: they asked for it themselves, so where the session has ended they are asked to sign in. */
    async read(byPerson = false) {
        clearTimeout(this.timer)
        this.due = ASKED
        const turn = ++this.turn
        try {
            const {json} = await this.ask()
            if (this.stopped || turn !== this.turn) return
            this.stale = false
            this.take(json)
            this.isRead = true
        } catch (err) {
            if (this.stopped || turn !== this.turn) return
            this.missed(err)
            if (this.stopped || (err && err.status === 403)) return
            if (byPerson && err && err.status === 401) window.moqui.handleAjaxError(err)
        }
        // a count that changed meanwhile is due already
        if (this.due === ASKED) this.due = Date.now() + this.every
        this.goOn()
    }
    /** Asks when it is due, at once or by a timer, while it is seen. */
    goOn() {
        clearTimeout(this.timer)
        if (!this.isThere || this.stopped || this.asleep || document.hidden || this.due === ASKED) return
        const wait = this.due - Date.now()
        if (wait <= 0) return this.read()
        this.timer = setTimeout(() => this.read(), wait)
    }
    /** Whether what is shown is older than it should be. */
    get isOld() {
        return this.stale
    }
    /** While a page lies over it nothing is asked for; seen again, at once when the time has passed. */
    pause() {
        this.asleep = true
        clearTimeout(this.timer)
    }
    resume() {
        this.asleep = false
        this.goOn()
    }
    stop() {
        this.stopped = true
        document.removeEventListener("visibilitychange", this.onSeen)
        if (this.offCounts) this.offCounts()
        if (this.offSession) this.offSession()
        clearTimeout(this.timer)
        clearTimeout(this.countsTimer)
    }
}

/** The seconds a server asks for between two answers, in milliseconds: 15 seconds to 10 minutes, and a minute where it says none. */
export const pauseOf = seconds => 1000 * Math.max(15, Math.min(600, Number(seconds) || 60))
