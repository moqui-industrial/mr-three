// What the specs know of the winding house (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
const first = ({rows}) => rows[0].title
;({
    readers: [["john.doe", {}]],
    // a message that failed, for the list of them to have a row
    get data() {
        return [
            [
                "moqui.service.message.SystemMessage",
                {
                    systemMessageId: "THREE_SPEC_FAILED",
                    statusId: "SmsgError",
                    isOutgoing: "Y",
                    initDate: ec.user.nowTimestamp
                }
            ]
        ]
    },
    shown: {attention: first, keysAttention: first, engineAttention: first},
    whole: "john.doe",
    // System's Home lists what each of these stands for, and is no page of these stations
    elsewhere: ["attention", "keysAttention", "engineAttention"],
    forms: [],
    samples: {
        attention: {value: 5, rows: ["Disk", "Certificate", "Errors", "Backup", "Mail"].map(title => ({title}))},
        incidents: {value: 1},
        keysAttention: {value: 1, rows: [{title: "Certificate"}]},
        engineAttention: {value: 2, rows: [{title: "Outgoing mail"}, {title: "Backup"}]},
        messagesFailed: {value: 6},
        approvals: {value: 1}
    }
})
