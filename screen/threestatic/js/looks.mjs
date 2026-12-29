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
// The theme pack that the person wears, as the server names it ({id, data, modules}, `theme` of the town): asked for, looked at and put into the registry
// (pure/theme.mjs) over all else, and taken out again whole. A pack that cannot be loaded leaves the look that is built in. What a module draws with
// the rooms is asked for with the first of them. Who wears none loads nothing of this but these lines.
import {fileAddress} from "./own-address.mjs"

/** So long a pack is waited for as the town opens, in milliseconds: one that is later comes when it is there. */
export const PATIENCE = 4000

export class Looks {
    /** theme: the registry; ask(address): the module there; warn(text): what of a pack is left out, for who writes it. */
    constructor({theme, ask = address => import(address), warn = text => console.warn(`Village: ${text}`)}) {
        Object.assign(this, {theme, ask, warn, worn: null, key: "null", order: 0, isOut: false})
    }
    /** Whether this is what the person wears, or what they are on their way into. */
    isWorn(pack) {
        return JSON.stringify(pack || null) === this.key
    }
    /** Puts a pack in, or none, in place of the one there is; withRooms: with what it has for the rooms. Until all of it is there the old one stays.
     *  Resolves true once it is worn, and false where another was chosen meanwhile. Rejects where it cannot be loaded, and then none is worn. */
    async wear(pack, {withRooms = false} = {}) {
        const order = ++this.order
        this.key = JSON.stringify(pack || null)
        this.isOut = false
        let next = null
        try {
            next = pack ? await this.load(pack, withRooms) : null
        } catch (err) {
            if (order !== this.order) return false
            this.takeOff()
            this.isOut = true
            throw err
        }
        if (order !== this.order) return false
        this.takeOff()
        this.worn = next
        if (next) next.offs = next.layers.map(slots => this.theme.add("pack", slots, next.id))
        return true
    }
    takeOff() {
        this.worn?.offs.forEach(off => off())
        this.worn = null
    }
    async load({id, data, modules = {}}, withRooms) {
        const {readPack} = await import("./pure/pack.mjs"),
            {slots, faults} = readPack({...data, modules})
        for (const fault of faults) this.warn(`the look ${id}: ${fault.id}: ${fault.text}`)
        const pack = {id, layers: [slots], offs: [], roomsAt: modules.rooms || "", rooms: null, settings: data?.settings}
        if (modules.town) pack.layers.push(await this.built(modules.town, "town", pack.settings))
        if (withRooms && modules.rooms) {
            // without what it has for the rooms the town is worn all the same: `rooms` asks for it again, and says so where it cannot
            const slots = await this.built(modules.rooms, "rooms", pack.settings).catch(() => null)
            if (slots) {
                pack.layers.push(slots)
                pack.rooms = Promise.resolve()
            }
        }
        return pack
    }
    /** What a module of a pack answers for the town or the rooms. settings: what is set of the pack. */
    async built(address, of, settings = {}) {
        const at = fileAddress(address),
            [{slotsOf, TOWN_SLOTS, ROOM_SLOTS}, base, made] = await Promise.all([
                import("./pure/pack.mjs"),
                of === "town" ? import("./pure/theme-millrace.mjs") : import("./pure/theme-millrace-rooms.mjs"),
                this.ask(at)
            ])
        const kit = async file =>
            (await import("./kits.mjs")).piecesOf(fileAddress(new URL(file, new URL(at, location.origin)).href, ".glb"))
        return slotsOf(made.default, of === "town" ? base.TOWN : base.ROOMS, {
            ...{kit, settings},
            slots: of === "town" ? TOWN_SLOTS : ROOM_SLOTS
        })
    }
    /** What the pack has for the rooms, before the first of them is built: asked for once. Rejects where it cannot be loaded; the rooms are then as they
     *  are without a pack, in its colors. */
    async rooms() {
        const {worn} = this
        if (!worn || !worn.roomsAt) return
        worn.rooms ||= this.built(worn.roomsAt, "rooms", worn.settings).then(slots => {
            if (this.worn === worn) worn.offs.push(this.theme.add("pack", slots, worn.id))
        })
        await worn.rooms
    }
    close() {
        this.order++
        this.takeOff()
    }
}
