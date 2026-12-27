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
// What stands in the street for the person (get#StreetState), asked for by the map (Map.qvue) and by the town in 3D (village.mjs), each by the
// `street` transition of its own page. It is asked for after the town and what waits at its houses, as nothing else needs it; the last
// answer stays in the page (moqui.threeStreet), so coming back from an app shows it at once.
// hemp: mr-three:outline/TownStreet
import {ASKED, Reader, pauseOf} from "./reader.mjs"

export class StreetData extends Reader {
    /** shell: the page's root component. base: where the address is. changed(what) is called with "street". */
    constructor({shell, base, changed = () => {}}) {
        super(shell)
        const kept = window.moqui.threeStreet
        Object.assign(this, {base, changed, street: kept && kept.user === this.user ? kept.street : null})
        // nothing is asked for before load
        this.isThere = false
    }
    ask() {
        return window.moqui.request(`${this.base}/street`)
    }
    /** Asks for it, at once, and from then on when it is due. */
    load() {
        this.isThere = true
        this.asleep = false
        if (this.due !== ASKED) this.due = 0
        return this.goOn()
    }
    take(json) {
        this.show(json && json.handoffs ? json : null)
    }
    show(street) {
        window.moqui.threeStreet = street && {user: this.user, street}
        this.street = street
        this.changed("street")
    }
    /** An answer that did not come leaves the last one, as old; a refusal takes it away. */
    missed(err) {
        console.info("What stands in the street was not read", err && err.status)
        this.stale = true
        if (err && err.status === 403) this.show(null)
        else this.changed("street")
    }
    get every() {
        return pauseOf(this.street && this.street.refreshSeconds)
    }
}
