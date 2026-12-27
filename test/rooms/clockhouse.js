// What the specs know of the clock house (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).

;({
    readers: [
        ["john.doe", {}],
        ["joe.developer", {}]
    ],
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
