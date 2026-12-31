// The village on the server: who may enter it (script/Entry.js), which doors are open (script/Doors.js, Town.js), what its
// directory says of them, and what a person sets. The readings of an app are WorldSources' and Baskets'.
const {review} = ec.resource.script("component://framework/test/TransitionReader.js")
const town = ec.resource.script("component://mr-three/script/Town.js")
const {atHome} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const STAFF = "warehouse.receive",
    STAFF_ID = "BOSS_WH_RECEIVE",
    PUBLIC_ID = "THREE_TEST_PUBLIC",
    VILLAGE = "component://mr-three/screen/village.xml"

const since = (entity, fields) =>
    ec.entity
        .makeValue("moqui.security." + entity)
        .setAll({...fields, fromDate: ec.user.nowTimestamp})
        .setSequencedIdPrimary()
        .create()
/** A membership as a row alone: Mantle's rule of whose account may be from outside refuses one to staff, and the village is to refuse who has one all the same. */
function membership(userId, userGroupId) {
    const wasOff = ec.artifactExecution.disableEntityEca()
    try {
        return since("UserGroupMember", {userGroupId, userId})
    } finally {
        if (!wasOff) ec.artifactExecution.enableEntityEca()
    }
}
// runs with one permission more for the staff account, from a group that has nothing else
function holding(userPermissionId, run) {
    const userGroupId = "THREE_TEST_" + userPermissionId
    const made = [
        ec.entity.makeValue("moqui.security.UserGroup").set("userGroupId", userGroupId).create(),
        since("UserGroupPermission", {userGroupId, userPermissionId}),
        membership(STAFF_ID, userGroupId)
    ]
    try {
        return run()
    } finally {
        made.reverse().forEach(value => value.delete())
    }
}
// a request of a user, under that user's own grants
function as(username, run) {
    const artifacts = ec.artifactExecution
    if (!ec.user.internalLoginUser(username)) throw new Error("Unable to sign in as " + username)
    artifacts.enableAuthz()
    try {
        return run()
    } finally {
        artifacts.disableAuthz()
        ec.message.clearErrors()
        ec.user.internalLoginUser("john.doe")
    }
}
const ask = (path, parameters = {}, method = null) =>
    screenTest("apps/village").renderMode("tui").render(path, parameters, method)
