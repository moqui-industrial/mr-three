// What the specs know of the factors' scales (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const RETAIL = "ORG_ZIZI_RETAIL",
    REQUEST = {requestId: "THREE_SPEC_RFQ"},
    ORDER = {orderId: "THREE_SPEC_QUOTE", statusId: "OrderProposed"}
const APPROVAL = {notificationMessageId: "THREE_SPEC_ORDER"}
/** A request for the approval of the one who reads the room whole. */
const approval = sentDate => [
    [
        "moqui.security.user.NotificationMessage",
        {...APPROVAL, topic: "PurchaseOrderApproval", sentDate, titleText: "Spec", messageJson: "{}"}
    ],
    ["moqui.security.user.NotificationMessageUser", {...APPROVAL, userId: "EX_JOHN_DOE", sentDate}]
]
;({
    readers: [
        ["john.doe", {}],
        ["purchasing.requester", {}],
        ["purchasing.buyer", {}],
        ["purchasing.approve", {}]
    ],
    // a request for a quote with one to compare, and a request to approve
    get data() {
        const now = Number(ec.user.nowTimestamp)
        return [
            [
                "mantle.request.Request",
                {
                    ...REQUEST,
                    requestTypeEnumId: "RqtPurchaseRfq",
                    statusId: "ReqSubmitted",
                    organizationPartyId: RETAIL,
                    requestName: "Spec",
                    requestDate: now
                }
            ],
            ["mantle.request.RequestItem", {...REQUEST, requestItemSeqId: "01"}],
            ["mantle.order.OrderHeader", ORDER],
            ["mantle.order.OrderPart", {...ORDER, orderPartSeqId: "01", customerPartyId: RETAIL, vendorPartyId: "ZiddlemanInc"}],
            [
                "mantle.order.OrderItem",
                {orderId: ORDER.orderId, orderItemSeqId: "01", orderPartSeqId: "01", quantity: 1, unitAmount: 1}
            ],
            [
                "mantle.request.RequestItemOrder",
                {...REQUEST, requestItemSeqId: "01", orderId: ORDER.orderId, orderItemSeqId: "01"}
            ],
            ...approval(now)
        ]
    },
    whole: "john.doe",
    samples: {
        requestsMine: {value: 3, rows: ["Millstone dressing", "Rope for the hoist", "Lamp oil"].map(title => ({title}))},
        requestsToSource: {value: 4},
        quotesToCompare: {value: 5, other: 2, unit: "count"},
        approvals: {value: 1},
        ordersToSend: {value: 6},
        acknowledgementsDue: {value: 2},
        receiptsLate: {value: 4},
        billsHeld: {value: 2}
    }
})
