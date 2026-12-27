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