// how many of the village's screens and transitions are refused for the user's rights (a 403 in a request), and how many are not
function answers() {
    const all = [
        "Map",
        "Directory",
        "Settings",
        "Town",
        "Viewers",
        "Map/town",
        "Map/baskets",
        "Map/street",
        "Town/street",
        "Town/hud",
        "Town/walks",
        "Town/mods",
        "Town/reading",
        "Town/modState"
    ]
        .concat(["SettingsSigns", "SettingsNormals", "SettingsNormals/scopeOptions", "SettingsMods"])
        .map(path => ask(path))
        .concat(["Room", "Town/room", "Town/zones", "Town/state"].map(path => ask(path, {house: "counting"})))
        .concat(
            ask("Settings/saveHud", {townNames: "app", townHud: "off", townClear: "0", townMapSize: "small"}, "post"),
            ask("Settings/saveTown", {townDoor: "room"}, "post"),
            ask("Settings/saveStart", {startHere: "Y"}, "post"),
            ask("Settings/savePeople", {townSeen: "all"}, "post"),
            ask("Town/seen", {shown: "all"}, "post"),
            ask("Settings/saveFigure", {lookHow: "chance"}, "post"),
            ask("act", {act: "none", house: "mending"}, "post"),
            ask("Settings/saveLook", {townLook: "millrace"}, "post"),
            ask("Town/look", {theme: "millrace"}, "post"),
            ask("Town/modState", {mod: "none", scope: "user", key: "a", value: "1"}, "post"),
            ask("Town/pin", {entity: "none", id: "none"}, "post"),
            ...[
                "SettingsSigns/storeSign",
                "SettingsSigns/endSign",
                "SettingsNormals/storeNormal",
                "SettingsNormals/deleteNormal",
                "SettingsMods/storeMod",
                "SettingsMods/giveUpLot",
                "SettingsMods/storeSettings",
                "SettingsMods/storeLookSetting"
            ].map(path => ask(path, {}, "post"))
        )
    const refused = all.filter(({errorMessages}) => /is not authorized for/.test(errorMessages.join()))
    return {refused: refused.length, others: all.length - refused.length}
}
function inMenu() {
    const [apps] = screenTest().render("menuData/apps/AppList").jsonObject
    return apps.subscreens.some(({name}) => name === "village")
}
const townOf = () => ask("Map/town").jsonObject
// what the village's own services say, called as its screens call them but past the root's check
function served() {
    const artifacts = ec.artifactExecution
    artifacts.push(VILLAGE, "AT_XML_SCREEN", "AUTHZA_VIEW", true)
    try {
        return [
            "SpaceServices.get#Baskets",
            "SpaceServices.get#SpaceState",
            "SpaceServices.do#Act",
            "StreetServices.get#StreetState",
            "TrackerServices.get#HudState",
            "TrackerServices.store#Pin",
            "PresenceServices.store#Presence",
            "ModServices.get#Reading",
            "ModServices.store#Look",
            "ModServices.store#OwnMods"
        ].map(name => {
            ec.service
                .sync()
                .name("ironstone.three." + name)
                .parameters({
                    room: "counting",
                    act: "none",
                    house: "mending",
                    entity: "none",
                    id: "none",
                    worldId: "millrace",
                    source: "none"
                })
                .call()
            const said = ec.message.getErrorsString()
            ec.message.clearErrors()
            return said.trim()
        })
    } finally {
        artifacts.pop()
    }
}
// the calling screen's sri as Doors asks it: the user's apps, and the others with authorization off
const sriOf = (open, others = [], hidden = []) => ({
    getMenuItems: (path, hiddenToo) =>
        [...open, ...(ec.artifactExecution.authzDisabled() ? others : []), ...(hiddenToo ? hidden : [])].map(name => ({
            name,
            title: name,
            location: name === "village" ? VILLAGE : null,
            // as an app of one organization of several takes one (Commons), and a page that is of one record (Record)
            hasParameters: ["Commons", "Record"].includes(name),
            hasRequiredParameters: name === "Record"
        }))
})
// with authorization on, as a screen runs
function checked(run) {
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } finally {
        ec.artifactExecution.disableAuthz()
    }
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
    },
    // the specs share a database, and another asks as the same person without the grant
    cleanupSpec() {
        ec.artifactExecution.disableAuthz()
        const drop = (entity, where) => ec.entity.find(entity).condition(where).deleteAll()
        drop("moqui.security.UserGroupMember", {userGroupId: "THREE_WORLD_USERS", userId: STAFF_ID})
        drop("moqui.security.UserGroupMember", {userId: PUBLIC_ID})
        drop("moqui.security.UserAccount", {userId: PUBLIC_ID})
    }
})

feature("the App List has the village at the end of BOSS's apps, and by itself for who has none of them", {
    when() {
        const userId = "THREE_TEST_LIST"
        // an account of Joe Developer's, who works here, with the village alone
        const made = [ec.entity.makeValue("moqui.security.UserAccount").setAll({userId, username: userId, partyId: "ORG_ZIZI_JD"}).create()]
        // the headings and apps in their order, without those of no suite
        const listed = () => {
            const {output} = screenTest().renderMode("tui").render("apps/AppList", {lastStandalone: "true"})
            const texts = Array.from(output.matchAll(/"text" ?: ?"([^"]*)"/g), ([, text]) => text)
            return texts.slice(0, texts.findIndex(text => /^(Other Applications|You are using)/.test(text)))
        }
        try {
            made.push(membership(userId, "THREE_WORLD_USERS"), membership(STAFF_ID, "THREE_WORLD_USERS"))
            return {alone: as(userId, listed), staff: as(STAFF, listed)}
        } finally {
            made.reverse().forEach(value => value.delete())
        }
    },
    then({alone, staff}) {
        staff.includes("Warehouse") == true
        staff.slice(-1) == ["Village (3D)"]
        staff.includes("IronStone THREE") == false
        alone == ["IronStone THREE", "Village (3D)"]
    }
})

feature("a user without the grant finds no village: no tile, no script and no answer from any of its screens", {
    when() {
        const settings = () =>
            ec.service.sync().name("org.moqui.monitor.MonitorServices.get#BrowserSettings").disableAuthz().call()
        return as(STAFF, () => ({
            menu: inMenu(),
            page: screenTest().render("qapps").output,
            answers: answers(),
            unreported: Array.from(settings().privatePaths, String)
        }))
    },
    then({menu, page, answers, unreported}) {
        menu == false
        // the script every signed-in user has, and not the village's
        page.includes("/threestatic/js/three-view.js")
        page.includes('"world":false')
        !page.includes("three-boot.js")
        assert.deepEqual(answers, {refused: 41, others: 0})
        // nobody's browser reports what they do in the village or at a meeting (MoquiConf.xml, private-path)
        unreported.filter(path => ["/apps/village", "/apps/venue", "/threestatic"].includes(path)).length == 3
    }
})

