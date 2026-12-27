// What the specs know of the proof yard (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
/** The time of the person's own week as the terminal has it, which My time fills in. */
const TIME = {path: "Projects/Time/MyTimeTui", parameters: {}}
/** How many minutes ago the time of day was that a page says. */
function minutesSince(since) {
    const minutes = ([, hour, minute]) => Number(hour) * 60 + Number(minute),
        now = minutes(/(\d+):(\d+)/.exec(ec.l10n.format(ec.user.nowTimestamp, "HH:mm")))
    return (now - minutes(since) + 1440) % 1440
}
;({
    // a manager's readings are the last one's
    readers: [
        ["joe.developer", {}],
        ["john.doe", {}]
    ],
    // the terminal does not draw this list
    byRows: ["Projects/WorkItems/List"],
    // a milestone in ten days, of a project that a manager looks after; and the one hour that the demo has on another timesheet than the
    // week's is on none, as My time leaves out what another has
    get data() {
        return [
            [
                "mantle.work.effort.WorkEffort",
                {
                    ...{workEffortId: "THREE_SPEC_MILESTONE", workEffortTypeEnumId: "WetMilestone", workEffortName: "Spec"},
                    ...{rootWorkEffortId: "ACME", parentWorkEffortId: "ACME", statusId: "WeApproved"},
                    estimatedCompletionDate: Number(ec.user.nowTimestamp) + 10 * 86400000
                }
            ],
            ["mantle.work.time.TimeEntry", {timeEntryId: "BOSS_ACCT_APPROVED_TIME", timesheetId: null}]
        ]
    },
    counts: {
        // the page adds the hours of a timer while it runs, which are not logged yet: they are taken out, to the minute that it says
        hoursWeek(at, {value}) {
            const {said} = at(TIME),
                since = said(/^Timer running since (\d+):(\d+)/),
                logged =
                    Number(said(/ · ([\d.,]+) \/ [\d.,]+ h · /)[1].replace(/,/g, "")) - (since ? minutesSince(since) / 60 : 0)
            return Math.abs(logged - value) < 0.04 ? value : logged
        },
        // it says since when, to the minute
        timer(at, {value}) {
            const since = at(TIME).said(/^Timer running since (\d+):(\d+)/)
            if (!since) return 0
            const runs = minutesSince(since)
            return Math.abs(runs - (value % 1440)) <= 1 ? value : runs
        },
        // the list is of every project the person sees, which for an administrator are those they look after
        projectsAtRisk: (at, reading) => at(reading).rows("ProjectList").length
    },
    whole: "john.doe",
    samples: {
        myOpen: {
            value: 7,
            rows: ["Fix the hinge", "Write the notes", "Call the mill", "Sort the tags", "Plan the week"].map(title => ({title}))
        },
        overdue: {value: 2},
        dueWeek: {value: 5},
        milestonesSoon: {value: 2},
        projectsAtRisk: {value: 1},
        reviewsWaiting: {value: 6},
        hoursWeek: {value: 26, of: 40, unit: "hours"},
        timer: {value: 1},
        timesheetsToApprove: {value: 3}
    }
})
