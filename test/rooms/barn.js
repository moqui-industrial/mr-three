// What the specs know of the receiving barn (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    // shipments to pack open beside those to send
    elsewhere: ["packing"],
    // an order of the demo's that the warehouse has not the stock for
    data: [["mantle.product.issuance.AssetReservation", {assetReservationId: "BOSS_WH_RES_SO", quantityNotAvailable: 1}]],
    readers: [["warehouse.admin", {facilityId: "ZIRET_WH"}]],
    shown: {racks: ({text}) => text},
    whole: "warehouse.admin",
    forms: ["Count", "Receipt", "Stock request", "Transfer"],
    samples: {
        receiving: {value: 24, late: 3},
        inspection: {value: 6, late: 1},
        quarantine: {value: 4},
        onHold: {value: 1},
        putaway: {value: 9},
        racks: {
            value: 1,
            of: 5,
            rows: [0.92, 0.55, 0.31, 0.74, 0].map((share, at) => ({title: `Aisle ${at + 1}`, state: "ok", share}))
        },
        transfers: {value: 3},
        counts: {value: 2},
        picking: {value: 12, late: 2},
        backorder: {value: 3},
        packing: {value: 22},
        shipping: {value: 7},
        returns: {value: 5}
    }
})
