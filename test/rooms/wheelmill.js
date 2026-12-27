// What the specs know of the wheel mill (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
/** A share where the page says the same to a tenth of a percent, as it writes them, else what the page says. */
const asShown = (value, there) => (Math.abs(value - there) < 0.00051 ? value : there)
;({
    readers: [
        // an administrator reads over every plant, a planner over the one of the warehouse
        ["john.doe", {}],
        ["manufacturing.read", {}]
    ],
    // a work order that waits for materials; one completed this month, a tenth of it lost, at a work center that has standard hours for it; and
    // one that has hours booked there
    get data() {
        const now = ec.user.nowTimestamp,
            each = {quantityUomId: "OTH_ea", stockUomId: "OTH_ea", conversionFactor: "1"},
            line = {workEffortId: "BOSS_MFG_RUN_Q", lineRoleEnumId: "PrlrMaterial", lineSeqNum: "90", productId: "DEMO_1_1"},
            workEffortId = "THREE_SPEC_MADE",
            operationWorkEffortId = workEffortId + "_10",
            productionRunLineId = workEffortId + "_OUT",
            organizationPartyId = "ORG_ZIZI_RETAIL",
            order = {workEffortTypeEnumId: "WetEvent", purposeEnumId: "WepProductionRun", facilityId: "BOSS_MFG_LINE_A", ownerPartyId: organizationPartyId}, // prettier-ignore
            output = {...each, lineRoleEnumId: "PrlrOutput", lineSeqNum: "10", productId: "DEMO_1_1", quantity: "4000", stockQuantity: "4000"}, // prettier-ignore
            // of the demo's released routing, which has the hours of each
            atWork = {routingOperationWorkEffortId: "BOSS_MFG_ROUTING_A_10", workCenterFacilityId: "BOSS_MFG_LINE_A", sequenceNum: "10"}, // prettier-ignore
            made = {organizationPartyId, workEffortId, productionRunLineId, quantityUomId: "OTH_ea"},
            booked = "THREE_SPEC_BOOKED"
        return [
            [
                "mantle.work.production.ProductionRunLine",
                {...line, ...each, productionRunLineId: "THREE_SPEC_SHORT", quantity: "9999", stockQuantity: "9999"}
            ],
            [
                "mantle.work.effort.WorkEffort",
                {
                    ...order,
                    workEffortId,
                    statusId: "WeComplete",
                    workEffortName: "Spec",
                    actualStartDate: now,
                    actualCompletionDate: now
                }
            ],
            ["mantle.work.production.ProductionRun", {workEffortId, revision: "1", releaseDate: now}],
            ["mantle.work.production.ProductionRunLine", {...output, productionRunLineId, workEffortId}],
            [
                "mantle.work.effort.WorkEffort",
                {workEffortId: operationWorkEffortId, parentWorkEffortId: workEffortId, workEffortTypeEnumId: "WetTask", statusId: "WeComplete", actualCompletionDate: now} // prettier-ignore
            ],
            [
                "mantle.work.production.ProductionOperation",
                {...atWork, workEffortId: operationWorkEffortId, goodQuantity: "3600", lossQuantity: "400"}
            ],
            [
                "mantle.work.production.ProductionQuantityEvent",
                {...made, productionQuantityEventId: workEffortId, quantityEventTypeEnumId: "PqetGood", quantity: "3600", eventDate: now} // prettier-ignore
            ],
            [
                "mantle.work.production.ProductionLoss",
                {...made, productionLossId: workEffortId, lossTypeEnumId: "PltOutputScrap", productId: "DEMO_1_1", quantity: "400", statusId: "PlsApproved", lossDate: now} // prettier-ignore
            ],
            [
                "mantle.work.effort.WorkEffort",
                {...order, workEffortId: booked, statusId: "WeApproved", workEffortName: "Spec booked"}
            ],
            ["mantle.work.production.ProductionRun", {workEffortId: booked, revision: "1", releaseDate: now}],
            ["mantle.work.production.ProductionRunLine", {...output, productionRunLineId: booked + "_OUT", workEffortId: booked}],
            // without a day of its own its hours count from the first
            [
                "mantle.work.effort.WorkEffort",
                {
                    workEffortId: booked + "_10",
                    parentWorkEffortId: booked,
                    workEffortTypeEnumId: "WetTask",
                    statusId: "WeApproved"
                }
            ],
            ["mantle.work.production.ProductionOperation", {...atWork, workEffortId: booked + "_10"}]
        ]
    },
    // Capacity is on the planning table, and the reports are on the finished shelf
    elsewhere: ["utilization", "oee", "scrapRate"],
    counts: {
        // the page has the hours of each work center: available and booked
        utilization(at, reading) {
            const sum = column =>
                at(reading)
                    .rows("CapacityLoadList")
                    .reduce((all, cells) => all + Number(cells[column].replace(/,/g, "")), 0)
            return asShown(reading.value, sum(7) / sum(6))
        },
        oee: (at, reading) => asShown(reading.value, parseFloat(at(reading).card("OEE")) / 100),
        // the one product that was made is the row of the totals
        scrapRate: (at, reading) => asShown(reading.value, parseFloat(at(reading).rows("LossTotals")[0].at(-1)) / 100)
    },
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
