// What the specs know of the print yard (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const RETAIL = {organizationPartyId: "ORG_ZIZI_RETAIL"},
    HOME = {path: "Marketing/Home"},
    APPROVAL = {notificationMessageId: "THREE_SPEC_SEND"}
/** A request for the approval of the one who reads the room whole. */
const approval = sentDate => [
    [
        "moqui.security.user.NotificationMessage",
        {...APPROVAL, topic: "MarketingSendApproval", sentDate, titleText: "Spec", messageJson: "{}"}
    ],
    ["moqui.security.user.NotificationMessageUser", {...APPROVAL, userId: "EX_JOHN_DOE", sentDate}]
]
;({
    readers: [
        ["john.doe", {}],
        ["marketing.author", {}],
        ["marketing.approver", {}],
        ["marketing.events", {}],
        // who may not approve, and who opens no send
        ["marketing.admin", {}],
        ["marketing.reader", {}]
    ],
    // two sends that are due within the hour, one with a delivery that failed, a place taken at an event, and a request to approve
    get data() {
        const now = Number(ec.user.nowTimestamp),
            send = (campaignSendId, fields) => [
                "mantle.marketing.campaign.CampaignSend",
                {...RETAIL, campaignSendId, sendName: "Spec", ...fields}
            ]
        return [
            ...[1, 2].map(at => send("THREE_SPEC_DUE_" + at, {statusId: "CsScheduled", scheduledDate: now + 3600000})),
            send("THREE_SPEC_FAILED", {statusId: "CsCompletedFailures", releasedDate: now}),
            [
                "mantle.party.MessageDelivery",
                {
                    messageDeliveryId: "THREE_SPEC",
                    sourceEnumId: "MdsrcCampaignSend",
                    statusId: "MdsFailed",
                    eventKey: "CampaignSend:THREE_SPEC_FAILED:1"
                }
            ],
            [
                "mantle.work.registration.EventRegistration",
                {
                    ...RETAIL,
                    eventRegistrationId: "THREE_SPEC",
                    eventRegistrationOfferId: "BOSS_MKT_OFFER_WEBINAR",
                    eventTicketTypeId: "BOSS_MKT_TT_WEBINAR",
                    statusId: "EvrConfirmed",
                    createdDate: now
                }
            ],
            ...approval(now)
        ]
    },
    counts: {
        upcoming: at => at(HOME).rows("Upcoming").length,
        placesTaken(at, {of}) {
            const [taken, places] = at(HOME)
                .rows("MarketingCards")
                .find(([title]) => title === "Registrations against capacity")[1]
                .split("/")
                .map(Number)
            return places === of ? taken : `of ${places}`
        }
    },
    whole: "john.doe",
    samples: {
        upcoming: {
            value: 6,
            rows: ["Harvest fair", "Spring broadside", "Open mill", "New loaf", "Boat race"].map(title => ({title}))
        },
        campaignsRunning: {value: 3},
        approvals: {value: 1},
        sendsDue: {value: 2},
        sendsTroubled: {value: 1},
        placesTaken: {value: 74, of: 112}
    }
})