feature(
    "staff with the grant enter; someone from outside, guarded, of no organization or only of a household does not, though they have it",
    {
        when() {
            membership(STAFF_ID, "THREE_WORLD_USERS")
            const staff = as(STAFF, () => ({menu: inMenu(), town: !!townOf()}))
            // the same person, marked as a client's contact is
            const outside = membership(STAFF_ID, "BOSS_PROJECT_CLIENT")
            const external = as(STAFF, () => ({menu: inMenu(), answers: answers(), served: served()}))
            outside.delete()
            // any mark is enough, that of a child who works here too
            const {mayEnter} = ec.resource.script("component://mr-three/script/Entry.js")
            const marked = ["EXTERNAL_USER", "PROJECT_CLIENT", "GUARDED_ACCOUNT"].map(mark =>
                holding(mark, () => as(STAFF, mayEnter))
            )
            // an account as the public site makes one
            ec.entity
                .makeValue("moqui.security.UserAccount")
                .setAll({userId: PUBLIC_ID, username: "three.public", userFullName: "Public Account"})
                .create()
            membership(PUBLIC_ID, "BOSS_USERS")
            membership(PUBLIC_ID, "THREE_WORLD_USERS")
            // one address of all, as each asks the same of who is there (Entry.js)
            const alone = as("three.public", () => ({menu: inMenu(), may: mayEnter(), map: ask("Map/town").errorMessages.length}))
            // who has a household here and no work: in a request of the household too, in which somebody of the staff is what they are
            const {KEY} = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
            const householdPartyId = atHome("THREE_TEST_HOME")
            const granted = membership("THREE_TEST_HOME", "THREE_WORLD_USERS")
            const enters = username =>
                [null, householdPartyId].map(id =>
                    as(username, () => {
                        if (id) ec.user.context[KEY] = {userId: ec.user.userId, householdPartyId: id, memberKind: "HmkMember"}
                        try {
                            return mayEnter()
                        } finally {
                            ec.user.context.remove(KEY)
                        }
                    })
                )
            const home = {one: enters("THREE_TEST_HOME"), staff: enters(STAFF)}
            granted.delete()
            return {staff, external, marked, alone, home, unmarked: as(STAFF, mayEnter)}
        },
        then({staff, external, marked, alone, home, unmarked}) {
            assert.deepEqual(staff, {menu: true, town: true})
            const no = "You may not enter the village"
            assert.deepEqual(external, {menu: false, answers: {refused: 41, others: 0}, served: Array(10).fill(no)})
            assert.deepEqual(marked, [false, false, false])
            assert.deepEqual(home, {one: [false, false], staff: [true, true]})
            unmarked == true
            assert.deepEqual(alone, {menu: false, may: false, map: 1})
        }
    }
)

feature("a house is open, shuttered or a garden as its app is to the user, and a shut one says nothing more", {
    when() {
        // a value that is not one of the two hides as well
        const {shown, hidden, room} = as(STAFF, () => ({
            shown: townOf(),
            ...withConf("three@locked-doors", "hidden", () => ({
                hidden: townOf(),
                room: ask("Town/room", {house: "counting"}).output
            }))
        }))
        const of = (view, id) => view.houses.find(house => house.id === id)
        const lot = hidden.layout.houses.find(({id}) => id === "counting")
        return {shown, of, hidden, lot, room}
    },
    then({shown, of, hidden, lot, room}) {
        assert.deepEqual(of(shown, "barn"), {
            id: "barn",
            number: 12,
            title: "Receiving barn",
            district: "water",
            door: "open",
            appTitle: "Warehouse",
            path: "Warehouse",
            room: "whole"
        })
        // nothing of why it is shut or who could open it: these fields and no other
        assert.deepEqual(of(shown, "counting"), {
            id: "counting",
            number: 6,
            title: "Counting house",
            district: "market",
            door: "shuttered",
            appTitle: "Accounting",
            room: "front"
        })
        assert.deepEqual(of(shown, "gatehouse"), {
            id: "gatehouse",
            number: 1,
            title: "Gatehouse",
            district: "square",
            door: "none"
        })
        assert.deepEqual(of(hidden, "counting"), {id: "counting", number: 6, district: "market", door: "garden"})
        // nor has a garden a room, not even its front
        room.includes("There is no room here")
        of(hidden, "barn").door == "open"
        // nor does the plan sent with it say what could have stood there
        !["title", "app", "emblem", "landmark", "build"].some(name => name in lot)
    }
})

