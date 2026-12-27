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
// The proof yard: what its stations read of the person's own work and of what a manager looks after, and what each of them says. How such a
// file is made is in RoomSources.js.

const {call, probe, L, say, number, numberOf, shared, firstOf, inApp} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)

const PROJECTS = "mantle.work.ProjectServices."
/** Projects' own counts for the person, asked once for all the stations; a manager's are dear and are asked for less often. */
const countsOf = (managers, isAnew) =>
    shared(
        "projects.counts" + (managers ? ".managers" : ""),
        managers ? 600 : 60,
        () => ({counts: probe(PROJECTS + "get#ProjectHomeCounts", {managers}).counts || {}}),
        {isAnew}
    )
const isManager = () => ec.resource.script("component://mr-boss/service/ironstone/projects/ProjectAccess.js").manager()
const inWork = (readings, more = {}) => inApp(readings, {first: () => call(PROJECTS + "setup#ClientProjectInfo"), ...more})
const counted =
    (name, parameters, managers = false) =>
    (asked, isAnew) => {
        const {asOf, counts} = countsOf(managers, isAnew)
        return counts[name] != null && {asOf, value: counts[name], parameters}
    }
/** The milestones of the projects a manager looks after that are due today or on one of the thirteen days after, with the filters of Roadmap
 *  that Projects' own Home gives for them. */
function milestonesSoon(asked, isAnew) {
    const dueDay = offset => ec.l10n.format(ec.user.getPeriodRange("day", offset, ec.user.nowTimestamp)[0], "yyyy-MM-dd")
    return counted(
        "milestonesSoon",
        {kind: "milestone", managed: "Y", due_from: dueDay("0"), due_thru: dueDay("13")},
        true
    )(asked, isAnew)
}
const mine = () => ec.user.userAccount?.partyId || "_NA_"
// The first of the person's items in the order of the list, each its own record
function myOpen() {
    const parameters = {list: "mine"},
        {rowList, rowCount} = probe("ironstone.projects.WorkItemServices.find#WorkItems", {
            ...parameters,
            withCounts: false,
            pageSize: 5
        })
    return {
        value: rowCount,
        parameters,
        rows: firstOf(
            Array.from(rowList || [], ({workEffortId, workEffortName}) => ({
                title: `${workEffortId} ${workEffortName}`,
                screen: "Projects/WorkItems/WorkItemDetail",
                parameters: {workEffortId}
            })),
            {of: rowCount, parameters}
        )
    }
}
function hoursWeek(asked, isAnew) {
    const {asOf, counts} = countsOf(false, isAnew)
    return counts.hoursWeek != null && {asOf, value: counts.hoursWeek, of: numberOf(counts.expectedWeek) || null}
}
function timer() {
    const {timer: running} = probe("mantle.work.TimesheetServices.get#Timer")
    if (!running) return {value: 0}
    return {
        value: Number(running.elapsedMinutes) || 0,
        state: "ok",
        about: {title: running.workEffortName || running.projectName}
    }
}
function weeksToApprove() {
    const parameters = {list: "toApprove"},
        {rowListCount} = probe("mantle.work.TimesheetServices.find#Timesheets", {...parameters, withCounts: false, pageSize: 1})
    return {value: rowListCount, parameters}
}

