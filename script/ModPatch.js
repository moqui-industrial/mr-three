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
// What a mod puts into a room that is not its own: mod/<modId>/patch/<house>.json, for one of the slots that the room's layout offers,
//   slots of a layout: [{id, zone, area: [x, z, wide, deep], takes: ["station", "character"], most}]     most: how many stations stand there in all
//   a patch:           {slot, app, stations, decorations, characters}, each as in a layout but without its zone, and in metres from the corner of the slot
// A patch stays inside its slot, so it stands in nobody's way, and takes nothing of the room's. Its stations hold pages of the mod's own app, whose readings
// they have (rooms/<app>.js of the mod), and are there for nobody from whom that app is hidden.
// It is by itself, without a host call, so that the specs of the browser lay a patch as the server does.

// hemp: mr-three:outline/HouseRoom
const FIELDS = ["slot", "app", "stations", "decorations", "characters"],
    STATION = ["id", "title", "kind", "shape", "build", "at", "size", "face", "screens"],
    CHARACTER = ["id", "title", "station", "build", "at", "turn"],
    DECORATION = ["id", "station", "kind", "look", "reading", "at", "size", "turn"]
const ID = /^[A-Za-z][\w-]{0,39}$/
const isNumbers = (value, count) => Array.isArray(value) && value.length === count && value.every(Number.isFinite)
const isText = value => typeof value === "string" && value.trim() !== ""
const isMaps = value => Array.isArray(value) && value.every(one => one && typeof one === "object" && !Array.isArray(one))

/** The box of a station on the floor: its place is its middle, and who faces east or west has its width along the room. */
function boxOf({at: [x, z], size: [wide, deep], face}) {
    const [across, along] = face === "east" || face === "west" ? [deep, wide] : [wide, deep]
    return [x - across / 2, z - along / 2, x + across / 2, z + along / 2]
}
const isWithin = ([left, top, right, bottom], [, , wide, deep]) => left >= 0 && top >= 0 && right <= wide && bottom <= deep
const meets = (one, other) => one[0] < other[2] && one[2] > other[0] && one[1] < other[3] && one[3] > other[1]

/** What is wrong with a patch of a room, or null: app is the mod's, and before are the patches that are laid already, [{patch}]. */
function patchFault(patch, room, {app = null, before = []} = {}) {
    const {stations = [], decorations = [], characters = []} = patch,
        slot = (room.slots || []).find(({id}) => id === patch.slot),
        other = Object.keys(patch).find(name => !FIELDS.includes(name))
    if (other) return `${other}: there is no such field`
    if (!slot) return `slot: the room has none that is called ${patch.slot}`
    if ((patch.app || null) !== app) return `app: it is that of the mod, ${app}`
    const there = before.map(one => one.patch),
        beside = there.filter(one => one.slot === slot.id).flatMap(one => one.stations || [])
    for (const [list, items, fields, takes] of [
        ["stations", stations, STATION, "station"],
        ["characters", characters, CHARACTER, "character"],
        ["decorations", decorations, DECORATION, null]
    ]) {
        if (!isMaps(items)) return `${list}: it is a list`
        if (takes && items.length && !(slot.takes || []).includes(takes)) return `${list}: the slot ${slot.id} takes no ${takes}`
        const taken = new Set([room, ...there].flatMap(one => (one[list] || []).map(({id}) => id)))
        for (const item of items) {
            const strange = Object.keys(item).find(name => !fields.includes(name))
            if (!ID.test(item.id || "")) return `${list}: ${item.id} is no id`
            if (taken.has(item.id)) return `${list}: ${item.id} is there already`
            if (strange) return `${list}.${item.id}.${strange}: there is no such field`
            if (list !== "decorations" && !isText(item.title)) return `${list}.${item.id}: it has no title`
            taken.add(item.id)
        }
    }
    if (beside.length + stations.length > (slot.most ?? 1)) return `stations: the slot ${slot.id} has room for ${slot.most ?? 1}`
    const boxes = beside.map(boxOf)
    for (const station of stations) {
        const {id, at, size, face, screens = []} = station
        if (!isNumbers(at, 2) || !isNumbers(size, 2) || !["north", "south", "east", "west"].includes(face))
            return `stations.${id}: it has no place, size and side`
        if (!Array.isArray(screens) || !screens.every(isText)) return `stations.${id}.screens: it is a list of pages of the app`
        if (screens.length && !app) return `stations.${id}.screens: only a mod with an app has pages`
        const box = boxOf(station)
        if (!isWithin(box, slot.area)) return `stations.${id}: it stands outside the slot ${slot.id}`
        if (boxes.some(one => meets(one, box))) return `stations.${id}: it stands in another`
        boxes.push(box)
    }
    const isOwn = name => stations.some(({id}) => id === name)
    for (const {id, station, reading} of decorations) {
        if (!isOwn(station)) return `decorations.${id}: it lies on no station of the patch`
        if (reading && !(app && /^\w+$/.test(reading)))
            return `decorations.${id}.reading: it is a key of rooms/<app>.js of the mod`
    }
    for (const {id, at, station} of characters) {
        if (!isNumbers(at, 3) || !isWithin([at[0], at[2], at[0], at[2]], slot.area))
            return `characters.${id}: it stands outside the slot ${slot.id}`
        if (station && !isOwn(station)) return `characters.${id}: it stands at no station of the patch`
    }
    return null
}

/** What a reading of another app than the room's is called in the room, where two apps may have one of the same key. */
const keyIn = (app, key) => `${app.toLowerCase()}.${key}`
/** The room with those patches in it, [{app, patch}], each of its things with the app it is of. */
function laid(room, patches) {
    const added = {stations: [], decorations: [], characters: []}
    for (const {app, patch} of patches) {
        const {zone, area} = room.slots.find(({id}) => id === patch.slot),
            [left, top] = area,
            of = app ? {app} : {}
        added.stations.push(
            ...(patch.stations || []).map(({at: [x, z], ...rest}) => ({...rest, ...of, zone, at: [left + x, top + z]}))
        )
        added.characters.push(
            ...(patch.characters || []).map(({at: [x, y, z], ...rest}) => ({...rest, ...of, zone, at: [left + x, y, top + z]}))
        )
        added.decorations.push(
            ...(patch.decorations || []).map(one => (one.reading ? {...one, reading: keyIn(app, one.reading)} : one))
        )
    }
    return {
        ...room,
        ...Object.fromEntries(Object.entries(added).map(([list, items]) => [list, [...(room[list] || []), ...items]])),
        // whose readings are there beside those of the room's own app
        guests: [...new Set(patches.map(({app}) => app).filter(Boolean))]
    }
}

;({patchFault, laid, keyIn})