feature("an app that the installation hides, one that is not there and one that opens only for a record are gardens", {
    when() {
        const {apps, door} = ec.resource.script("component://mr-three/script/Doors.js")
        const {found, checksAgain} = checked(() => ({
            found: apps(sriOf(["Commons", "Record"], ["Admin"], ["Sales"])),
            checksAgain: !ec.artifactExecution.authzDisabled()
        }))
        return {
            checksAgain,
            doors: ["Commons", "Admin", "Sales", "NotInstalled", "Record", null].map(name => door(name, found).door)
        }
    },
    then({checksAgain, doors}) {
        checksAgain == true
        assert.deepEqual(doors, ["open", "shuttered", "garden", "garden", "garden", "none"])
    }
})

feature("the directory lists the houses with what waits, and finds them by either name", {
    when() {
        const {rows} = ec.resource.script("component://mr-three/script/Directory.js")
        const parcel = {label: "Picklists", note: "Ziret", path: "Warehouse/Picking/Picklists", parameters: {facilityId: "Z"}}
        const sling = [
            {...parcel, state: "ok", value: 1300, late: 2},
            {...parcel, state: "failed"},
            {...parcel, state: "missing", note: "Choose a facility", path: "Warehouse/Home"},
            {...parcel, state: "missing", note: "Choose a facility", path: "Warehouse/Home"}
        ]
        const baskets = [
            {house: "barn", state: "ok", parcels: sling},
            {house: "counting", state: "zero", parcels: [{...parcel, state: "zero", value: 0}]}
        ]
        const sri = sriOf(
            ["Warehouse", "Accounting", "marble", "maps"],
            ["Sales", "system", "tools"],
            ["Marketing", "Manufacturing"]
        )
        const street = {
            handoffs: [{way: "improvement", stop: 4, house: "barn", text: "3 purchases are due", note: "Ziret", path: "Receipts", parameters: {a: "1"}}, {way: "gone", stop: 0, text: "2 bills"}],
            jobs: {lists: [{title: "Cases", count: 1204}, {title: "Orders", state: "failed"}], slips: [{title: "No water", late: true}], more: 1203},
            day: {holiday: {title: "Fair"}, events: []},
            terrace: {organization: {text: "You work in Ziret"}, month: null, checks: null},
            signs: []
        } // prettier-ignore
        const finds = [{street}, {waiting: true}, {text: "COUNTING hoüse"}, {text: "warehouse"}, {text: "winding"}]
        const [all, ...found] = checked(() => finds.map(find => rows(sri, baskets, find)))
        // one house of the works is open, Maps is not, and the person has houses named by their trade
        ec.user.setPreference("THREE_NAMES", "trade")
        const other = checked(() => rows(sriOf(["Warehouse", "system", "village"], ["tools"]), baskets, {}))
        return {
            found: found.map(({houses}) => houses.map(({houseName}) => houseName).join()),
            works: found[3].houses[0],
            last: all.houses[all.houses.length - 1].houseId,
            others: all.others.map(({path}) => path).join(),
            stops: all.stops.map(one =>
                [one.pathTitle, one.stopNumber, one.stopHouse, one.stopPath || one.stopDoorText].join(" / ")
            ),
            walks: all.walks.map(({joins}) => joins),
            same: found[0].stops.length,
            waiting: all.stops.flatMap(({pathTitle, stopNumber, stopWaits}) =>
                stopWaits.map(one => [pathTitle, stopNumber, one])
            ),
            street: all.street.map(({title, lines}) => [
                title,
                ...lines.map(({text, note}) => [text, note].filter(Boolean).join(" / "))
            ]),
            without: found[0].street.length,
            other: {
                barn: other.houses.find(({houseId}) => houseId === "barn").houseName,
                works: other.houses.filter(({houseDistrict}) => houseDistrict === "The Works").map(({houseDoor}) => houseDoor),
                others: other.others.length
            },
            of: id => all.houses.find(({houseId}) => houseId === id)
        }
    },
    then({found, works, last, others, stops, walks, same, waiting, street, without, other, of}) {
        assert.deepEqual(of("barn").houseParcels, [
            {
                text: "Picklists: 1,300 (2 late)",
                note: "Ziret",
                path: "Warehouse/Picking/Picklists",
                parameters: {facilityId: "Z"}
            },
            {text: "Picklists: Reading unavailable", note: "Ziret", path: null, parameters: {}},
            {text: "Choose a facility", note: "", path: "Warehouse/Home", parameters: {}}
        ])
        // a garden is not in the list, not even as one
        of("printyard") == null
        // a list with nothing in it has no line of its own
        of("counting").houseWaitsNone == true
        of("counting").houseParcels.length == 0
        // no house of the works is open: one line for them all, found by any of their names
        assert.deepEqual(found, [
            "Receiving barn · Warehouse",
            "Counting house · Accounting",
            "Receiving barn · Warehouse",
            "The Works"
        ])
        assert.match(works.houseNumber, /^19–2\d$/)
        works.houseDoor == "shuttered"
        assert.deepEqual([works, of("bargain")].map(({houseDoorText}) => houseDoorText), ["Not open to you", "Its front is open to you"]) // prettier-ignore
        last == "works"
        others == "maps,marble"
        // a garden is no stop of a path, nor is a house behind the gates of the works when they are shut; any other shut house is a stop.
        // A search leaves them alone
        assert.deepEqual(stops, [
            "Procurement / 1 / Pattern store · Products / Not open to you",
            "Procurement / 2 / Factors’ scales · Purchasing / Its front is open to you",
            "Procurement / 3 / Receiving barn · Warehouse / Warehouse",
            "Procurement / 4 / Counting house · Accounting / Accounting",
            "Improvement / 1 / Proof yard · Projects / Its front is open to you",
            "Improvement / 2 / Receiving barn · Warehouse / Warehouse",
            "Improvement / 3 / Repair shed · Maintenance / Not open to you",
            "Distribution / 1 / Market hall · Commerce / Its front is open to you",
            "Distribution / 2 / Bargain hall · Sales / Its front is open to you",
            "Distribution / 3 / Receiving barn · Warehouse / Warehouse",
            "Distribution / 4 / Counting house · Accounting / Accounting",
            "Distribution / 5 / Mending porch · CustomerService / Its front is open to you"
        ])
        // what is on a handcart is said at the stop of its path, which here is one with the stop before the mill that is not there; that of a
        // path that is not there is said by itself, and then the rest of the street. A list with nothing to say is not there
        assert.deepEqual(waiting, [
            ["Improvement", "2", {text: "3 purchases are due", note: "Ziret", path: "Receipts", parameters: {a: "1"}}]
        ])
        assert.deepEqual(street, [
            ["Handcarts", "2 bills"],
            ["Job board", "Cases: 1,204", "Orders: Reading unavailable", "No water / late", "and 1,203 more"],
            ["Today", "Your holiday: Fair"],
            ["Ridge terrace", "You work in Ziret"]
        ])
        without == 0
        assert.deepEqual(walks, ["Procurement, Improvement, Distribution"])
        same == 12
        other.barn == "Receiving barn"
        other.works.length > 1
        other.works[0] == "open"
        other.others == 0
    },
    cleanup() {
        ec.user.setPreference("THREE_NAMES", null)
    }
})

