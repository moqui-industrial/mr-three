// What the specs know of the survey loft (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [
        ["john.doe", {}],
        ["insights.reader", {}]
    ],
    // an alert of the person's own that fires, a dashboard they have starred, and two reports they have scheduled: one failed on its last run,
    // and one waits for them to be resumed
    get data() {
        const userId = "EX_JOHN_DOE",
            body = {
                query: {datasetId: "mantle-sales-invoices-due", from: "now-2y", thru: "now/d"},
                condition: {type: "above", threshold: 0},
                intervalSeconds: 3600
            },
            now = ec.user.nowTimestamp,
            schedule = {renderMode: "pdf", cronExpression: "0 0 6 ? * MON", userId},
            report = {
                reportDefinitionId: "boss-sales-pipeline",
                reportOwnerUserId: userId,
                deliveryMode: "personal",
                versionNumber: "1"
            },
            failed = {screenScheduledId: "THREE_SPEC_FAILED"},
            waits = {screenScheduledId: "THREE_SPEC_WAITS"}
        return [
            ["moqui.screen.ScreenScheduled", {...schedule, ...failed, emailSubject: "Spec failed"}],
            ["moqui.report.ReportSchedule", {...report, ...failed}],
            [
                "moqui.report.ReportOccurrence",
                {
                    ...{reportOccurrenceId: "THREE_SPEC_FAILED", occurrenceKey: "THREE_SPEC_FAILED", ...failed},
                    ...{occurrenceKind: "scheduled", occurrenceDate: now, completedDate: now, ownerUserId: userId},
                    ...{definitionId: report.reportDefinitionId, renderMode: "pdf", deliveryMode: "personal"},
                    ...{statusId: "RptOccFailed", versionNumber: "1"}
                }
            ],
            ["moqui.screen.ScreenScheduled", {...schedule, ...waits, emailSubject: "Spec waits", paused: "Y"}],
            ["moqui.report.ReportSchedule", {...report, ...waits, pausedReason: "transfer-pending"}],
            [
                "moqui.report.ReportDefinition",
                {
                    ...{definitionId: "three-spec-fires", definitionType: "alert", title: "Spec", ownerUserId: userId},
                    ...{component: "mr-boss", versionNumber: "1", bodyJson: JSON.stringify(body)}
                }
            ],
            [
                "moqui.report.AlertInstance",
                {definitionId: "three-spec-fires", seriesId: "one", stateCode: "Firing", stateDate: ec.user.nowTimestamp}
            ],
            [
                "moqui.security.UserPreference",
                {userId, preferenceKey: "REPORT_STARRED", preferenceValue: JSON.stringify(["boss-sales-pipeline"])}
            ]
        ]
    },
    counts: {
        // the cards that say how much there is are no waiting work
        attention: (at, reading) =>
            at(reading)
                .cardsOf("NeedsAttention")
                .filter(({title, value}) => /[1-9]/.test(value) && !["Posted entries", "Active SKUs", "Variants"].includes(title))
                .length,
        reportsFailed: (at, reading) =>
            at(reading)
                .rows("ScreenScheduledList")
                .filter(cells => cells.some(text => /Failed|new owner resumes/.test(text))).length
    },
    // whom no app has work for, and who has scheduled nothing
    without: {"insights.reader": ["attention", "reportsFailed"]},
    byRows: ["Insights/Alerts/Rules"],
    whole: "john.doe",
    samples: {
        attention: {
            value: 9,
            rows: ["Sales: 4", "Warehouse: 12", "Accounting: 3", "People: 1", "Projects: 6"].map(title => ({title}))
        },
        firing: {value: 1},
        starred: {value: 3, rows: ["Overview", "Sales", "Stock"].map(title => ({title}))},
        reportsFailed: {value: 1}
    }
})
