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
// The mods in the browser: what each brings is taken in, given its `api` and taken out again, and what fails in one stays in it. village.mjs makes one
// ModHost with the town and tells it what happens; the page over the town (screen/village/Town.qvue) shows what is in `hud` and hears "mods" when that is
// another. By now no mod is loaded (plan/impl-cast-mods-visitors.md, P12), so nothing here changes what is drawn, said or shown.

/** The interface a mod is written for (`api` of its mod.json). It may change until 0.1.0. */
export const API = 1
/** Where a mod may show a part of its own over the town: under the small map, above the person's day, above their satchel, and in Talk. */
export const SLOTS = ["map", "tracker", "satchel", "talk"]

const emptyHud = () => ({slots: Object.fromEntries(SLOTS.map(name => [name, []])), labels: [], markers: [], panel: null})

export class ModHost {
    /**
     * host is the world they are in, so that another one can have mods too: {world, theme, village}: its id, who builds each thing of it
     * (pure/theme.mjs), and what goes about in it. mods are those of the person, as the server has them (`mods` of the town).
     */
    constructor(host, mods = []) {
        if (!host.world) throw new Error("A mod is of a world")
        Object.assign(this, {host, mods, hud: emptyHud(), closed: false})
    }
    /** Asks for their modules, beside the town's. Resolves when the town may be built: with all of them, or after a while without those that are late. */
    async load() {}

    // ---- what happens ----

    /** What the village tells the page too: "space", "place", "look", "readings", "baskets", "street", "people", ... (Village.tell). */
    told(what) {}
    /** A frame was drawn. */
    framed(now) {}
    /** The page is at another path; isTown: at the town itself. */
    routed(path, isTown) {}
    /** Somebody there said a word (`say` of presence.mjs), which may be one of a mod: {what, from, to, at, text}. It is not to be trusted. */
    heard(frame) {}
    /** The server says other mods than when the town was opened. */
    changed(mods) {}

    // ---- what fails ----

    /** Something of a mod threw: id is the mod's. */
    failed(id, err) {
        console.error(`Village: the mod ${id} failed`, err)
    }
    /** The town could not be drawn: takes out all that mods put into it, and answers whether there was any, so that it is worth another try. */
    clearScene(err) {
        return false
    }

    // ---- what the page shows ----

    /** The names that mods put up where the person is, for the page: {id, mod, title, at: [x, z]}. */
    labels() {
        return this.hud.labels
    }
    /** One of these was chosen. */
    choose(id) {}
    /** The panel was closed. */
    closePanel() {}

    close() {
        if (this.closed) return
        this.closed = true
        this.hud = emptyHud()
    }
}
