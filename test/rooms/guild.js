// What the specs know of the guild kitchen (RoomLayouts, RoomLists and RoomPictures; test/rooms/README.md).
;({
    readers: [
        ["john.doe", {}],
        // who reads the directory and no more, and one with a team
        ["people.reader", {}],
        ["people.manager", {}]
    ],
    // one who joined today
    get data() {
        const partyId = "THREE_SPEC_JOINS",
            partyRelationshipId = partyId
        return [
            ["mantle.party.Party", {partyId, partyTypeEnumId: "PtyPerson"}],
            ["mantle.party.Person", {partyId, firstName: "Spec", lastName: "Joins"}],
            ["mantle.party.PartyRole", {partyId, roleTypeId: "Employee"}],
            [
                "mantle.party.PartyRelationship",
                {
                    ...{partyRelationshipId, relationshipTypeEnumId: "PrtEmployee", fromDate: ec.user.nowTimestamp},
                    ...{
                        fromPartyId: partyId,
                        fromRoleTypeId: "Employee",
                        toPartyId: "ORG_ZIZI_RETAIL",
                        toRoleTypeId: "OrgEmployer"
                    }
                }
            ],
            ["mantle.humanres.employment.Employment", {partyRelationshipId}]
        ]
    },
    // one who clocks, and is in, and a morning's leave to decide
    prepare(call) {
        const partyRelationshipId = "BOSS_PPL_HANNAH_EMP"
        call("store#mantle.humanres.employment.Employment", {partyRelationshipId, clockingEnabled: "Y"})
        login("people.manager")
        call("mantle.humanres.AttendanceServices.record#Punch", {
            partyRelationshipId,
            directionEnumId: "AtdIn",
            operationKey: "THREE_SPEC"
        })
        login("john.doe")
        ec.resource.script("component://mr-three/test/BasketsLib.js").askForLeave("03")
    },
    counts: {
        clockedIn: (at, reading) =>
            at(reading)
                .rows("ClockRows")
                .filter(cells => cells.some(text => /\bin since\b/i.test(text))).length,
        decisions: (at, reading) => (at(reading).said(/^No decision waits on you/) ? 0 : at(reading).rows("DecisionRows").length)
    },
    // who does not clock
    without: {"john.doe": ["clockedIn"]},
    whole: "john.doe",
    samples: {
        clockedIn: {value: 1, rows: [{title: "Mill"}]},
        weeksMissing: {value: 3},
        employed: {value: 14},
        vacancies: {value: 2},
        joined: {value: 1},
        decisions: {value: 4}
    }
})