feature("in the terminal each line of what waits is a link or a text of the cell itself, all that it draws of one", {
    when() {
        // one who may use agents too
        const groups = ["BOSS_WAREHOUSE_PICK", "AGENT_MCP_USERS"].map(group => membership(STAFF_ID, group)),
            {jsonObject} = as(STAFF, () => ask("Directory", {townWalk: "distribution"}))
        groups.forEach(group => group.delete())
        const {rows} = jsonObject.c.find(({id}) => id === "TownHouses"),
            [barn] = rows.map(({cells}) => cells).filter(([number]) => number === "12"),
            named = (node, id) => (node && typeof node === "object" ? (node.id === id ? node : Object.values(node).map(one => named(one, id)).find(Boolean)) : null), // prettier-ignore
            stops = named(jsonObject, "TownPathStops").rows.map(({cells}) => cells),
            cast = named(jsonObject, "TownAsk").rows.map(({cells: [who, where, link]}) => [
                who,
                where.text || where,
                link.text,
                link.url
            ])
        return {
            waits: barn[4],
            stops,
            cast,
            said: JSON.stringify(jsonObject),
            kinds: new Set(rows.flatMap(({cells}) => cells.flat().map(part => part.t || "string")))
        }
    },
    then({waits, stops, cast, said, kinds}) {
        // no facility is chosen yet, and the link leads to where it is
        waits.t == "link"
        waits.text == "Choose a facility"
        waits.url == "/apps/Warehouse/Home"
        !kinds.has("container")
        // the paths of the business, with every house of theirs that one can walk to, whoever may open it
        stops.length == 15
        assert.deepEqual([stops[2][0], stops[2][1], stops[2][2].url], ["Procurement", "3", "/apps/Warehouse/Home"])
        JSON.stringify(stops[3]).includes("Its front is open to you")
        // what is on the handcart of the stop is a link of the cell itself too, and a stop without one has none
        JSON.stringify(stops[2][4]).includes("/apps/Warehouse/Home")
        !JSON.stringify(stops[2][4]).includes("container")
        !stops[0][4]
        // whom of the cast they can ask, where each stands, and the link that the terminal takes for Assist
        const asked = "/apps/village/Directory?townWalk=distribution&assistAgent=three-"
        assert.deepEqual(cast, [
            ["Brass Swallow", "At the map table by the gate", "Ask Brass Swallow", asked + "swallow"],
            ["Hai Ikthiss", "At the reading desk by the Forum steps", "Ask Hai Ikthiss", asked + "hai-ikthiss"],
            ["Tallystick", "Receiving barn · Warehouse, Receiving stand", "Ask Tallystick", asked + "tallystick"]
        ])
        said.includes("Ridge terrace")
        said.includes("Full walk: Procurement, Improvement, Distribution, one after the other.")
        // where the town's own link to them leads (Town.qvue, stopsHref)
        said.includes('"TownPathsTitle"')
        // their own day above it, where they work with the way to choose, and a walk that is read here with the stops that are not theirs
        for (const text of [
            "Your day",
            "Your organizations (2)",
            "No facility is chosen",
            "Choose one",
            "/apps/Warehouse/Home",
            "Guided walks",
            "Tell customers what is new",
            "/apps/Warehouse/Picking/Picklists"
        ])
            assert.ok(said.includes(text), text)
    }
})

