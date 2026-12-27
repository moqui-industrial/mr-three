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

const {probe, kept, L, say, number, firstOf, inApp} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)

/** The person's events of today, those they are asked to and have not declined, as the Calendar shows the day: with those that are over and
 *  each of a series, which the card on Home leaves out. */
function eventsToday() {
    const {partyId} = ec.user.userAccount || {}
    if (!partyId) return {value: null, note: L("Your account has no calendar")}
    // the last day asked for is one of those answered
    const today = ec.l10n.format(Number(ec.user.nowTimestamp), "yyyy-MM-dd"),
        asked = {partyId, start: today, end: today, excludeCancelled: true},
        events = Array.from(probe("mantle.work.EventServices.get#FullCalendarData", asked).eventList || [])
    return {
        value: events.length,
        // a busy interval that they may not open has no page
        rows: firstOf(
            events.map(({title, workEffortId, freeBusyOnly}) => ({
                title: String(title || workEffortId).replace(` [${workEffortId}]`, ""),
                ...(freeBusyOnly ? {} : {screen: "Commons/Calendar/EventDetail", parameters: {workEffortId}})
            }))
        )
    }
}
/** The counts of the Tasks list, which one find has for all of its chips. Besides the tasks the person is on, which are those of their day, it
 *  has those they made or follow. */
const taskCounts = () =>
    kept.once("commons.tasks", () => {
        const {today, overdue, all} = probe("ironstone.commons.TaskServices.find#TaskRows", {pageSize: 1}).counts
        return {today, overdue, all}
    })
/** The person's notices as the page of them counts them: it has the approvals first and then the others. */
const noticesOf = () =>
    kept.once("commons.notices", () => {
        const {unreadCounts, approvalCount} = probe("org.moqui.ui.NotificationServices.get#UserNotifications", {pageSize: 1})
        return {unread: unreadCounts.NinNotifications, approvals: approvalCount}
    })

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
            {
                key: "tasksOverdue",
                kind: "stack",
                find: () => ({
                    value: taskCounts().overdue,
                    parameters: {list: "overdue"},
                    note: L("The list has the tasks you gave to others or follow, too")
                })
            }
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
                find: () => ({value: noticesOf().unread, parameters: {viewed: "N"}})
            },
            {key: "approvals", kind: "flag", open: NOTICES, find: () => ({value: noticesOf().approvals})}
        ])
    }
}

const words = {
    eventsToday: ["Events today", "You have no event today", "You have 1 event today", "You have ${count} events today"],
    tasksToday: [
        "Tasks for today",
        ({value, of}) =>
            !of
                ? L("There is no open task in your task list")
                : say("Due today: ${amount} of the ${of} open tasks in your task list", {amount: number(value), of: number(of)})
    ],
    tasksOverdue: [
        "Overdue tasks",
        "No task in your task list is overdue",
        "1 task in your task list is overdue",
        "${count} tasks in your task list are overdue"
    ],
    requestsAssigned: [
        "Requests assigned to you",
        "No open request is assigned to you",
        "1 open request is assigned to you",
        "${count} open requests are assigned to you"
    ],
    notifications: ["Notifications", "No notification that you have not read", "You have notifications that you have not read"],
    approvals: [
        "Approvals",
        "Nothing waits for your approval in Notifications",
        "1 approval waits for you",
        "${count} approvals wait for you"
    ]
}

;({sources, words})
