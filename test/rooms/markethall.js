// What the specs know of the market hall (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const STORE = {productStoreId: "POPC_DEFAULT"},
    DAY = 86400000
/** An order of the store in a state. */
const order = (orderId, statusId) => [
    "mantle.order.OrderHeader",
    {...STORE, orderId, statusId, entryDate: ec.user.nowTimestamp, currencyUomId: "USD"}
]
;({
    readers: [
        ["john.doe", {}],
        ["commerce.manager", {}],
        ["commerce.merchandiser", {}],
        ["commerce.channel", {}]
    ],
    // so many of each that no list is taken for another: orders to approve, two of them held for their payment, and approved ones; a checkout that was tried in vain, a cart nobody came back to, and a review
    get data() {
        const now = Number(ec.user.nowTimestamp)
        return [
            ...[1, 2, 3].map(at => order("THREE_SPEC_PLACED_" + at, "OrderPlaced")),
            ...[1, 2, 3].map(at => order("THREE_SPEC_APPROVED_" + at, "OrderApproved")),
            ...[1, 2].map(at => [
                "mantle.order.OrderHoldReason",
                {
                    orderHoldReasonId: "THREE_SPEC_" + at,
                    orderId: "THREE_SPEC_PLACED_" + at,
                    holdTypeEnumId: "OhtPayment",
                    placedDate: now
                }
            ]),
            order("THREE_SPEC_STOPPED", "OrderOpen"),
            [
                "mantle.order.StoreCheckout",
                {
                    ...STORE,
                    storeCheckoutId: "THREE_SPEC",
                    orderId: "THREE_SPEC_STOPPED",
                    statusId: "ScoPlacementPending",
                    placementTries: 99,
                    frozenDate: now,
                    createdDate: now
                }
            ],
            order("THREE_SPEC_CART", "OrderOpen"),
            [
                "mantle.order.StoreCartAccess",
                {...STORE, storeCartAccessId: "THREE_SPEC", orderId: "THREE_SPEC_CART", lastActivityDate: now - 30 * DAY}
            ],
            [
                "mantle.product.ProductReview",
                {
                    ...STORE,
                    productReviewId: "THREE_SPEC",
                    statusId: "PrvwPending",
                    postedDateTime: now,
                    productRating: 4,
                    productReview: "Holds water"
                }
            ]
        ]
    },
    shown: {netSales: ({value}) => ec.l10n.formatCurrency(value, "USD")},
    whole: "john.doe",
    samples: {
        ordersToApprove: {value: 2},
        ordersToFulfill: {value: 7},
        paymentHolds: {value: 2},
        ordersStopped: {value: 1},
        cartsAbandoned: {value: 5},
        reviewsPending: {value: 3},
        netSales: {value: 18200, before: 15400, currencyUomId: "USD"},
        channelErrors: {value: 1}
    }
})