const sources = {
    "projects.room.items": {
        screen: "Projects/WorkItems/List",
        ...inWork([
            {key: "myOpen", kind: "slips", find: myOpen},
            {
                key: "overdue",
                kind: "stack",
                find: (asked, isAnew) => counted("overdue", {list: "overdue", assigneePartyId: mine()})(asked, isAnew)
            },
            {
                key: "dueWeek",
                kind: "stack",
                find: (asked, isAnew) => counted("dueWeek", {list: "week", assigneePartyId: mine()})(asked, isAnew)
            }
        ])
    },
    "projects.room.reviews": {
        screen: "Projects/Code/MergeRequests",
        ...inWork([{key: "reviewsWaiting", kind: "stack", find: counted("reviewsWaiting", {list: "waiting"})}], {
            // git hosting is a feature of the build; without it the screen has no list
            isFor: () => ec.factory.hasFeature("git")
        })
    },
    "projects.room.time": {
        screen: "Projects/Time/MyTime",
        ...inWork([
            {key: "hoursWeek", kind: "level", unit: "hours", open: "Open My time", find: hoursWeek},
            {key: "timer", kind: "flag", unit: "minutes", open: "Open My time", find: timer}
        ])
    },
    "projects.room.weeks": {
        screen: "Projects/Time/Timesheets",
        ...inWork([{key: "timesheetsToApprove", kind: "flag", find: weeksToApprove}], {isFor: isManager, seconds: 600})
    },
    "projects.room.risk": {
        screen: "Projects/Projects/List",
        ...inWork(
            [
                {
                    key: "projectsAtRisk",
                    kind: "flag",
                    open: "Open Projects at risk",
                    find: counted("projectsAtRisk", {list: "atRisk"}, true)
                }
            ],
            {isFor: isManager, seconds: 600}
        )
    },
    "projects.room.milestones": {
        screen: "Projects/Projects/Roadmap",
        ...inWork([{key: "milestonesSoon", kind: "stack", find: milestonesSoon}], {
            isFor: isManager,
            seconds: 600
        })
    }
}

const words = {
    myOpen: ["My work items", "You have no open work item", "You have 1 open work item", "You have ${count} open work items"],
    overdue: [
        "Overdue work",
        "None of your work items is overdue",
        "1 of your work items is overdue",
        "${count} of your work items are overdue"
    ],
    dueWeek: ["Due soon", "None of your work items is due in the next 7 days", "1 of your work items is due in the next 7 days", "${count} of your work items are due in the next 7 days"], // prettier-ignore
    reviewsWaiting: ["Reviews", "No review waits for you", "1 review waits for you", "${count} reviews wait for you"],
    hoursWeek: [
        "Hours this week",
        ({value, of}) =>
            of
                ? say("${value} of ${of} hours are logged this week", {value: number(value), of: number(of)})
                : value
                  ? say("${value} hours are logged this week", {value: number(value)})
                  : L("No hours are logged this week")
    ],
    timer: [
        "Timer",
        ({state, value, about}) =>
            state === "zero"
                ? L("No timer is running")
                : say("Your timer runs on ${title}: ${hours} h ${minutes} min so far", {
                      title: about.title,
                      hours: Math.floor(value / 60),
                      minutes: Math.round(value % 60)
                  })
    ],
    timesheetsToApprove: [
        "Timesheets",
        "No week waits for your approval",
        "1 week waits for your approval",
        "${count} weeks wait for your approval"
    ],
    projectsAtRisk: ["Projects at risk", "No project you look after is at risk", "1 project you look after is at risk by its health or its numbers", "${count} projects you look after are at risk by their health or their numbers"], // prettier-ignore
    milestonesSoon: ["Milestones", "No milestone of the projects you look after is due in the next 14 days", "1 milestone of the projects you look after is due in the next 14 days", "${count} milestones of the projects you look after are due in the next 14 days"] // prettier-ignore
}

/** The section a form for something new belongs to, where its page stands outside it. */
const sections = {workItem: "WorkItems", time: "Time", project: "Projects"}

const sitePages = {
    "Smithy/Issues": {app: "smithy", label: "Search issues", path: "/-/search?kind=issue"},
    "Smithy/MergeRequests": {app: "smithy", label: "Search merge requests", path: "/-/search?kind=mergeRequest"},
    Smithy: {app: "smithy", label: "Open Smithy", path: ""}
}
const counters = {
    issues: "Slips for what is broken or missing.",
    proof: "Two leaves side by side: what is, and what is proposed.",
    checks: "A tag for each check, on what is proposed. Open a merge request, then its Checks.",
    smithy: "The repositories anyone may read."
}
const characters = {
    touchmark: {text: "The proof stamp on the anvil. A mark says that a check has passed; no mark says only that none has yet."}
}

;({sources, words, sections, sitePages, counters, characters})
