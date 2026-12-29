/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// The receiving barn: what its stations read of one facility, and what each of them says. How such a file is made is in RoomSources.js.

const {call, probe, L, inFacility, listed} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")
const WAREHOUSE = "ironstone.warehouse."

// How full each aisle is, in the words of the racks viewer
function racks({id: facilityId}) {
    const {groups, summary} = call("ironstone.three.RackServices.get#FacilityRacks", {facilityId}),
        // the rows of places on the floor come after them, by their type
        aisles = Array.from(groups || []).filter(({rackGroupId}) => !rackGroupId.startsWith("floor ")),
        shares = aisles.map(({share}) => share).filter(share => share != null)
    if (!shares.length) return {value: null, note: summary || L("This facility has no racks")}
    return {
        value: Math.max(...shares),
        parameters: {facilityId},
        about: {summary},
        rows: aisles.map(({placeText, share, shareText}) => ({
            title: placeText + (shareText ? " · " + shareText : ""),
            value: share
        }))
    }
}

const sources = {
    "warehouse.room.receiving": {
        screen: "Warehouse/Receiving/Receipts",
        ...inFacility([
            {
                key: "receiving",
                kind: "stack",
                find: listed(
                    WAREHOUSE + "ReceiptServices.get#Receipts",
                    "receiptRowsCount",
                    {sourceType: "purchase"},
                    {overdue: "Y"},
                    "Only overdue receipts"
                )
            }
        ])
    },
    "warehouse.room.putaway": {
        screen: "Warehouse/Receiving/Putaway",
        ...inFacility([
            {
                key: "putaway",
                kind: "stack",
                find({id: facilityId}) {
                    const {readyCount, lateCount} = probe(WAREHOUSE + "PutawayServices.get#PutawayQueueCounts", {facilityId})
                    return {value: readyCount, late: lateCount, parameters: {facilityId}}
                }
            }
        ])
    },
    "warehouse.room.inspection": {
        screen: "Warehouse/Inspection/Inspections",
        ...inFacility([
            {
                key: "inspection",
                kind: "stack",
                find: listed(WAREHOUSE + "InspectionServices.get#InspectionList", "inspectionsCount")
            }
        ])
    },
    "warehouse.room.cage": {
        screen: "Warehouse/Inventory/Assets",
        ...inFacility(
            [
                ["quarantine", "AstQuarantine"],
                ["onHold", "AstOnHold"]
            ].map(([key, statusId]) => ({
                key,
                kind: "stack",
                find: listed(WAREHOUSE + "InventoryServices.find#Assets", "assetListCount", {statusId})
            }))
        )
    },
    "warehouse.room.racks": {
        screen: "Warehouse/Locations/FacilityDetail/Locations",
        ...inFacility([{key: "racks", kind: "model", unit: "share", open: "Open Locations", find: racks}], 600)
    },
    "warehouse.room.transfers": {
        screen: "Warehouse/Transfers/Transfers",
        ...inFacility([
            {
                key: "transfers",
                kind: "stack",
                find: listed(
                    WAREHOUSE + "TransferServices.get#Transfers",
                    "transferRowsCount",
                    {},
                    {overdue: "Y"},
                    "Only overdue transfers"
                )
            }
        ])
    },
    "warehouse.room.picking": {
        screen: "Warehouse/Picking/Picklists",
        ...inFacility([
            {
                key: "picking",
                kind: "stack",
                find: listed(
                    WAREHOUSE + "PickingServices.get#Picklists",
                    "picklistRowsCount",
                    {},
                    {overdue: "Y"},
                    "Only overdue picklists"
                )
            }
        ])
    },
    "warehouse.room.backorder": {
        screen: "Warehouse/Picking/CreatePicklists",
        ...inFacility([
            {
                key: "backorder",
                kind: "stack",
                find({id: facilityId}) {
                    const {shortRowsCount} = probe(WAREHOUSE + "PickingServices.get#ShortOfStock", {facilityId, pageSize: 1})
                    return {value: shortRowsCount, parameters: {facilityId, shortOfStock: "Y"}}
                }
            }
        ])
    },
    "warehouse.room.shipping": {
        screen: "Warehouse/Shipping/Shipments",
        ...inFacility(
            [
                ["packing", "ShipPicked", "Only overdue shipments to pack"],
                ["shipping", "ShipPacked", "Only overdue shipments to send"]
            ].map(([key, statusId, ofOverdue]) => ({
                key,
                kind: "stack",
                find: listed(
                    WAREHOUSE + "PickingServices.get#Shipments",
                    "shipmentRowsCount",
                    {statusId},
                    {overdue: "Y"},
                    ofOverdue
                )
            }))
        )
    },
    "warehouse.room.returns": {
        screen: "Warehouse/Returns/Returns",
        ...inFacility([
            {
                key: "returns",
                kind: "stack",
                find: listed(WAREHOUSE + "ReturnServices.get#Returns", "returnRowsCount", {statusId: "ReturnApproved"})
            }
        ])
    },
    "warehouse.room.counts": {
        screen: "Warehouse/Counts/Counts",
        ...inFacility([
            {
                key: "counts",
                kind: "stack",
                find: listed(WAREHOUSE + "CountServices.get#CountList", "countsCount", {openOnly: "Y"})
            }
        ])
    }
}

const words = {
    receiving: ["Receipts", "No receipt is expected", "1 receipt is expected", "${count} receipts are expected"],
    putaway: [
        "Putaway",
        "Nothing waits to be put away",
        "1 item waits to be put away",
        "${count} items wait to be put away",
        "${said}, ${late} since before today"
    ],
    inspection: ["Inspections", "No open inspection", "1 open inspection", "${count} open inspections"],
    quarantine: ["Quarantine", "Nothing is in quarantine", "1 item is in quarantine", "${count} items are in quarantine"],
    onHold: ["On hold##Town", "Nothing is on hold", "1 item is on hold", "${count} items are on hold"],
    racks: ["Racks", ({about}) => about.summary],
    transfers: ["Transfers", "No open transfer", "1 open transfer", "${count} open transfers"],
    picking: ["Picklists", "No open picklist", "1 open picklist", "${count} open picklists"],
    backorder: [
        "Short of stock",
        "No order line is short of stock",
        "1 order line is short of stock",
        "${count} order lines are short of stock"
    ],
    packing: [
        "Shipments to pack",
        "No shipment waits to be packed",
        "1 shipment waits to be packed",
        "${count} shipments wait to be packed"
    ],
    shipping: [
        "Shipments to send",
        "No packed shipment waits to be sent",
        "1 packed shipment waits to be sent",
        "${count} packed shipments wait to be sent"
    ],
    returns: ["Returns", "No approved return", "1 approved return", "${count} approved returns"],
    counts: ["Counts", "No open count", "1 open count", "${count} open counts"]
}

/** The section a form for something new belongs to, where its page stands outside it. */
const sections = {warehouseNewCount: "Counts"}

const characters = {
    tallystick: {
        text: "The notched stick by the sling, who keeps count of what is expected and what has come in.",
        pages: ["Receiving", "Home"]
    }
}

;({sources, words, sections, characters})
