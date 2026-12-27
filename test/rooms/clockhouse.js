// What the specs know of the clock house (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).

const DAY = "EEE, MMM d",
    NOTICES = {path: "Commons/Notifications", parameters: {viewed: "N"}}
;({
    readers: [
        ["john.doe", {}],
        ["joe.developer", {}]
    ],
    // an event of tomorrow, and two of today of which one is cancelled: the Calendar has one of the three under today
    get data() {
        const partyId = "ORG_ZIZI_JD",
            noon = Number(ec.l10n.parseTimestamp(ec.l10n.format(Number(ec.user.nowTimestamp), "yyyy-MM-dd") + " 12:00", "yyyy-MM-dd HH:mm")), // prettier-ignore
            hour = 3600000
        return [
            ["TODAY", noon, "WeApproved"],
            ["CANCELLED", noon + hour, "WeCancelled"],
            ["TOMORROW", noon + 24 * hour, "WeApproved"]
        ].flatMap(([name, start, statusId]) => {
            const workEffortId = "THREE_SPEC_" + name
            return [
                [
                    "mantle.work.effort.WorkEffort",
                    {
                        ...{workEffortId, statusId, workEffortTypeEnumId: "WetEvent", workEffortName: name},
                        ...{ownerPartyId: partyId, estimatedStartDate: start, estimatedCompletionDate: start + hour}
                    }
                ],
                [
                    "mantle.work.effort.WorkEffortParty",
                    {workEffortId, partyId, roleTypeId: "Attendee", fromDate: noon - 24 * hour, statusId: "WeptAssigned"}
                ]
            ]
        })
    },
    counts: {
        // the agenda names a day on its first event alone, and has the tasks due and the calendars of other apps too
        eventsToday(at) {
            const today = ec.l10n.format(new Date(Number(ec.user.nowTimestamp)), DAY)
            let day = ""
            return at({path: "Commons/CalendarTui"})
                .rows("CalendarTuiAgenda")
                .filter(([named, , , , note]) => (day = named || day) === today && !/^Task|read only$/.test(note)).length
        },
        // a bell says that there are some
        notifications: at => (at(NOTICES).rows("NotificationList").length ? 1 : 0),
        approvals: at => at(NOTICES).rows("ApprovalList").length
    },
    whole: "john.doe",
    samples: {
        eventsToday: {value: 3, rows: ["Stand-up at the gate", "Miller's visit", "Choir"].map(title => ({title}))},
        tasksToday: {value: 3, of: 8},
        tasksOverdue: {value: 2},
        requestsAssigned: {value: 4},
        notifications: {value: 1},
        approvals: {value: 2}
    }
})
