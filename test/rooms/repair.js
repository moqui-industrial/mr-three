// What the specs know of the repair shed (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [
        // an administrator reads over every organization, a technician their own work alone
        ["john.doe", {}],
        ["maint.tech", {}]
    ],
    // the plan by a counter that was last read in August is in force
    data: [
        [
            "mantle.work.maintenance.MaintenanceSchedule",
            {maintenanceScheduleId: "BOSS_MNT_PLAN_STARTS", statusId: "MschActive", fromDate: "2026-11-02 09:00:00"}
        ]
    ],
    // the person's own work lies on the desk in the middle, which has Home
    elsewhere: ["myOrders"],
    whole: "john.doe",
    samples: {
        myOrders: {value: 4, rows: ["Hoist chain", "Pump seal", "Roof tile", "Lift lamp"].map(title => ({title}))},
        unassigned: {value: 6},
        highPriority: {value: 3},
        overdueOrders: {value: 2},
        overdueRounds: {value: 1},
        unknownMeters: {value: 2},
        drafts: {value: 5},
        outOfService: {value: 2},
        requests: {value: 4},
        bookings: {value: 3}
    }
})
