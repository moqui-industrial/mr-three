// The racks viewer (docs/Viewers.md): what its service makes of a facility's locations, the shares, the order and the sentence of
// its table, and what the Locations tab shows of it: the table and the view, a record's text as text, and the address that
// answers the view with the tab's own scope.
const {asUser, page} = ec.resource.script("component://mr-boss/test/Warehouse/WarehouseSpecLib.js")
const RACKS = "ironstone.three.RackServices.get#RackView"
const FACILITY = "THREE_T_RACKS"
const TAB = "Locations/FacilityDetail/Locations"
const HOSTILE = `Shelf "A" <b>&'x'</b> {{ constructor }}`

// a location as get#LocationMap answers it: its address as area/aisle/section/level/position, and what is there
const place = (locationSeqId, address = "", more = {}) => {
    const [areaId, aisleId, sectionId, levelId, positionId] = address.split("/")
    const where = {areaId, aisleId, sectionId, levelId, positionId}
    const empty = {products: 0, onHand: 0, held: 0, picks: 0, counts: 0, capacity: null, used: null}
    return {locationSeqId, locationTypeEnumId: address ? "FltPick" : "FltStaging", closed: false, ...where, ...empty, ...more}
}
const holds = (used, capacity, capacityUomId = "OTH_ea", more = {}) => ({
    products: used ? 1 : 0,
    onHand: toDecimal(used),
    used: toDecimal(used),
    capacity: toDecimal(capacity),
    capacityUomId,
    ...more
})
const racksOf = (locations, more = {}) =>
    call(RACKS, {map: {locations, more: 0, unplacedProducts: 0, canPick: true, canCount: true, ...more}})
const plain = value => JSON.parse(JSON.stringify(value))
const decoded = text =>
    [
        ["&quot;", '"'],
        ["&#39;", "'"],
        ["&#123;", "{"],
        ["&lt;", "<"],
        ["&gt;", ">"],
        ["&amp;", "&"]
    ].reduce((left, [from, to]) => left.replaceAll(from, to), text)

function stored(run) {
    const artifacts = ec.artifactExecution,
        disabled = artifacts.disableAuthz()
    try {
        return run()
    } finally {
        if (!disabled) artifacts.enableAuthz()
    }
}

// hemp: mr-three:scenario/FindFullAisle
spec({
    setupSpec() {
        login("john.doe")
        stored(() => {
            const make = (entity, fields) => ec.entity.makeValue(entity).setAll(fields).create()
            const facility = {facilityName: "Test racks", facilityTypeEnumId: "FcTpWarehouse", ownerPartyId: "ORG_ZIZI_RETAIL"}
            make("mantle.facility.Facility", {facilityId: FACILITY, ...facility})
            const bin = {facilityId: FACILITY, locationTypeEnumId: "FltPick", aisleId: "7", sectionId: "1"}
            make("mantle.facility.FacilityLocation", {...bin, locationSeqId: "71", levelId: "1", description: HOSTILE})
            make("mantle.facility.FacilityLocation", {...bin, locationSeqId: "72", levelId: "2"})
            make("mantle.facility.FacilityLocation", {...bin, locationSeqId: "73", levelId: "3", thruDate: "2026-01-01 00:00:00"})
        })
    },
    cleanupSpec() {
        login("john.doe")
        stored(() => {
            for (const entity of ["FacilityLocation", "Facility"])
                ec.entity
                    .find("mantle.facility." + entity)
                    .condition("facilityId", FACILITY)
                    .deleteAll()
        })
    }
})

feature("an aisle's share adds up one unit, weighs several by their locations, and leaves out what cannot be measured", {
    when() {
        const {groups} = racksOf([
            place("A", "1/1/1/1", holds(90, 100)),
            place("B", "1/1/2/1", holds(0, 300)),
            // several units: 50% of two locations and 80% of one
            place("C", "1/2/1/1", holds(10, 10)),
            place("D", "1/2/2/1", holds(0, 10)),
            place("E", "1/2/3/1", holds(8, 10, "WT_kg")),
            // stock with no measure in the unit, no capacity, and closed
            place("F", "1/3/1/1", holds(5, 10, "OTH_ea", {used: null})),
            place("G", "1/3/2/1", {products: 1, onHand: 4}),
            place("H", "1/3/3/1", holds(1, 4)),
            place("I", "1/3/4/1", holds(4, 4, "OTH_ea", {closed: true})),
            place("J", "1/4/1/1", {products: 2, onHand: 4})
        ])
        return {shares: groups.map(({shareText, measuredText, locationCount}) => [shareText, measuredText, locationCount])}
    },
    then({shares}) {
        assert.deepEqual(plain(shares), [
            ["22%", "", 2],
            ["60%", "", 3],
            ["25%", "1 of 3 locations", 3],
            ["", "", 1]
        ])
    }
})

