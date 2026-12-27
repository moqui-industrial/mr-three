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
// What a person chose about being seen, as the server keeps it and as this page has it. Two choices made one after the other can come to
// the server the other way round, and what it tells of the first can be heard after the second. So what was asked for before the last choice
// was settled counts for nothing, and a choice of this page that the server has not kept is sent again.

/**
 * ask(value) has the server keep a choice, and ask() asks it for the one it has: both resolve to that. hold(value) is called with what holds in
 * this page now. "none" holds from the moment it is chosen, and only a later choice of the person's leads away from it.
 */
export class Choice {
    constructor({ask, hold, now}) {
        // `wish` is what was chosen here and is not known to be kept; `since`, when the last choice was settled or read
        Object.assign(this, {askServer: ask, hold, now, wish: "", since: 0, turn: 0, under: 0, isMixed: false})
    }
    /** They choose here. Rejects where it was not kept. */
    async set(value) {
        const turn = ++this.turn
        if (this.under) this.isMixed = true
        this.under++
        this.wish = value
        if (value === "none") this.hold(value)
        try {
            await this.askServer(value)
            if (turn !== this.turn) return
            if (!this.isMixed) this.wish = ""
            this.hold(value)
        } catch (err) {
            // to be seen nowhere is asked for again at the next occasion; more than that only by the person
            if (turn === this.turn && value !== "none") this.wish = ""
            throw err
        } finally {
            this.since = this.now()
            this.under--
            if (!this.under && this.isMixed) {
                this.isMixed = false
                this.read()
            }
        }
    }
    /** What the server has, asked for at the time `at`. */
    take(value, at) {
        if (this.under || at < this.since) return
        this.since = at
        if (this.wish && this.wish !== value) this.set(this.wish).catch(() => {})
        else {
            this.wish = ""
            this.hold(value)
        }
    }
    /** It may be another by now: chosen on another page, or while this one was not connected. */
    async read() {
        if (this.under) {
            this.isMixed = true
            return
        }
        const at = this.now()
        try {
            this.take(await this.askServer(), at)
        } catch (err) {
            // it stays as it is here; what the server has holds there
        }
    }
    /** The server tells all pages of the person what was chosen on one, which may be long past when it is heard. */
    told(value) {
        if (value === "none" && !this.under) this.hold(value)
        return this.read()
    }
}
