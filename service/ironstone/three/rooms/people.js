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
// The guild kitchen: what its stations read of the people the person works with, and of the person's own clock, and what each of them says.
// Nothing here tells of pay or of anybody's absence, and nobody is named. How such a file is made is in RoomSources.js.

const {probe, kept, L, say, inOrganization, counting, allOf, inApp, overActive, ofActive} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)
const {uncheckedCall} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")

const CONTEXT = "ironstone.people.ContextServices.get#SharedContext",
    PEOPLE = "mantle.humanres.",
    SECONDS = 300
/** What People's lists answer over all the employers of the person, or for the one asked for. */
const everywhere = allOf(CONTEXT)
const inPeople = readings => inOrganization(readings, {context: CONTEXT, home: "People/Home", everywhere, seconds: SECONDS})
/** The rows of a list whose page takes no organization; of one that stopped reading (`cap`) no number is known. */
const capped = (service, field, parameters, cap) =>
    overActive(() => {
        const answer = probe(service, {...parameters, pageSize: 1})
        return answer[cap] ? {value: null, note: L("There are more than are counted here")} : {value: answer[field], parameters}
    })
/** Whether People's directory has anybody for the person: it refuses who sees no employer, has nobody in their line and no self-service. */
const readsDirectory = () => {
    const {
        capabilities: may,
        partyId,
        organizationPartyIds,
        reportPartyIds
    } = kept.once("people.scope", () => uncheckedCall(PEOPLE + "PeopleServices.get#Scope"))
    return !!((may?.staff && organizationPartyIds?.length) || (may?.self && partyId) || reportPartyIds?.length)
}
/** Whether the person is clocked in, by each of the employments they clock for; there is no peg for one who clocks for none. */
function clockedIn() {
    const own = Array.from(probe(PEOPLE + "AttendanceServices.get#MyClock").employments || []).filter(
            ({clockingEnabled}) => clockingEnabled
        ),
        isIn = own.filter(one => one.clockedIn)
    if (!own.length) return {value: null, note: L("You do not clock in")}
    return {
        value: isIn.length,
        about: {since: isIn[0]?.sinceText || null},
        // a peg for each; of one alone the sentence says it
        rows: own.map(({organizationName, stateText}) => ({title: `${organizationName}: ${stateText}`, isSaid: own.length === 1}))
    }
}

const sources = {
    "people.room.clock": {
        screen: "People/Time/Clock",
        ...inApp([{key: "clockedIn", kind: "pegs", needs: [["PEOPLE_SELF_SERVICE"]], open: "Open the Clock", find: clockedIn}], {
            seconds: 60
        })
    },
    "people.room.timesheets": {
        screen: "People/Time/Timesheets",
        ...inApp(
            [
                {
                    key: "weeksMissing",
                    kind: "stack",
                    needs: [["PEOPLE_TEAM_VIEW", "TIMESHEET_APPROVE"]],
                    find: capped(
                        "mantle.work.TimesheetServices.find#Timesheets",
                        "rowListCount",
                        {list: "missing", withCounts: false},
                        "capped"
                    )
                }
            ],
            {everywhere, seconds: SECONDS}
        )
    },
    "people.room.employees": {
        screen: "People/Employees/List",
        isFor: readsDirectory,
        ...inPeople([
            {key: "employed", kind: "stack", find: counting(PEOPLE + "PeopleServices.find#Employees", "employeesCount", {})},
            {
                key: "joined",
                kind: "stack",
                needs: [["PEOPLE_HR_VIEW"]],
                find: counting(PEOPLE + "PeopleServices.find#Employees", "employeesCount", {change: "joined"})
            }
        ])
    },
    "people.room.positions": {
        screen: "People/Staffing/Positions",
        ...inPeople([
            {
                key: "vacancies",
                kind: "pegs",
                needs: [["PEOPLE_HR_VIEW", "PEOPLE_RECRUIT_VIEW", "PAYROLL_VIEW", "PEOPLE_CONFIGURE"]],
                find: counting(PEOPLE + "PositionServices.find#Positions", "positionsCount", {vacancy: "vacant"})
            }
        ])
    },
    "people.room.decisions": {
        screen: "People/MyTeam",
        ...inApp(
            [
                {
                    key: "decisions",
                    kind: "flag",
                    needs: [["PEOPLE_REQUEST_APPROVE"]],
                    open: "Open My team",
                    find: capped(
                        PEOPLE + "PeopleServices.find#DueWork",
                        "dueWorkCount",
                        {kinds: "decision"},
                        "decisionsTruncated"
                    )
                }
            ],
            {everywhere, seconds: SECONDS}
        )
    }
}

const words = {
    clockedIn: [
        "Your clock",
        ({value, about: {since}}) => (value ? say("You are clocked in since ${since}", {since}) : L("You are clocked out"))
    ],
    weeksMissing: ofActive(
        "Timesheets missing",
        [
            "Last week's timesheet of everybody whose time you follow in ${organization} is in",
            "1 timesheet of last week is missing in ${organization}",
            "${count} timesheets of last week are missing in ${organization}"
        ],
        [
            "Last week's timesheet of everybody whose time you follow in your organizations is in",
            "1 timesheet of last week is missing across your organizations",
            "${count} timesheets of last week are missing across your organizations"
        ]
    ),
    employed: [
        "Employees",
        "No employee is in your directory",
        "1 employee is in your directory",
        "${count} employees are in your directory"
    ],
    joined: [
        "Joined##Town",
        "Nobody joined in the last 30 days",
        "1 person joined in the last 30 days",
        "${count} people joined in the last 30 days"
    ],
    vacancies: ["Vacant positions", "No position is vacant", "1 position is vacant", "${count} positions are vacant"],
    decisions: ofActive(
        "Decisions",
        [
            "No decision about people of ${organization} waits for you",
            "1 decision about people of ${organization} waits for you",
            "${count} decisions about people of ${organization} wait for you"
        ],
        [
            "No decision about people waits for you in any of your organizations",
            "1 decision about people waits for you across your organizations",
            "${count} decisions about people wait for you across your organizations"
        ]
    )
}

;({sources, words})
