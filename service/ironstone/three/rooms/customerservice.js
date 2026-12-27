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
// The mending porch: what its stations read of the cases and returns the person works with, and what each of them says. How such a file is
// made is in RoomSources.js.

const {probe, L, say, firstOf, allOf, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

const APP = {appRoot: "CustomerService"},
    OPEN = "CscOpen,CscPaused"
const casesOf = (parameters, pageSize = 1) =>
    probe("ironstone.customerservice.CaseServices.find#Cases", {...APP, ...parameters, pageSize})
/** The person's own open cases, the first of them as the slips on the rack. */
function casesMine() {
    const parameters = {view: "mine", statusCategoryEnumId: OPEN},
        {cases, casesCount} = casesOf(parameters, 5)
    return {
        value: casesCount,
        parameters,
        rows: firstOf(
            Array.from(cases || [], ({requestId, requestName}) => ({
                title: requestName || requestId,
                screen: "CustomerService/Cases/CaseDetail",
                parameters: {requestId}
            })),
            {of: casesCount, parameters}
        )
    }
}
/** The cases of a view of the list, over the queues that the person sees: for one who sees none, no zero is said. */
const viewed = view => (asked, isAnew, organization) => {
    const parameters = {view},
        value = casesOf(parameters).casesCount
    return value || Array.from(probe("ironstone.customerservice.CaseServices.get#QueueCounts", APP).queueRows || []).length
        ? {value, parameters}
        : {
              value: null,
              note: organization
                  ? say("No queue of cases of ${organization} is yours to see", {organization})
                  : L("No queue of cases is yours to see")
          }
}
function returnsWaiting() {
    const parameters = {view: "awaiting"}
    return {
        value: probe("ironstone.customerservice.ReturnServices.find#Returns", {...APP, ...parameters, pageSize: 1}).found
            .returnRowsCount,
        parameters
    }
}

const inPorch = readings =>
    inApp(readings, {everywhere: allOf("ironstone.customerservice.AccessServices.get#SharedContext", APP)})
const sources = {
    "customerservice.room.cases": {
        screen: "CustomerService/Cases/Cases",
        ...inPorch([
            {key: "casesMine", kind: "slips", find: casesMine},
            {key: "casesUnassigned", kind: "stack", find: viewed("unassigned")},
            {key: "casesOverdue", kind: "stack", find: viewed("overdue")}
        ])
    },
    "customerservice.room.returns": {
        screen: "CustomerService/Returns/Returns",
        ...inPorch([{key: "returnsWaiting", kind: "stack", find: returnsWaiting}])
    }
}

const words = {
    casesMine: [
        "My open cases",
        "No open case is assigned to you",
        "1 open case is assigned to you",
        "${count} open cases are assigned to you"
    ],
    casesUnassigned: [
        "Unassigned cases",
        "No open case of your queues waits for someone to take it",
        "1 open case of your queues waits for someone to take it",
        "${count} open cases of your queues wait for someone to take them"
    ],
    casesOverdue: [
        "Overdue cases",
        "No open case of your queues is past its due date",
        "1 open case of your queues is past its due date",
        "${count} open cases of your queues are past their due date"
    ],
    returnsWaiting: [
        "Returns to authorize",
        "No return waits to be authorized",
        "1 return waits to be authorized",
        "${count} returns wait to be authorized"
    ]
}

const sitePages = {Support: {app: "support", label: "Help and my cases", path: "/SupportHome"}}
const counters = {help: "Where customers ask for help and follow their cases and returns."}
const characters = {
    grok: {text: "The small stone with moss on his head, who knows where a mending begins: with an article, a case or a return."}
}

;({sources, words, sitePages, counters, characters})
