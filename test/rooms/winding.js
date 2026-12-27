// What the specs know of the winding house (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
/** Whether System's Home has what is said of something: the one thing there, which leads to its own page, or the first of several. */
const isListed = (at, {rows, text}) =>
    at({path: "system/Home"}).said(new RegExp((rows.length ? rows[0].title : text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
        ? 1
        : 0
;({
    readers: [["john.doe", {}]],
    // a message that failed, for the list of them to have a row, an incident that is open, and a request of an agent older than the days its list shows by itself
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
            ],
            [
                "moqui.monitor.MonitorIncident",
                {monitorIncidentId: "THREE_SPEC", title: "Spec", severity: "minor", statusId: "MicOpen", source: "user", detectedDate: ec.user.nowTimestamp} // prettier-ignore
            ],
            [
                "moqui.agent.AgentApproval",
                {
                    agentApprovalId: "THREE_SPEC_WAITS",
                    statusId: "AgaPending",
                    requestedDate: Number(ec.user.nowTimestamp) - 30 * 86400000
                }
            ]
        ]
    },
    shown: {attention: ({value}) => (value === 1 ? "1 needs attention" : `${value} need attention`)},
    counts: {
        incidents: (at, reading) => at(reading).rows("IncidentList").length,
        keysAttention: isListed,
        engineAttention: isListed
    },
    whole: "john.doe",
    // System's Home lists what each of these stands for, and is no page of these stations
    elsewhere: ["attention", "keysAttention", "engineAttention"],
    samples: {
        attention: {value: 5, rows: ["Disk", "Certificate", "Errors", "Backup", "Mail"].map(title => ({title}))},
        incidents: {value: 1},
        keysAttention: {value: 1},
        engineAttention: {value: 1, rows: [{title: "Outgoing mail"}, {title: "Backup"}]},
        messagesFailed: {value: 6},
        approvals: {value: 1}
    }
})
