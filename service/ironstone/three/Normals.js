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
// What is usual of a reading, where an administrator has said so (ironstone.three.WorldSourceNormal): a pile then stands for little, as usual or
// much of that place, and not for the same number everywhere (stepOf of js/pure/decorations.mjs, stepsOf of js/pure/carts.mjs).

// hemp: mr-three:outline/TownStreet
const {find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")

const APP = /^\w+/
/** Those set for the readings of an app, the narrowest first: for the facility or the organization it was counted in, then for all. */
function normalsOf(appName, {facilityId, organizationPartyId}) {
    const wide = ({facilityId, organizationPartyId}) => (facilityId || organizationPartyId ? 0 : 1)
    return Array.from(find("ironstone.three.WorldSourceNormal").condition({appName}).useCache(true).list())
        .filter(
            row =>
                (!row.facilityId || row.facilityId === facilityId) &&
                (!row.organizationPartyId || row.organizationPartyId === organizationPartyId)
        )
        .sort((one, other) => wide(one) - wide(other))
}

/** What a row says is usual, {low, high}, or null for one whose amounts no script can hold: the reading then has none, and what else stands in the
 *  street is there. */
function amountsOf(row) {
    try {
        return {low: Number(row.lowValue), high: Number(row.highValue)}
    } catch (error) {
        ec.logger.error(
            `What is usual of ${row.appName}/${row.readingKey} (${row.worldSourceNormalId}) was not read: ${error.message}`
        )
        return null
    }
}

/** The readings of a source with `normal`, {low, high}, on each that has one. scope: the facility or the organization they were all counted
 *  in, where the reading's own parameters do not say. */
function withNormals(sourceId, readings, scope = {}) {
    const appName = APP.exec(sourceId)[0]
    return Array.from(readings || [], reading => {
        const row = normalsOf(appName, {...scope, ...reading.parameters}).find(({readingKey}) => readingKey === reading.key),
            normal = row && amountsOf(row)
        return normal ? {...reading, normal} : reading
    })
}

;({withNormals, amountsOf})
