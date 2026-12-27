// What the specs know of the drawing office (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [["john.doe", {}]],
    // this component as the site's own
    data: [["moqui.server.InstancePreference", {settingKey: "devaide.siteComponents", preferenceValue: "mr-three"}]],
    counts: {
        // a root's button to publish says how many
        unpublished: (at, reading) =>
            at(reading).said(/^No unpublished site changes$/) ? 0 : Number(at(reading).said(/^Publish (\d+)/)?.[1]),
        restart: (at, reading) => (at(reading).said(/^A change needs a restart$/) ? 1 : 0)
    },
    // as many as this checkout has changes that are not committed, and nothing that the server read since it started asks for a restart
    empty: ["unpublished", "restart"],
    // the list twin of the Overview is what guards them, and the table has the Overview itself
    elsewhere: ["unpublished", "restart"],
    whole: "john.doe",
    samples: {unpublished: {value: 6}, restart: {value: 1}}
})
