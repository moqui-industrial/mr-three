// What the specs know of the picture gallery (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [["john.doe", {}]],
    // that of the survey loft's file fires here too
    counts: {firing: (at, reading) => at(reading).rows("AlertRules").length},
    whole: "john.doe",
    samples: {firing: {value: 1}}
})
