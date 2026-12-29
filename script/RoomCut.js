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
// What a person is sent of a room's layout (mod/millrace/world/<house>.json). Room.js asks it for each; it is by itself, without a
// host call, so that the specs of the browser cut a layout as the server does.

// hemp: mr-three:outline/HouseRoom
/** What is left of a closed zone, of what stands in it and of a door into it. */
const CLOSED = {zone: ["id", "access", "area"], shape: ["shape", "at", "size"], portal: ["id", "from", "to", "at"]}
const only = (thing, names) => Object.fromEntries(names.filter(name => name in thing).map(name => [name, thing[name]]))

/** The layout cut to what the person may see: `closed`, zones they may not enter; `plain`, stations that are only furniture to them;
 *  `isRead`, whether they have a reading; `counters`, those that lead somewhere; `titled`, a thing with its title as they read it. What the
 *  browser does not need to draw or walk the room is left out. */
function cut(json, {closed = [], plain = [], isRead = () => true, counters = json.counters || [], titled = thing => thing}) {
    const zoneOf = id => json.zones.find(zone => zone.id === id),
        isIn = ([x, z, wide, deep], [left, top, across, along]) =>
            x >= left && z >= top && x + wide <= left + across && z + deep <= top + along
    // a bay of a closed zone is not there at all, and its door neither
    const gone = new Set(
            json.zones
                .filter(
                    ({access, area}) =>
                        access === "bay" && closed.some(id => zoneOf(id).access !== "bay" && isIn(area, zoneOf(id).area))
                )
                .map(({id}) => id)
        ),
        isShut = id => closed.includes(id) || gone.has(id),
        isPlain = thing => isShut(thing.zone) || plain.includes(thing.id),
        kept = (json.stations || []).filter(station => !isPlain(station)),
        isAt = ({station}) => kept.some(({id}) => id === station)
    const {space, title, trade, size, anchors, partitions, motion} = json
    return {
        ...titled({space, title, trade, size, anchors, partitions}),
        zones: json.zones.filter(({id}) => !gone.has(id)).map(zone => (isShut(zone.id) ? only(zone, CLOSED.zone) : titled(zone))),
        portals: (json.portals || [])
            .filter(({from, to}) => !gone.has(to) && !isShut(from))
            .map(portal => (isShut(portal.to) ? only(portal, CLOSED.portal) : titled(portal))),
        stations: kept.map(({screens, create, acts, app, ...station}) => titled(station)),
        shapes: [...(json.stations || []), ...(json.furniture || [])].filter(isPlain).map(thing => only(thing, CLOSED.shape)),
        furniture: (json.furniture || []).filter(({zone}) => !isShut(zone)),
        dressing: (json.dressing || []).filter(({zone}) => !isShut(zone)),
        lights: (json.lights || []).filter(({zone}) => !isShut(zone)),
        clear: (json.clear || []).filter(({zone}) => !isShut(zone)),
        decorations: (json.decorations || []).filter(one => isAt(one) && isRead(one.reading)),
        characters: (json.characters || [])
            .filter(one => !isShut(one.zone) && (!one.station || isAt(one)))
            .map(({app, ...one}) => titled(one)),
        ...(motion && isAt(motion) ? {motion} : {}),
        counters: counters.map(({id, station}) => ({id, station}))
    }
}

;({cut})
