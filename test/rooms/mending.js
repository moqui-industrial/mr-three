// What the specs know of the mending porch (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).

;({
    readers: [
        ["john.doe", {}],
        ["customerservice.agent", {}],
        ["customerservice.returns", {}]
    ],
    // who sees no queue is told so, and no zero
    without: {"customerservice.returns": ["casesUnassigned", "casesOverdue"]},
    whole: "john.doe",
    samples: {
        casesMine: {
            value: 7,
            rows: ["Loose handle", "Torn sail", "Wrong lid", "Late flour", "Cracked jug"].map(title => ({title}))
        },
        casesUnassigned: {value: 5},
        casesOverdue: {value: 2},
        returnsWaiting: {value: 3}
    }
})