feature(
    "aisles are in the order of their numbers, what has no whole address is on the floor by type, and the view points to them",
    {
        when() {
            const {view, groups, marked, markedMore} = racksOf([
                place("A", "2/1/1/1"),
                place("B", "1/10/1/1"),
                place("C", "1/2/1/1", holds(3, 4, "OTH_ea", {held: toDecimal(2), picks: 2, counts: 1})),
                place("D", "/B/1/1"),
                place("E", "1/2/1", {locationTypeEnumId: "FltReceiving", description: "No level"}),
                place("F", "", {products: 2, onHand: toDecimal(9), held: toDecimal(9)}),
                place("G", "1/#3/1/1", {products: 2, onHand: toDecimal(9), held: toDecimal(2)})
            ])
            const none = racksOf([place("A", "1/1/1/1", {picks: null, counts: null})], {canPick: false, canCount: false})
            // the locations with something to see to, where a page has no picture: more than are listed, and what is closed
            const held = holds(1, 4, "OTH_ea", {held: toDecimal(1)})
            const many = racksOf(Array.from({length: 33}, (_, at) => place("L" + at, "1/1/1/" + at, {...held, closed: !at})))
            return {
                ...{view, groups, none: {...none.groups[0], marked: none.marked}, marked, markedMore},
                many: [many.marked.length, many.markedMore]
            }
        },
        then({view, groups, none, marked, markedMore, many}) {
            assert.deepEqual(
                groups.map(({placeText}) => placeText),
                [
                    "Area 1 · Aisle 2",
                    "Area 1 · Aisle 10",
                    "Area 1 · Aisle #3",
                    "Area 2 · Aisle 1",
                    "Aisle B",
                    "On the floor · Receiving",
                    "On the floor · Staging"
                ]
            )
            groups[0].factsText == "1 location · 1 with stock · 1 with stock on hold · 2 open picks · 1 in an open count · 75% of the capacity in use" // prettier-ignore
            const located = plain(view.locations)
            assert.deepEqual(
                located.map(([id, , , aisle]) => [id, aisle]),
                [
                    ["C", 0],
                    ["B", 1],
                    ["G", 2],
                    ["A", 3],
                    ["D", 4],
                    ["E", -1],
                    ["F", -1]
                ]
            )
            assert.deepEqual(located[0], ["C", "", 2, 0, "1", "1", "", 0, 1, 3, 2, 2, 1, 4, 3, 0, 0])
            // the products, their quantity only where it is of one, what is on hold, and whether that is all of it
            assert.deepEqual(
                [2, 6].map(at => [8, 9, 10, 16].map(part => located[at][part])),
                [
                    [2, 0, 2, 0],
                    [2, 0, 9, 1]
                ]
            )
            view.types[located[5][2]] == "Receiving"
            view.units[0] == "ea"
            // a user who may not know of picks and counts is told of none, not that there are none
            assert.deepEqual([none.pickCount, none.countingCount], [null, null])
            assert.deepEqual(
                plain(marked).map(row => Object.values(row).join(" | ")),
                [
                    "C | Area 1 · Aisle 2 · Section 1, level 1 | Pick | 1 product, 3 on hand, 2 of it on hold | 75% in use, 3 of 4 ea | Open picks: 2, Open counts: 1",
                    "G | Area 1 · Aisle #3 · Section 1, level 1 | Pick | 2 products, some of it on hold | No capacity recorded | No open work",
                    "F | On the floor | Staging | 2 products, all of it on hold | No capacity recorded | No open work"
                ]
            )
            assert.deepEqual([markedMore, none.marked.length, many], ["", 0, [30, "and 2 more"]])
            // each text of a location is one that the browser has for it (js/panels/racks.mjs)
            const [server, browser] = ["service/ironstone/three/RackView.js", "screen/threestatic/js/panels/racks.mjs"].map(
                path => ec.resource.getLocationText("component://mr-three/" + path, false)
            )
            const [, words] = server.match(/What is known of one location([\s\S]*?)\n\/\*\*/)
            const texts = Array.from(words.matchAll(/(?:say|L)\(\s*"([^"]+)"/g), ([, text]) => text.replaceAll("${", "{"))
            assert.ok(texts.length > 12)
            assert.deepEqual(
                texts.filter(text => !browser.includes(`L("${text}"`)),
                []
            )
        }
    }
)

feature("the sentence says #said", {
    where: [
        {said: "Full: Aisle 1 (95%). Locations with stock: 1 of 2.", at: {"/1/1/1": 95, "/2/1/1": 0}},
        {
            said: "Full: Aisle 4 (99%), Aisle 3 (98%), Aisle 2 (97%) and 1 more. Locations with stock: 4 of 4.",
            at: {"/1/1/1": 96, "/2/1/1": 97, "/3/1/1": 98, "/4/1/1": 99}
        },
        // a share is never rounded up to a full one
        {
            said: "No aisle is full. The fullest is Aisle 2 (89%). Locations with stock: 2 of 2.",
            at: {"/1/1/1": 5, "/2/1/1": 89.6}
        },
        // of a part of its locations, beside an aisle of which nothing is known and one that is closed
        {
            said: "Full: Aisle 1 (100% in 1 of 2 locations). Aisles that cannot be measured: 1 of 2. Locations with stock: 1 of 3.",
            at: {"/1/1/1": 100, "/1/1/2": null, "/2/1/1": null, "/3/1/1": "closed"}
        },
        {
            said: "The fullest aisle that can be measured is Aisle 1 (40%). Aisles that cannot be measured: 1 of 2. Locations with stock: 2 of 2.",
            at: {"/1/1/1": 40, "/2/1/1": "unmeasured"}
        },
        {
            said: "The fullest aisle that can be measured is Aisle 1 (40% in 1 of 2 locations). Locations with stock: 1 of 2.",
            at: {"/1/1/1": 40, "/1/2/1": null}
        },
        {said: "Locations with stock: 0 of 1.", at: {"/1/1/1": 0}},
        {
            said: "How full an aisle is cannot be told: its locations have no capacity recorded. Locations with stock: 0 of 1.",
            at: {"/1/1/1": null}
        },
        {
            said: "How full an aisle is cannot be told: the stock has no measure in the unit of the capacity. Locations with stock: 1 of 2.",
            at: {"/1/1/1": "unmeasured", "/2/1/1": null}
        },
        {
            said: "Locations with stock: 0 of 1. Products with stock that has no location: 3. Locations left out here: 1,000.",
            at: {"": null},
            more: {more: 1000, unplacedProducts: 3}
        }
    ],
    expect({said, at, more}) {
        const kinds = {
            closed: {closed: true},
            unmeasured: holds(5, 100, "OTH_ea", {used: null})
        }
        const locations = Object.entries(at).map(([address, used]) =>
            place("L" + address, address, used == null ? {} : kinds[used] || holds(used, 100))
        )
        racksOf(locations, more).summary == said
    }
})

feature(
    "the Locations tab has the table and one view, a record's text as text, and its address answers the same view in its scope",
    {
        when() {
            const at = {facilityId: FACILITY}
            const elsewhere = ec.screen.makeTest().rootScreen("component://mr-boss/screen/Maintenance.xml").renderMode("qvt")
            return {
                tab: asUser("warehouse.facility", () => page(TAB, {...at, lastStandalone: "true"})),
                answer: asUser("warehouse.facility", () => page(TAB + "/threeRacks", at)),
                closed: asUser("warehouse.read", () => page(TAB + "/threeRacks", {...at, includeClosed: "Y"})),
                elsewhere: Array.from(
                    elsewhere.render("Facilities/FacilityDetail/Locations/threeRacks", at, null).errorMessages || []
                ),
                other: asUser("warehouse.facility", () => page(TAB + "/threeRacks", {facilityId: "BOSS_PRD_WH"}))
            }
        },
        then({tab, answer, closed, elsewhere, other}) {
            tab.errors == []
            tab.output.includes("Locations with stock: 0 of 2.")
            // one who runs the facility and does not pick has no column of picks
            tab.output.includes("With stock on hold")
            !tab.output.includes("Open picks")
            const [, attribute] = tab.output.match(/<m-three-view view="([^"]*)" height="440px"><\/m-three-view>/)
            assert.doesNotMatch(attribute, /[<{]/, "a record's text could be markup or an expression")
            const view = JSON.parse(decoded(attribute))
            assert.deepEqual(
                view.locations.map(([id, description]) => [id, description]),
                [
                    ["71", HOSTILE],
                    ["72", ""]
                ]
            )
            view.links.stock == "/qapps/Warehouse/Inventory/Assets?facilityId=THREE_T_RACKS&locationSeqId=~id~"
            view.links.form.endsWith("&text=~id~&_openDialog=EditLocation_~id~_0")
            assert.deepEqual(JSON.parse(answer.output), view)
            // the closed one too when the tab shows those, and no form for one who may only read
            const all = JSON.parse(closed.output)
            assert.deepEqual(
                all.locations.map(([id, , , , , , , isClosed]) => [id, isClosed]),
                [
                    ["71", 0],
                    ["72", 0],
                    ["73", 1]
                ]
            )
            assert.deepEqual(Object.keys(all.links), ["stock"])
            elsewhere.join().includes("The racks are shown in Warehouse")
            other.errors.join().includes("RECORD_UNAVAILABLE")
            !other.output.includes("locations")
        }
    }
)

feature("a page carries the view of up to 300 locations, and of more the address that answers it", {
    expect() {
        const {carried} = ec.resource.script("component://mr-three/service/ironstone/three/RackView.js")
        const given = (count, url) => carried({locations: Array(count).fill(0)}, url).name
        assert.deepEqual([given(300, "/racks"), given(301, "/racks"), given(301, "")], ["view", "url", "view"])
    }
})
