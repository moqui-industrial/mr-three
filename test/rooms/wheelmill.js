// What the specs know of the wheel mill (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [
        // an administrator reads over every plant, a planner over the one of the warehouse
        ["john.doe", {}],
        ["manufacturing.read", {}]
    ],
    // a work order that waits for materials, and one completed this month
    get data() {
        const now = ec.user.nowTimestamp,
            each = {quantityUomId: "OTH_ea", stockUomId: "OTH_ea", conversionFactor: "1"},
            line = {workEffortId: "BOSS_MFG_RUN_Q", lineRoleEnumId: "PrlrMaterial", lineSeqNum: "90", productId: "DEMO_1_1"},
            workEffortId = "THREE_SPEC_MADE"
        return [
            [
                "mantle.work.production.ProductionRunLine",
                {...line, ...each, productionRunLineId: "THREE_SPEC_SHORT", quantity: "9999", stockQuantity: "9999"}
            ],
            [
                "mantle.work.effort.WorkEffort",
                {
                    ...{
                        workEffortId,
                        workEffortTypeEnumId: "WetEvent",
                        purposeEnumId: "WepProductionRun",
                        statusId: "WeComplete"
                    },
                    ...{workEffortName: "Spec", facilityId: "BOSS_MFG_LINE_A", ownerPartyId: "ORG_ZIZI_RETAIL"},
                    ...{actualStartDate: now, actualCompletionDate: now}
                }
            ],
            ["mantle.work.production.ProductionRun", {workEffortId, revision: "1", releaseDate: now}]
        ]
    },
    // Capacity is on the planning table, and the reports are on the finished shelf
    elsewhere: ["utilization", "oee", "scrapRate"],
    // the page has it by work center
    shown: {utilization: () => "Utilization"},
    whole: "john.doe",
    samples: {
        inProgress: {value: 7},
        lateOrders: {value: 3},
        shortOrders: {value: 2},
        utilization: {value: 0.68, of: 1, unit: "share"},
        oee: {value: 0.41, of: 1, unit: "share"},
        inspections: {value: 6},
        scrapRate: {value: 0.12, of: 1, unit: "share"},
        completed: {value: 24}
    }
})
