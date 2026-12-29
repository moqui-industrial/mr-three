// Meetings in 3D where a household is on the server too (script/Meetings.js, service/ironstone/three/MeetingAdmin.js): Bob Jones works at Bob Jones
// Consulting with Fay, is an administrator of its village, and lives with Carol, who has IronStone HOME alone. The people are made with the library of
// HOME's own specs; without HOME there is nothing to ask.
// Run: ./moq test mr-three --spec MeetingsAtHome
const HOME_LIB = "component://mr-home/test/HomeSpecLib.js",
    isInstalled = !!ec.resource.getLocationReference(HOME_LIB)?.getExists()
const {id, make, change, rows, system, organization, person, joins} = isInstalled
    ? ec.resource.script(HOME_LIB).lib({prefix: "MAH", call, login, signedInAgo})
    : {}
const WIKI = "org.moqui.resource.WikiServices.",
    ROOM = "ironstone.three.WorldRoom",
    MEETINGS = "ironstone.three.MeetingServices."
const failed = () => {
    const text = ec.message.hasError() ? ec.message.getErrorsString() : null
    ec.message.clearErrors()
    return text
}
/** What body answers in a request of the person's own. No password is hashed. */
const request = (name, body) => {
    ec.user.internalLoginUser(id(name))
    try {
        return body()
    } finally {
        ec.message.clearErrors()
        ec.user.internalLoginUser("john.doe")
    }
}
const service = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
/** What a service answers a person in a request of HOME in their household. */
const inHome = (name, serviceName, parameters) =>
    request(name, () => {
        const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
        ec.artifactExecution.push("component://mr-home/screen/HomeComms.xml", "AT_XML_SCREEN", "AUTHZA_ALL", true)
        try {
            return access.inHousehold(id("JONES"), () => service(serviceName, parameters))
        } finally {
            ec.artifactExecution.pop()
        }
    })
/** Where the links of the meeting's page lead for a person. */
const links = name =>
    request(name, () => {
        const {jsonObject} = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml").renderMode("text").render("apps/venue/place", {chatRoomId: id("FAMILY")}, null) // prettier-ignore
        return [jsonObject?.notes, jsonObject?.board].map(page => page?.url || null)
    })
const room = (name, people) => {
    const chatRoomId = id(name)
    make("moqui.chat.ChatRoom", {chatRoomId, roomName: name, roomTypeEnumId: "CrtPrivate", visibilityEnumId: "CrvMembers", createdDate: ec.user.nowTimestamp}) // prettier-ignore
    for (const userId of people.map(id))
        make("moqui.chat.ChatRoomMember", {chatRoomId, chatActorId: userId, userId, joinedDate: ec.user.nowTimestamp})
}

spec({
    setupSpec() {
        if (!isInstalled) return
        system(() => {
            organization("JONES", true)
            organization("WORK", false)
            for (const name of ["BOB", "CAROL", "FAY"]) {
                person(name)
                make("moqui.chat.ChatActor", {chatActorId: id(name), userId: id(name), kindEnumId: "CakLocal"})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            for (const name of ["BOB", "FAY"]) {
                make("mantle.party.PartyRelationship", {relationshipTypeEnumId: "PrtEmployee", fromPartyId: id(name), toPartyId: id("WORK"), toRoleTypeId: "OrgInternal", fromDate: 0}) // prettier-ignore
                make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id(name), fromDate: 0})
            }
            make("moqui.security.UserGroup", {userGroupId: id("ADMINS"), description: "The village's administrators"})
            make("moqui.security.UserGroupPermission", {
                userGroupId: id("ADMINS"),
                userPermissionId: "THREE_WORLD_ADMIN",
                fromDate: 0
            })
            make("moqui.security.UserGroupMember", {userGroupId: id("ADMINS"), userId: id("BOB"), fromDate: 0})
            room("FAMILY", ["BOB", "CAROL"])
            room("OFFICE", ["BOB", "FAY"])
            make(ROOM, {worldRoomId: id("W"), chatRoomId: id("FAMILY"), placeId: "scales"})
        })
    }
})

feature(
    "a meeting's notes and board lead who has HOME alone to HOME, in their household, and nowhere where HOME has no such page",
    {
        when() {
            if (!isInstalled) return {}
            inHome("BOB", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: id("JONES")})
            const [household, open] = system(() => {
                make("moqui.resource.wiki.WikiSpace", {wikiSpaceId: id("OPEN"), description: "Open", restrictView: "N", rootPageLocation: "dbresource://WikiSpace/MAH_OPEN.md"}) // prettier-ignore
                const {wikiSpaceId} = rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})[0]
                return [wikiSpaceId, id("OPEN")].map(
                    space => service(WIKI + "create#WikiBoard", {wikiSpaceId: space, pageName: "Agenda"}).wikiPageId
                )
            })
            const board = inHome("CAROL", "org.moqui.chat.RoomBoardServices.create#RoomBoard", {chatRoomId: id("FAMILY"), pageName: "Plan"}).wikiPageId // prettier-ignore
            const meet = notesPage => system(() => change(ROOM, {worldRoomId: id("W"), notesPage, boardPage: board}))
            meet(household)
            const atHome = ["CAROL", "BOB"].map(links)
            meet(open)
            const atWork = ["CAROL", "BOB"].map(name => links(name)[0])
            return {atHome, atWork, household, open, board}
        },
        then({atHome, atWork, household, open, board}) {
            const [notes, plan] = [
                "/qapps/HomeCommons/Knowledge?householdPartyId=MAH_JONES&wikiPageId=" + household,
                "/qapps/HomeComms/Boards/Board?wikiPageId=" + board + "&householdPartyId=MAH_JONES"
            ]
            !isInstalled || atHome.flat().join() === [notes, plan, notes, plan].join()
            // a page that everybody here may read, whose app is a business's
            !isInstalled || atWork[0] === null
            !isInstalled || atWork[1] === "/qapps/Commons/Knowledge?wikiPageId=" + open
        }
    }
)

feature("a room of a household is not offered to the town, whoever asks, nor taken", {
    when() {
        if (!isInstalled) return {}
        const houseRoomId = rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})[0].chatRoomId
        const store = chatRoomId =>
            request("BOB", () => {
                ec.artifactExecution.disableAuthz()
                try {
                    service(MEETINGS + "store#MeetingRoom", {chatRoomId, placeId: "barn"})
                    return failed() || "stored"
                } catch (error) {
                    return failed() || String(error.message)
                } finally {
                    ec.artifactExecution.enableAuthz()
                }
            })
        const offered = request("BOB", () => {
            ec.artifactExecution.disableAuthz()
            try {
                return Array.from(service(MEETINGS + "get#MeetingRooms", {}).rooms, ({chatRoomId}) => chatRoomId)
            } finally {
                ec.artifactExecution.enableAuthz()
            }
        })
        const isIn = !!rows("moqui.chat.ChatRoomMember", {chatRoomId: houseRoomId, userId: id("BOB"), leftDate: null}).length
        const answers = [id("FAMILY"), houseRoomId, id("OFFICE")].map(store)
        system(() => ec.entity.find(ROOM).condition({placeId: "barn"}).deleteAll())
        return {offered: offered.filter(chatRoomId => chatRoomId === houseRoomId || /^MAH/.test(chatRoomId)), isIn, answers}
    },
    then({offered, isIn, answers}) {
        !isInstalled || isIn
        !isInstalled || offered.join() === "MAH_OFFICE"
        !isInstalled || answers.map(text => (/that you are in/.test(text) ? "refused" : text)).join() === "refused,refused,stored"
    }
})
