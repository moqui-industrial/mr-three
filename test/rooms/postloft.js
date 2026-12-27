// What the specs know of the post loft (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const VOICEMAIL_BOX = {voicemailBoxId: "THREE_SPEC_BOX"}
;({
    readers: [
        ["john.doe", {}],
        ["joe.developer", {}]
    ],
    // a voicemail that was not heard, and one that was
    get data() {
        const receivedDate = ec.user.nowTimestamp
        return [
            ["moqui.call.VoicemailBox", {...VOICEMAIL_BOX, userId: "EX_JOHN_DOE", attachAudio: "N", attachTranscript: "N"}],
            ...[null, receivedDate].map((heardDate, at) => [
                "moqui.call.Voicemail",
                {...VOICEMAIL_BOX, voicemailId: "THREE_SPEC_" + at, folder: "inbox", receivedDate, durationMs: 1000, heardDate}
            ])
        ]
    },
    without: {"joe.developer": ["voicemail"]},
    lists: {inboxUnread: "comms.inbox.unread", voicemail: "comms.voicemail.unheard"},
    whole: "john.doe",
    samples: {
        inboxUnread: {value: 6},
        notSent: {value: 1},
        unreadRooms: {value: 4, rows: ["Market day", "Boats"].map(title => ({title}))},
        missedCalls: {value: 1},
        voicemail: {value: 2}
    }
})
