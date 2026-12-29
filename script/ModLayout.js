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
// Where the houses of the mods stand in a town: each on the lot that was kept for it when its mod was turned on (WorldModSetting). It is by itself, without a
// host call, so that the specs of the browser check a town with mods as the server makes it (js/pure/layout.mjs, checkLayout).

// hemp: mr-three:outline/TownDirectory
/** The town with those houses on their lots: standing is [{lotId, house, app}], house as the mod.json has it. A house is of its lot in all that is ground,
 *  its place, size, front and district, and has the number after the town's own that its lot has among the lots: so a house has the same one whatever else
 *  stands. One whose lot is not there or has a house already does not stand. Without any it is the town itself. */
function settle(town, standing) {
    const lots = town.lots || [],
        last = Math.max(0, ...town.houses.map(({number}) => number)),
        built = new Map()
    for (const {lotId, house, app} of standing) {
        const at = lots.findIndex(({id}) => id === lotId)
        if (at < 0 || built.has(at)) continue
        const {id, ...ground} = lots[at],
            {title, meeting, emblem, build} = house
        built.set(at, {number: last + 1 + at, id: house.id, title, meeting, app: app || null, emblem, ...ground, ...(build ? {build} : {})}) // prettier-ignore
    }
    if (!built.size) return town
    return {
        ...town,
        houses: [...town.houses, ...lots.flatMap((_, at) => (built.has(at) ? [built.get(at)] : []))],
        lots: lots.filter((_, at) => !built.has(at))
    }
}

/** A lot for a house that has none yet, by its id: in the district it asks for where one is free there, else the first that is free. Null where none is.
 *  kept are the ids of those that are somebody's. */
function lotFor(town, house, kept) {
    const free = (town.lots || []).filter(({id}) => !kept.includes(id))
    return (free.find(({district}) => district === house.district) || free[0])?.id || null
}

;({settle, lotFor})
