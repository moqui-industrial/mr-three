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
// The events of the person's today, as the calendar expands them, for the town: the clock house's day desk and the bunting in the street. Not those
// of a household's calendar: the village is of the business, and leaves them out as the business's Today does, by the same rule.

const {checkedProbe: probe, find} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")

/** today: the day, yyyy-MM-dd. more: more parameters of get#FullCalendarData. */
function eventsOf(partyId, today, more = {}) {
    // the last day asked for is one of those answered
    const asked = {partyId, start: today, end: today, excludeCancelled: true, ...more},
        events = Array.from(probe("mantle.work.EventServices.get#FullCalendarData", asked).eventList || []),
        ids = events.map(({workEffortId}) => workEffortId).filter(Boolean)
    if (!ids.length) return events
    const {eventsElsewhere} = ec.resource.script("component://mr-mantle/service/mantle/work/WorkScope.js"),
        rows = find("mantle.work.effort.WorkEffort")
            .condition("workEffortId", "in", ids)
            .selectField("workEffortId,organizationPartyId")
            .list(),
        apart = eventsElsewhere(rows, partyId)
    return events.filter(({workEffortId}) => !apart.includes(workEffortId))
}

;({eventsOf})
