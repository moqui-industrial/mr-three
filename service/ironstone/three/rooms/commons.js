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
// The clock house: what its stations read of the person's own day, and what each of them says. How such a file is made is in RoomSources.js.

const {probe, L, say, number, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

const DAY = 86400000
const dayAt = millis => ec.l10n.format(Number(millis), "yyyy-MM-dd")
/** The person's events of today, those they are asked to and have not declined, as Today counts them. */
function eventsToday() {
    const {partyId} = ec.user.userAccount || {}
    if (!partyId) return {value: null, note: L("Your account has no calendar")}
    const now = Number(ec.user.nowTimestamp),
        asked = {partyId, start: dayAt(now), end: dayAt(now + DAY)},
        events = Array.from(probe("mantle.work.EventServices.get#FullCalendarData", asked).eventList || [])
    return {
        value: events.length,
        // a busy interval that they may not open has no page
        rows: events.slice(0, 5).map(({title, workEffortId, freeBusyOnly}) => ({
            title: String(title || workEffortId).replace(` [${workEffortId}]`, ""),
            ...(freeBusyOnly ? {} : {screen: "Commons/Calendar/EventDetail", parameters: {workEffortId}})
        }))
    }
}
/** The counts of the Tasks list, which one find has for all of its chips. */
const taskCounts = () => probe("ironstone.commons.TaskServices.find#TaskRows", {pageSize: 1}).counts
/** The person's notices as the page of them counts them: it has the approvals first and then the others. */
const noticesOf = () => probe("org.moqui.ui.NotificationServices.get#UserNotifications", {pageSize: 1})

const NOTICES = "Open Notifications"
const sources = {
    "commons.room.day": {
        screen: "Commons/Calendar",
        ...inApp([{key: "eventsToday", kind: "slips", open: "Open Calendar", find: eventsToday}])
    },
    "commons.room.tasks": {
        screen: "Commons/Tasks/List",
        ...inApp([
            {
                key: "tasksToday",
                kind: "pegs",
                find() {
                    const {today, all} = taskCounts()
                    return {value: today, of: all, parameters: {list: "today"}}
                }
            },
            {key: "tasksOverdue", kind: "stack", find: () => ({value: taskCounts().overdue, parameters: {list: "overdue"}})}
        ])
    },
    "commons.room.requests": {
        screen: "Commons/Requests/List",
        ...inApp([
            {
                key: "requestsAssigned",
                kind: "stack",
                find: () => ({
                    value: probe("ironstone.commons.RequestServices.find#RequestRows", {pageSize: 1}).counts.assigned,
                    parameters: {list: "assigned"}
                })
            }
        ])
    },
    "commons.room.notices": {
        screen: "Commons/Notifications",
        ...inApp([
            {
                key: "notifications",
                kind: "bell",
                open: NOTICES,
                find: () => ({value: noticesOf().unreadCounts.NinNotifications, parameters: {viewed: "N"}})
            },
            {key: "approvals", kind: "flag", open: NOTICES, find: () => ({value: noticesOf().approvalCount})}
        ])
    }
}

const words = {
    eventsToday: ["Events today", "No event today", "1 event today", "${count} events today"],
    tasksToday: [
        "Tasks for today",
        ({value, of}) =>
            !of
                ? L("You have no open task")
                : say("Due today: ${amount} of your ${of} open tasks", {amount: number(value), of: number(of)})
    ],
    tasksOverdue: [
        "Overdue tasks",
        "None of your tasks is overdue",
        "1 of your tasks is overdue",
        "${count} of your tasks are overdue"
    ],
    requestsAssigned: [
        "Requests assigned to you",
        "No open request is assigned to you",
        "1 open request is assigned to you",
        "${count} open requests are assigned to you"
    ],
    notifications: ["Notifications", "You have read every notification", "You have notifications that you have not read"],
    approvals: [
        "Approvals",
        "Nothing waits for your approval in Notifications",
        "1 approval waits for you",
        "${count} approvals wait for you"
    ]
}

;({sources, words})
