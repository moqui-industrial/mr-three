// What the specs know of the survey loft (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [
        ["john.doe", {}],
        ["insights.reader", {}]
    ],
    // an alert of the person's own that fires, and a dashboard they have starred
    get data() {
        const userId = "EX_JOHN_DOE",
            body = {
                query: {datasetId: "mantle-sales-invoices-due", from: "now-2y", thru: "now/d"},
                condition: {type: "above", threshold: 0},
                intervalSeconds: 3600
            }
        return [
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
