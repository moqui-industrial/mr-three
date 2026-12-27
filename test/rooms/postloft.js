// What the specs know of the post loft (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const VOICEMAIL_BOX = {voicemailBoxId: "THREE_SPEC_BOX"},
    CALL = {callSessionId: "THREE_SPEC"}
;({
    readers: [
        ["john.doe", {}],
        ["joe.developer", {}]
    ],
    // a voicemail that was not heard, and one that was; a call missed and a letter that could not be sent
    get data() {
        const receivedDate = ec.user.nowTimestamp
        return [
            ["moqui.call.CallSession", {...CALL, statusId: "CssEnded", startedDate: receivedDate}],
            [
                "moqui.call.CallUserLog",
                {...CALL, userId: "EX_JOHN_DOE", roleEnumId: "CurCallee", outcomeEnumId: "CuoMissed", logDate: receivedDate}
            ],
            [
                "moqui.basic.email.EmailMessage",
                {
                    ...{emailMessageId: "THREE_SPEC", emailAccountId: "BOSS_DEMO_MAIL_ACCT", statusId: "ES_READY"},
                    ...{subject: "Spec", sendError: "Spec"}
                }
            ],
            ["moqui.call.VoicemailBox", {...VOICEMAIL_BOX, userId: "EX_JOHN_DOE", attachAudio: "N", attachTranscript: "N"}],
            ...[null, receivedDate].map((heardDate, at) => [
                "moqui.call.Voicemail",
                {...VOICEMAIL_BOX, voicemailId: "THREE_SPEC_" + at, folder: "inbox", receivedDate, durationMs: 1000, heardDate}
            ])
        ]
    },
    without: {"joe.developer": ["voicemail"]},
    lists: {inboxUnread: "comms.inbox.unread", voicemail: "comms.voicemail.unheard"},
    counts: {
        // Home counts the letters, of which the flag says only that there are some
        notSent: at => (Number(at({path: "Comms/Home"}).card("Not sent") || 0) ? 1 : 0),
        unreadRooms: at =>
            at({path: "Comms/ChatTui"})
                .rows("ChatTuiRoomList")
                .filter(([, unread]) => unread).length,
        missedCalls: (at, reading) => (at(reading).rows("CallHistory").length ? 1 : 0)
    },
    whole: "john.doe",
    samples: {
        inboxUnread: {value: 6},
        notSent: {value: 1},
        unreadRooms: {value: 4, rows: ["Market day", "Boats"].map(title => ({title}))},
        missedCalls: {value: 1},
        voicemail: {value: 2}
    }
})
