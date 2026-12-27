// What the specs know of the pattern store (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).

;({
    // the checks have no place in the menu: the page belongs to the products
    elsewhere: ["incomplete"],
    readers: [
        ["john.doe", {}],
        ["catalog.edit", {}]
    ],
    // a product that leaves sale next week
    get data() {
        return [
            [
                "mantle.product.Product",
                {productId: "BOSS_CS_THERMOSTAT", salesDiscontinuationDate: Number(ec.user.nowTimestamp) + 7 * 86400000}
            ]
        ]
    },
    shown: {incomplete: ({value}) => `${value} incomplete products`},
    whole: "john.doe",
    samples: {incomplete: {value: 9}, endingSoon: {value: 3}}
})