const LOOK = {body: "coat", coat: "ochre", skin: "tone4", hair: "gray", hat: "straw", cloak: "none"},
    fieldsOf = look =>
        Object.fromEntries(Object.entries(look).map(([part, id]) => ["look" + part[0].toUpperCase() + part.slice(1), id]))
feature(
    "a person starts in the village or not, and has its houses' names and its town their way; the start app alone is touched",
    {
        when() {
            const preference = name => ec.user.getPreference(name) || ""
            return as(STAFF, () => {
                const save = (name, parameters) => ask("Settings/" + name, parameters, "post").errorMessages.length,
                    hud = {townNames: "trade", townHud: "minimal", townClear: "0", townMapSize: "large", townTurns: "Y"}
                ec.user.setPreference("SHELL_DENSITY", "compact")
                const before = town.choices(),
                    errors = [save("saveStart", {startHere: "Y"}), save("saveHud", hud)],
                    here = [preference("SHELL_START_APP"), preference("SHELL_DENSITY"), town.names()]
                save("saveStart", {})
                const back = preference("SHELL_START_APP")
                errors.push(save("saveTown", {townStill: "Y", townDoor: "room", townSound: "Y"}))
                errors.push(save("saveFigure", {lookHow: "own", ...fieldsOf(LOOK)}))
                // the browser may write any text here; one that is no choice is as none
                ec.user.setPreference("THREE_VIEW", "../Admin")
                ec.user.setPreference("THREE_TOUR", "distribution ../Admin")
                ec.user.setPreference("THREE_PATHS", "distribution,../Admin,procurement" + ",distribution".repeat(9))
                const chosen = [before, town.choices()]
                // the village's own address opens the page of the two that a person was on last
                const opens = view => {
                    ec.user.setPreference("THREE_VIEW", view)
                    return screenTest().render("menuData/apps/village").jsonObject.pop().name
                }
                const opened = [opens("../Admin"), opens("town")]
                // another app, chosen elsewhere, stays
                ec.user.setPreference("SHELL_START_APP", "Commons")
                save("saveStart", {})
                const refused = [
                    ...[{townNames: "none"}, {townHud: "none"}, {townClear: "31"}, {townMapSize: "1px"}].map(other =>
                        save("saveHud", {...hud, ...other})
                    ),
                    save("saveFigure", {lookHow: "own", ...fieldsOf({...LOOK, hat: "crown"})})
                ]
                // written past the form: one id that is none of those there are, and the whole look is as none
                const kept = preference("THREE_FIGURE")
                ec.user.setPreference("THREE_FIGURE", JSON.stringify({...LOOK, body: "Ann from Sales"}))
                const forged = town.choices().figure
                save("saveFigure", {lookHow: "chance", ...fieldsOf(LOOK)})
                return {errors, here, back, chosen, opened, other: preference("SHELL_START_APP"), refused, looks: [kept, forged, preference("THREE_FIGURE")]} // prettier-ignore
            })
        },
        then({errors, here, back, chosen, opened, other, refused, looks}) {
            assert.deepEqual(errors, [0, 0, 0, 0])
            assert.deepEqual(here, ["village", "compact", "trade"])
            back == ""
            const {chance} = chosen[0].figure
            chance.length == 12
            assert.deepEqual(chosen, [
                {
                    view: "map",
                    hud: "full",
                    still: false,
                    walk: false,
                    turns: false,
                    clear: 30,
                    mapSize: "medium",
                    door: "app",
                    sound: false,
                    tour: "",
                    shown: "",
                    // random text, by which they look the same until they are away for long
                    figure: {chance},
                    paths: []
                },
                {
                    view: "map",
                    hud: "minimal",
                    still: true,
                    walk: false,
                    turns: true,
                    clear: 0,
                    mapSize: "large",
                    door: "room",
                    sound: true,
                    // a walk and the number of a stop, and nothing else
                    tour: "",
                    shown: "",
                    // the ids of a look, all of them of those there are
                    figure: LOOK,
                    paths: ["procurement", "distribution"]
                }
            ])
            assert.deepEqual(opened, ["Map", "Town"])
            other == "Commons"
            assert.deepEqual(refused, [1, 1, 1, 1, 1])
            assert.deepEqual(looks, [JSON.stringify(LOOK), {chance}, ""])
        },
        cleanup() {
            const names = [
                "SHELL_START_APP",
                "SHELL_DENSITY",
                "NAMES",
                "VIEW",
                "HUD",
                "STILL",
                "WALK",
                "MAP_ROTATE",
                "DOOR",
                "PATHS",
                "SOUND",
                "TOUR",
                "FIGURE"
            ]
            as(STAFF, () => names.forEach(name => ec.user.setPreference(name.startsWith("SHELL") ? name : "THREE_" + name, null)))
        }
    }
)

