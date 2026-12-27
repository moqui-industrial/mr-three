// What the specs know of the bargain hall (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const ORGANIZATION = "ORG_ZIZI_RETAIL",
    QUOTE = {orderId: "BOSS_SAL_QTE_WINGTIP", statusId: "OrderProposed"}
;({
    readers: [
        ["john.doe", {organizationPartyId: ORGANIZATION}],
        // the deals of the person themselves
        ["sales.rep", {organizationPartyId: ORGANIZATION}],
        ["sales.rep2", {organizationPartyId: ORGANIZATION}]
    ],
    // a quote that is proposed, sent to nobody, and ends in three days
    get data() {
        return [
            ["mantle.order.OrderHeader", QUOTE],
            [
                "mantle.order.OrderPart",
                {...QUOTE, orderPartSeqId: "01", validThruDate: Number(ec.user.nowTimestamp) + 3 * 86400000}
            ]
        ]
    },
    whole: "john.doe",
    forms: [],
    samples: {
        leads: {value: 7},
        myOpportunities: {
            value: 6,
            rows: ["Mill gates", "Winter flour", "New hoist", "Brass fittings", "Ropes"].map(title => ({title}))
        },
        pastClose: {value: 2},
        quoteRequests: {value: 3},
        quotesToSend: {value: 6},
        quotesExpiring: {value: 2},
        ordersBlocked: {value: 5}
    }
})
