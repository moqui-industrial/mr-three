// What the specs know of the seal house (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [["john.doe", {}]],
    // a run of a job that failed, an invitation nobody has accepted, an import with a row left to correct and a message that failed
    get data() {
        const now = ec.user.nowTimestamp
        return [
            [
                "moqui.service.job.ServiceJobRun",
                {jobRunId: "THREE_SPEC_FAILED", jobName: "DatabaseAuditPurge", hasError: "Y", startTime: now, endTime: now}
            ],
            [
                "mantle.party.UserInvitation",
                {
                    ...{userInvitationId: "THREE_SPEC_INVITED", emailAddress: "spec@example.test", firstName: "Spec"},
                    ...{organizationPartyId: "ORG_ZIZI_RETAIL", relationshipTypeEnumId: "PrtEmployee", statusId: "UinvPending"},
                    ...{sentDate: now, expireDate: Number(now) + 86400000}
                }
            ],
            [
                "moqui.server.TransferBatch",
                {
                    ...{transferBatchId: "THREE_SPEC_PARTIAL", transferTargetId: "messageTranslations", statusId: "TbsPartial"},
                    ...{userId: "EX_JOHN_DOE", filename: "spec.csv", stagedDate: now}
                }
            ],
            [
                "moqui.service.message.SystemMessage",
                {systemMessageId: "THREE_SPEC_UNSENT", statusId: "SmsgError", isOutgoing: "Y", initDate: now}
            ]
        ]
    },
    whole: "john.doe",
    samples: {
        jobsFailed: {value: 6},
        notReady: {value: 5},
        invitations: {value: 3},
        importsPartial: {value: 1},
        messagesFailed: {value: 4}
    }
})