feature("the palette finds each app of BOSS by the name of its house, as the layout writes it", {
    when() {
        const text = ec.resource.getLocationText("component://mr-three/screen/village.xml")
        const actions = Array.from(text.matchAll(/<palette-action label="([^"]*)" icon="[^"]*" screen="([^"]*)"/g))
        const isBoss = ({app}) => app && ec.resource.getLocationReference(`component://mr-boss/screen/${app}.xml`).exists
        return {
            found: actions.map(([, label, app]) => `${label} ${app}`),
            wanted: Array.from(town.layout().houses)
                .filter(isBoss)
                .map(({title, app}) => `${title} ${app}`)
        }
    },
    then({found, wanted}) {
        found.length == 16
        assert.deepEqual(found, wanted)
    }
})

feature("v5.0.0-3.5.3 and v5.0.0-4.1.4: each transition declares its method and a GET writes nothing", {
    when() {
        // the user's organizations, put in the request's user context; and the acts an app declares, which no transition of its own
        // calls: world-act runs one only as a change (Acts.spec), and the village's own transition for them is a POST
        const acts = [
            "take#Case",
            "giveBack#Case",
            "take#WorkOrder",
            "record#Punch",
            "start#Timer",
            "stop#Timer",
            "discard#Timer"
        ]
        return review(["mr-three/screen", "mr-three/screen-extend", "mr-three/template"], {}, [
            "setup#UserOrganizationInfo",
            ...acts
        ])
    },
    then({count, undeclared, unreviewed}) {
        count > 5
        undeclared.join("\n") == ""
        unreviewed.join("\n") == ""
    }
})
