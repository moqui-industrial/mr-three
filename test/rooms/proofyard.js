// What the specs know of the proof yard (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    // a manager's readings are the last one's
    readers: [
        ["joe.developer", {}],
        ["john.doe", {}]
    ],
    // the terminal does not draw this list
    byRows: ["Projects/WorkItems/List"],
    uncompared: ["hoursWeek", "timer", "projectsAtRisk", "milestonesSoon"],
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
