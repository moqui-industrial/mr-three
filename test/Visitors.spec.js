// A visitor from outside in the village: who is one (script/Entry.js), what of its screens is open to them, what they are told of the town and
// of a room, how they are in a place, and by what name. What the framework makes of the answer of a place is its own test
// (notws/room_tests.rs), what the counters read is Counters.spec's, and every page, transition and service asked by request, with the pages
// drawn, is the acceptance spec VisitorAccess'.
// Run: ./moq test mr-three --spec Visitors
const {GROUP, OPEN, CLOSED, pathsOf, visitor, join, publish, unpublish, articles, asVisitor} = ec.resource.script("component://mr-three/test/VisitorLib.js"), // prettier-ignore
    {call, atHome} = ec.resource.script("component://mr-three/test/BasketsLib.js"),
    entry = ec.resource.script("component://mr-three/script/Entry.js"),
    directory = ec.resource.script("component://mr-three/script/Directory.js"),
    town = ec.resource.script("component://mr-three/script/Town.js")
const ONE = "ann.visitor",
    SCREEN = "component://mr-three/screen/village",
    ADMIT = "ironstone.three.PresenceServices.admit#Person",
    STORE = "ironstone.three.PresenceServices.store#Presence",
    PREFERENCE = "moqui.security.UserPreference",
    NOTICE = "Whoever works here can see you from behind the glass."
let one = null
const make = (entity, fields) => ec.entity.makeValue(entity).setAll(fields).setSequencedIdPrimary().create()
const find = (entity, fields) => ec.entity.find(entity).condition(fields)
const ask = (path, parameters = {}, method = null) =>
    screenTest("apps/village").renderMode("tui").render(path, parameters, method)
/** Runs with a group more for that account, which has those permissions alone. */
function holding(permissions, run) {
    const userGroupId = "THREE_TEST_" + permissions.join("_").slice(0, 28),
        rows = [
            ec.entity.makeValue("moqui.security.UserGroup").set("userGroupId", userGroupId).create(),
            ...permissions.map(userPermissionId =>
                make("moqui.security.UserGroupPermission", {userGroupId, userPermissionId, fromDate: ec.user.nowTimestamp})
            ),
            join(one.userId, userGroupId)
        ]
    try {
        return run()
    } finally {
        rows.reverse().forEach(row => row.delete())
    }
}
/** Runs while the fields of a row are others. */
function having(entity, key, fields, run) {
    const was = find(entity, key).one(),
        before = Object.fromEntries(Object.keys(fields).map(name => [name, was[name]]))
    was.setAll(fields).update()
    try {
        return run()
    } finally {
        find(entity, key).one().setAll(before).update()
    }
}
/** Runs while there is a row more. */
function withRow(entity, fields, run) {
    const row = make(entity, fields)
    try {
        return run()
    } finally {
        row.delete()
    }
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        one = visitor(ONE)
        publish()
    },
    cleanupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        unpublish()
    }
})

feature("a visitor is a customer with an account of their own and a verified address, and nobody who is anything else here", {
    when() {
        const {userId, partyId} = one,
            fromDate = ec.user.nowTimestamp,
            // how it is with somebody by a change
            is = (username = ONE) => asVisitor(username, () => entry.mayVisit()),
            member = find("moqui.security.UserGroupMember", {userId, userGroupId: GROUP}).one(),
            related = relationshipTypeEnumId => ({relationshipTypeEnumId, fromPartyId: partyId, toPartyId: "ORG_ZIZI_RETAIL", toRoleTypeId: "OrgInternal", fromDate}) // prettier-ignore
        const plain = asVisitor(ONE, () => [entry.mayVisit(), entry.mayCome(), entry.mayEnter()].join())
        const marked = ["PROJECT_CLIENT", "GUARDED_ACCOUNT", "THREE_WORLD_ENTER"].filter(id => holding([id], is))
        const works = ["PrtRepresentative", "PrtEmployee"].filter(type => withRow("mantle.party.PartyRelationship", related(type), is))
        const address = [
            having("moqui.security.public.VerifiedAddress", {userId}, {verifiedDate: null}, is),
            having("moqui.security.UserAccount", {userId}, {emailAddress: "another@visitor.example"}, is)
        ]
        const organizationPartyId = atHome("THREE_VISIT_HOME"),
            // a member is out by that alone, also where the groups that came with it are not known as a household's
            byPlace = () => withConf("mantle@household-account-groups", "", () => is()),
            household = [
                withRow("mantle.party.HouseholdMember", {organizationPartyId, partyId, memberKindEnumId: "HmkGuest", fromDate}, byPlace),
                withConf("mantle@household-account-groups", GROUP, () => is())
            ]
        // the group alone is not enough, and neither is one half of it
        member.delete()
        const halves = [["THREE_WORLD_VISIT"], ["EXTERNAL_USER"]].filter(some => holding(some, is)),
            both = holding(["THREE_WORLD_VISIT", "EXTERNAL_USER"], is)
        // an administrator whose group may not enter the village here, with an account of no party
        visitor("bare.visitor", {party: false})
        visitor("open.visitor", {party: false, verified: false})
        const bare = ["bare.visitor", "open.visitor"].map(is),
            administrator = having("moqui.security.UserGroupPermission", {userGroupPermissionId: "THREE_UGP_ADMIN_ENTER"}, {thruDate: fromDate}, () =>
                withRow("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: "THREE_BARE_VISITOR", fromDate}, () => is("bare.visitor"))
            )
        // nothing says where somebody without a party works, so another group's member is no customer
        bare.push(withRow("moqui.security.UserGroupMember", {userGroupId: "BOSS_ACCOUNTING", userId: "THREE_BARE_VISITOR", fromDate}, () => is("bare.visitor")))
        join(userId, GROUP)
        return {plain, marked, works, address, household, halves, both, bare, administrator, after: is()}
    },
    then({plain, marked, works, address, household, halves, both, bare, administrator, after}) {
        plain == "true,true,false"
        assert.deepEqual([marked, works, address, household, halves], [[], [], [false, false], [false, false], []])
        both == true
        assert.deepEqual(bare, [true, false, false])
        administrator == false
        after == true
    }
})

feature("Admin gives the group by its registered row, which says what the village's two groups hold and no more, and a customer given it so is a visitor", {
    when() {
        const groups = ["THREE_WORLD_USERS", GROUP],
            rows = (entity, field, group) => Array.from(find("moqui.security." + entity, {userGroupId: group}).list(), row => row[field]).sort().join(),
            filters = group => {
                const {artifactAuthzId} = find("moqui.security.ArtifactAuthz", {userGroupId: group}).one()
                return Array.from(find("moqui.security.ArtifactAuthzFilter", {artifactAuthzId}).list(), row => row.entityFilterSetId).sort().join()
            }
        const {userId} = visitor("given.visitor", {groups: []}),
            before = asVisitor("given.visitor", () => entry.mayVisit()),
            given = call("org.moqui.admin.AccessServices.store#Membership", {userGroupId: GROUP, userId}),
            {bundle} = call("org.moqui.admin.AccessServices.get#Group", {userGroupId: GROUP})
        return {
            held: groups.map(group => [rows("UserGroupPermission", "userPermissionId", group), rows("ArtifactAuthz", "artifactGroupId", group), filters(group)]),
            listed: groups.map(group => [rows("CapabilityBundlePermission", "userPermissionId", group), rows("CapabilityBundleArtifact", "artifactGroupId", group), rows("CapabilityBundleArtifactFilter", "entityFilterSetId", group)]),
            before,
            given: given.applied,
            after: asVisitor("given.visitor", () => entry.mayVisit()),
            says: `${bundle.description} ${bundle.scopeDependency}`
        }
    },
    then({held, listed, before, given, after, says}) {
        assert.deepEqual(listed, held)
        held[1][0] == "AgentAskOutside,EXTERNAL_USER,SITE_CUSTOMER,THREE_WORLD_VISIT"
        before == false && given == true && after == true
        // the four conditions of the guide
        ["address verified", "nobody who works here", "first and last name", "second factor"].filter(text => !says.includes(text)).join() == ""
    }
})

/** Of those paths what every screen has without saying so. */
const IMPLIED = ["actions", "Directory/actions", "Settings/formSaveFind"]

feature("of the village's pages and transitions those are open to a visitor that are named, by its rows and by its own list, and every other one is refused", {
    when() {
        const files = Array.from(ec.resource.getLocationReference(SCREEN).directoryEntries, ({fileName}) => String(fileName)).filter(name => name.endsWith(".xml")), // prettier-ignore
            pages = ["", ...files.map(name => name.slice(0, -4))],
            fileOf = page => (page ? `${SCREEN}/${page}.xml` : `${SCREEN}.xml`),
            // the one of those that are not declared which takes no GET
            methods = {"Settings/formSaveFind": ["post"]},
            declared = pages.flatMap(page =>
                Array.from(ec.resource.getLocationText(fileOf(page), false).matchAll(/<transition name="([^"]+)"(?: method="(\w+)")?/g), ([, name, method]) => { // prettier-ignore
                    const path = [page, name].filter(Boolean).join("/")
                    ;(methods[path] ||= []).push(method)
                    return path
                })
            ),
            open = [...Object.keys(OPEN), ...pathsOf(OPEN)],
            closed = pathsOf(CLOSED),
            listed = [...open, ...closed]
        const missing = [...new Set([...pages, ...declared])].filter(path => !listed.includes(path)),
            gone = listed.filter(path => ![...pages, ...declared, ...IMPLIED].includes(path))
        // by the rows of the group alone
        const allowed = asVisitor(ONE, () =>
            listed
                .filter(path => !IMPLIED.includes(path))
                .filter(path => {
                    const [page, name] = path.includes("/") || path === "act" ? [path.split("/").slice(0, -1).join("/"), path.split("/").pop()] : [path] // prettier-ignore
                    return ec.artifactExecution.isPermitted(name ? `${fileOf(page)}/${name}` : fileOf(page), name ? "AT_XML_SCREEN_TRANS" : "AT_XML_SCREEN", "AUTHZA_VIEW") // prettier-ignore
                })
        )
        // and by the list alone, with the grant that staff have
        const staff = make("moqui.security.ArtifactAuthz", {userGroupId: GROUP, artifactGroupId: "THREE_WORLD", authzTypeEnumId: "AUTHZT_ALLOW", authzActionEnumId: "AUTHZA_ALL"}) // prettier-ignore
        const sriOf = (path, more = [], left = more) => {
            const names = path.split("/").filter(Boolean),
                isPage = pages.includes(path),
                to = ["apps", "village", ...names]
            return {getScreenUrlInfo: () => ({fullPathNameList: [...to, ...more], preTransitionPathNameList: isPage ? to : to.slice(0, -1), extraPathNameList: left})} // prettier-ignore
        }
        const byList = asVisitor(ONE, () => {
            const refused = (paths, ...further) => paths.filter(path => {
                try {
                    entry.check(SCREEN + ".xml", sriOf(path, ...further))
                    return false
                } catch (error) {
                    return error.moquiErrorKind === "Unauthorized"
                }
            }) // prettier-ignore
            return {
                shut: refused(open),
                // a further name after one that is open is of something else, as part of the path and as what was left of it
                further: [refused(["Map", "Map/town"], ["x"]), refused(["Map", "Map/town"], [], ["x"])].join(),
                shell: ask("actions").errorMessages.length,
                extra: ["Map/town/x", "actions/x"].filter(path => !/is not authorized for/.test(ask(path).errorMessages.join())),
                through: closed.flatMap(path => (methods[path] || [null]).filter(method => !/is not authorized for/.test(ask(path, {house: "counting"}, method).errorMessages.join())).map(() => path)) // prettier-ignore
            }
        })
        staff.delete()
        return {missing, gone, allowed, open, byList}
    },
    then({missing, gone, allowed, open, byList}) {
        // each is one that nobody has decided about yet
        assert.deepEqual([missing, gone], [[], []])
        assert.deepEqual(allowed.sort(), open.filter(path => path !== "actions").sort())
        assert.deepEqual(byList, {shut: [], further: "Map,Map/town,Map,Map/town", shell: 0, extra: [], through: []})
    }
})

/** A mod without an app that has a house, and another that has a look which says something of the first. */
const FOLDER = "runtime://tmp/VisitorsSpec",
    MODS = {
        "fair-house/mod.json": {mod: "fair-house", title: "Fair house", api: 1, world: "millrace", words: {hey: {spaces: ["street"], seconds: 2}}, houses: [{id: "fairhouse", title: "Fair house", meeting: "Fair table", district: "guild", emblem: "e-fair", build: {walls: "plank"}}]}, // prettier-ignore
        "fair-look/mod.json": {mod: "fair-look", title: "Fair look", api: 1, world: "millrace"},
        "fair-look/theme/fair/theme.json": {
            ...{theme: "fair", title: "Fair", api: 1, roles: {limewash: "#EEEEEE"}},
            words: {"Counting house": "Money house"},
            mods: {"fair-house": {words: {"Mending porch": "Fair porch"}, buildings: {fairhouse: {roof: "flat"}}}}
        }
    }
feature("a visitor is told of the town the fronts with an open counter and no app, path, meeting or mod, whatever else the account may open", {
    when() {
        const turnOn = modId => call("ironstone.three.ModServices.store#Mod", {worldId: "millrace", modId, isOn: true}),
            at = path => ec.resource.getLocationReference(`${FOLDER}/${path}`),
            paths = Object.keys(MODS).map(path => `mod/${path}`)
        for (const [path, json] of Object.entries(MODS)) at(`mod/${path}`).putText(JSON.stringify(json))
        ec.resource.script("component://mr-three/script/Mods.js").look([{component: "fair", root: FOLDER}])
        turnOn("fair-look")
        const shown = () => asVisitor(ONE, () => ask("Map/town").output)
        // an app of the staff in the account, which opens nothing here
        const accounting = ["BOSS_ACCOUNTING", "BOSS_ACCOUNTING_AR"].map(group => join(one.userId, group))
        try {
            const look = asVisitor(ONE, () => ask("Town/look", {theme: "fair"}, "post").jsonObject.theme?.id),
                alone = shown(),
                hidden = withConf("three@locked-doors", "hide", shown)
            turnOn("fair-house")
            const isBuilt = town.layout().houses.some(({id}) => id === "fairhouse"),
                beside = shown(),
                {rooms, state, found, known} = asVisitor(ONE, () => ({
                    // whatever asks for the house by its name
                    known: town.told({}).house("fairhouse"),
                    // by the name that the look has for it, and by the one that it has for it with the mod
                    found: ["money", "fair porch"].map(text => directory.rows(null, null, {text}).houses.map(({houseId}) => houseId).join()), // prettier-ignore
                    rooms: ["counting", "mending", "barn", "guild", "fairhouse", "nowhere"].map(house => ask("Town/room", {house}).output),
                    state: ask("Town/state", {house: "counting", part: "close", organizationPartyId: "BOSS_ACCT_ORG"}).jsonObject
                }))
            return {look, alone, hidden, isBuilt, beside, rooms, state, found, known}
        } finally {
            accounting.forEach(row => row.delete())
            find("ironstone.three.WorldModSetting", {worldId: "millrace"}).deleteAll()
            ec.cache.getCache("mr-three.mods").clear()
            for (const path of [...paths, "mod/fair-look/theme/fair", "mod/fair-look/theme", "mod/fair-look", "mod/fair-house", "mod", ""]) at(path).delete() // prettier-ignore
        }
    },
    then({look, alone, hidden, isBuilt, beside, rooms, state, found, known}) {
        const {houses, layout, visit, mods, asks, mapsPath, otherApps, choices, theme} = JSON.parse(alone),
            of = door => houses.filter(house => house.door === door).map(({id}) => id)
        look == "fair"
        assert.deepEqual([visit, mods, asks, mapsPath, otherApps, layout.paths], [true, [], {}, null, [], []])
        // the seven whose counters the site has a page for
        assert.deepEqual(of("shuttered"), ["markethall", "counting", "bargain", "printyard", "mending", "scales", "proofyard"])
        // the gate and the steps are the town's own and stand for no app
        assert.deepEqual([of("none"), of("open"), of("garden").length], [["gatehouse", "forum"], [], houses.length - 9])
        assert.deepEqual(houses.find(({id}) => id === "counting"), {id: "counting", number: 6, title: "Money house", district: "market", door: "shuttered", room: "front"}) // prettier-ignore
        assert.deepEqual([choices.showsName, choices.recordedName], [false, "Vera Visitor"])
        // of no house what it stands for, and no garden is told of but that it is one
        layout.houses.every(house => !["app", "component", "meeting", "appTitle", "path"].some(name => name in house))
        const told = [...town.layout().houses.flatMap(({app, meeting}) => [app, meeting]), "fair-look"].filter(Boolean)
        assert.deepEqual(told.filter(text => alone.includes(`"${text}"`)), [])
        !/apps\/|procurement/i.test(alone)
        // the same whatever is said of locked doors, and with a mod on or off, also where the look has words and a roof for its house
        hidden == alone
        isBuilt == true
        beside == alone
        !("mods" in theme.data)
        known == null
        assert.deepEqual(found, ["counting", ""])

        const [counting, mending, ...none] = rooms,
            room = JSON.parse(counting)
        assert.deepEqual([room.visit, room.notice, JSON.parse(mending).notice], [true, NOTICE, NOTICE])
        assert.deepEqual([room.index, room.zones, room.bays, "path" in room, "appTitle" in room], [[], {front: true, back: "closed"}, {}, false, false]) // prettier-ignore
        assert.deepEqual(room.stations.map(({id, books, slips, card}) => [id, books.length, slips.length, card.links.length]), [["cashier", 0, 0, 1]]) // prettier-ignore
        room.characters.every(({ask, links}) => ask === null && links.every(({url}) => url))
        !/Accounting|accounting\.|Receivable|Period/.test(counting)
        new Set(none).size == 1
        none[0].includes("There is no room here")
        // no source of the app is asked, whose rights the account has
        assert.deepEqual([state.acts, state.readings.filter(({key}) => !key.startsWith("front.")), state.scope.text], [[], [], null])
        !JSON.stringify(state).includes("Accounting")
    }
})

feature("a visitor is in the street and at an open front, unheard, seen from behind the glass and told nothing of who is there, and in no other place", {
    when() {
        const PLACES = ["street", "counting", "barn", "guild", "nowhere", "meet.THREE_TRAVELLERS"]
        return {answers: asVisitor(ONE, () => PLACES.map(place => call(ADMIT, {place: "three/" + place})))}
    },
    then({answers: [street, counting, ...none]}) {
        const SIGNS = {wave: {to: false}, nod: {to: false}, shrug: {to: false}},
            of = ({chance}, shape) => ({
                ...{admitted: true, shown: false, sees: "shown", figure: {chance}, status: "available", publicName: null},
                ...{saysOnly: true, userIds: false, memberIds: false},
                ...shape
            }),
            {chance} = street.figure
        chance.length == 12
        assert.deepEqual(JSON.parse(JSON.stringify(street)), of(street.figure, {
            bounds: [-50, -64, 62, 56],
            zones: [{id: "street", boxes: [[-50, -64, 62, 56]], sees: "full", enters: true}],
            says: SIGNS
        })) // prettier-ignore
        assert.deepEqual(JSON.parse(JSON.stringify(counting)), of(street.figure, {
            bounds: [0, 0, 16, 15],
            zones: [
                {id: "close", boxes: [[0, 0, 4.6, 3.4]], sees: "none", enters: false},
                {id: "back", boxes: [[0, 0, 16, 11]], sees: "none", enters: false, seen: true},
                {id: "front", boxes: [[0, 11, 16, 15]], sees: "full", enters: true}
            ],
            says: {...SIGNS, bell: {crosses: true, seconds: 10, to: false}}
        })) // prettier-ignore
        // a place that is closed is answered as one that there is not
        none.every(answer => JSON.stringify(answer) === '{"admitted":false,"shown":false}')
    }
})

feature("a visitor is called by the name recorded for them once they say so themselves, and by none before that or without one", {
    when() {
        const {userId, partyId} = one,
            row = {userId, preferenceKey: "THREE_SHOW_NAME"},
            named = () => asVisitor(ONE, () => call(ADMIT, {place: "three/street"}).publicName),
            choose = (showName, username = ONE) =>
                asVisitor(username, () => {
                    try {
                        return call(STORE, {showName}).showsName
                    } catch (error) {
                        return error.message
                    }
                }),
            person = fields => having("mantle.party.Person", {partyId}, fields, () => [choose("Y"), named()])
        // a group's row is nobody's own choice, though the preference is asked for by it
        const group = ec.entity.makeValue("moqui.security.UserGroupPreference").setAll({userGroupId: GROUP, preferenceKey: "THREE_SHOW_NAME", preferenceValue: "Y"}).create(), // prettier-ignore
            unasked = [asVisitor(ONE, () => ec.user.getPreference("THREE_SHOW_NAME")), named()]
        group.delete()
        // the one name that the public site gives the person of an account that joins it
        const half = person({firstName: "Community member", lastName: null}),
            odd = choose("yes"),
            byPage = asVisitor(ONE, () => ask("Settings/saveShowName", {townShowName: "Y"}, "post").errorMessages.length),
            shown = [named(), asVisitor(ONE, () => ask("Town/seen").jsonObject.showsName)],
            // the name is gone from the record and the choice is still there
            lost = having("mantle.party.Person", {partyId}, {firstName: " "}, named),
            off = [choose("N"), named()]
        // whoever may write the row turns it off and not on
        choose("Y")
        const byOther = ["N", "Y"].map(preferenceValue => {
            try {
                find(PREFERENCE, row).one().setAll({preferenceValue}).update()
            } catch (error) {
                ec.message.clearErrors()
            }
            return find(PREFERENCE, row).one().preferenceValue
        })
        return {unasked, half, odd, byPage, shown, lost, off, byOther, staff: choose("Y", "john.doe")}
    },
    then({unasked, half, odd, byPage, shown, lost, off, byOther, staff}) {
        assert.deepEqual(unasked, ["Y", null])
        assert.deepEqual(half, ["No name is recorded for you here", null])
        odd == "Choose whether your name is shown"
        byPage == 0
        assert.deepEqual(shown, ["Vera Visitor", true])
        lost == null
        assert.deepEqual(off, [false, null])
        assert.deepEqual(byOther, ["N", "N"])
        staff == "Only a visitor chooses whether their name is shown"
    }
})

const OUTSIDE = "llm-facade/outside-answers@",
    QUESTION = "moqui.agent.AgentOutsideQuestion"
feature("what Grok answers a visitor from is what they may read of the published help, found by title and text and never by a folder", {
    when() {
        articles({
            "public/Damaged goods": "<p>Send a photo &amp; the order number.</p>",
            "public/Refunds": "<p>" + "Paid back. ".repeat(400) + "A torn parcel is another matter. " + "Paid back. ".repeat(400) + "</p>",
            "public/warranty/Opening hours": "<p>From nine.</p>",
            "public/Draft of damaged seals": "<p>Not yet.</p>",
            "customers/Damaged pallets": "<p>Sign for them.</p>",
            "staff/Damaged stock": "<p>Write it off.</p>"
        })
        const FIND = "ironstone.three.VisitorHelpServices.find#HelpSources",
            // an account of no party acts for nobody
            of = (question, username = "help.visitor") => asVisitor(username, () => call(FIND, {question})),
            titles = (...asked) => of(...asked).articles.map(({title}) => title)
        visitor("help.visitor", {party: false})
        const found = of("What if my delivery was dämaged?"),
            {userId} = find("moqui.security.UserAccount", {username: "help.visitor"}).one(),
            count = {key: "support-search:user:" + userId, limit: 120, windowMillis: 600000},
            attempt = input => call("org.moqui.public.AccountServices.record#Attempt", {input}).result.allowed,
            // his articles are not counted as searches of the Support page, nor held up by them
            isUncounted = attempt({...count, limit: 1, peek: true})
        for (let at = 0; at < 121; at++) attempt(count)
        return {
            found,
            searches: [isUncounted, attempt(count), titles("damaged").join()],
            customer: titles("What if my delivery was damaged?", ONE),
            // another ending of the word on either side, and not another word that begins so
            ending: ["Do you refund me?", "refunds", "What is the ref?"].map(asked => titles(asked).join()),
            folder: titles("Is there a warranty?"),
            none: ["How can you help with this?", "Помогите", "goodsish"].map(asked => titles(asked).length),
            long: of("refund").articles[0].text,
            // a word of the text alone, far down in it
            within: of("My box came torn").articles.map(({title, text}) => [title, text.length <= 3000, text.includes("A torn parcel is another matter.")]),
            // the site is not published
            closed: having("mantle.public.PublicSite", {siteId: "ZIZI_SHOP"}, {statusId: "PsiDisabled"}, () => of("damaged")),
            staff: asVisitor("john.doe", () => {
                try {
                    return call(FIND, {question: "damaged"})
                } catch (error) {
                    return error.message
                }
            })
        }
    },
    then({found, searches, customer, ending, folder, none, long, within, closed, staff}) {
        const [{id, url, ...article}] = found.articles
        assert.deepEqual([found.articles.length, article], [1, {title: "Damaged goods", text: "Send a photo & the order number."}])
        url.endsWith("CustomerArticle?wikiPageId=" + id)
        assert.deepEqual(found.links.map(({id, url}) => [id, /^https:.*Support/.test(url)]), [["support", true]])
        assert.deepEqual(searches, [true, false, "Damaged goods"])
        assert.deepEqual(customer.sort(), ["Damaged goods", "Damaged pallets"])
        assert.deepEqual([ending, folder, none], [["Refunds", "Refunds", ""], [], [0, 0, 0]])
        long.startsWith("Paid back.") && long.endsWith("(...)") && long.length <= 3000
        assert.deepEqual(within, [["Refunds", true, true]])
        assert.deepEqual(JSON.parse(JSON.stringify(closed)), {articles: [], links: []})
        /not authorized|may not/.test(staff)
    }
})

feature("a visitor asks Grok and is answered with the article's link, on his card and on the page; where that is off nothing says so, and staff may not ask", {
    when() {
        articles({"public/Damaged goods": "<p>Send a photo &amp; the order number.</p>"})
        visitor("other.visitor")
        // a scripted model, which answers what the form of the answer allows
        const rows = [
            ["moqui.llm.LlmEndpoint", {llmEndpointId: "THREE_FAKE", protocol: "fake", baseUrl: "https://fake.invalid", isLocal: "Y"}],
            ["moqui.llm.LlmModel", {modelId: "THREE_FAKE", llmEndpointId: "THREE_FAKE", providerModel: "fake"}],
            ["moqui.llm.LlmFeatureBinding", {featureId: "outside-answer", modelId: "THREE_FAKE", reasoningLevel: "none"}]
        ].map(([entity, fields]) => ec.entity.makeValue(entity).setAll(fields).create())
        const asking = (question, page = "Town") => ask(page + "/askHelp", {house: "mending", question, shownHost: ""}, "post"),
            grok = () => JSON.parse(ask("Town/room", {house: "mending"}).output).characters.find(({id}) => id === "grok"),
            textOf = () => ask("Room", {house: "mending"}).output
        const off = asVisitor(ONE, () => ({grok: grok(), page: textOf(), asked: asking("damaged").jsonObject}))
        setConf(OUTSIDE + "enabled", "true")
        setConf(OUTSIDE + "user-per-minute", "10")
        try {
            const on = asVisitor(ONE, () => ({
                    grok: grok(),
                    others: JSON.parse(ask("Town/room", {house: "counting"}).output).characters.filter(one => "help" in one).length,
                    asked: asking("My goods came damaged").jsonObject,
                    none: asking("Where is the moon?").jsonObject,
                    form: textOf(),
                    errors: asking("What of the goods?", "Room").errorMessages.join(),
                    told: textOf(),
                    again: textOf()
                })),
                // what waits in the session is for who asked, and not for long
                left = how => {
                    asVisitor(ONE, () => asking("What of the goods?", "Room"))
                    return how(() => textOf().includes("From these articles:"))
                },
                waits = [
                    left(isShown => asVisitor(ONE, isShown)),
                    left(isShown => asVisitor("other.visitor", isShown)),
                    left(isShown => {
                        ec.user.setEffectiveTime(Number(ec.user.nowTimestamp) + 6 * 60 * 1000)
                        try {
                            return asVisitor(ONE, isShown)
                        } finally {
                            ec.user.setEffectiveTime(null)
                        }
                    })
                ],
                closed = having("mantle.public.PublicSite", {siteId: "ZIZI_SHOP"}, {statusId: "PsiDisabled"}, () =>
                    asVisitor(ONE, () => asking("My goods came damaged").jsonObject.state)
                ),
                before = find(QUESTION, {}).count(),
                staff = asVisitor("john.doe", () => ({
                    help: ec.resource.script("component://mr-three/script/Help.js").offer(),
                    refused: ["Town", "Room"].map(page => asking("damaged", page).errorMessages.join())
                }))
            return {off, on, waits, closed, staff, more: find(QUESTION, {}).count() - before}
        } finally {
            setConf(OUTSIDE + "enabled", null)
            setConf(OUTSIDE + "user-per-minute", null)
            rows.reverse().forEach(row => row.delete())
        }
    },
    then({off, on, waits, closed, staff, more}) {
        "help" in off.grok === false
        !/machine|Ask Grok/.test(off.page)
        off.asked.state == "unavailable"
        assert.deepEqual([on.grok.ask, on.grok.help, on.others], [null, {days: 14, host: ""}, 0])
        assert.deepEqual([on.asked.state, on.asked.text, on.asked.articles.map(({title}) => title), on.asked.links], ["answered", "", ["Damaged goods"], []])
        assert.deepEqual([on.none.state, on.none.text, closed], ["noArticle", "I found no article that answers this. Support can help.", "noArticle"]) // prettier-ignore
        on.form.includes("A machine answers") && on.form.includes("Ask Grok") && !on.form.includes("From these articles:")
        on.errors == ""
        on.told.includes("From these articles:") && on.told.includes("Damaged goods")
        // it is shown once
        on.again == on.form
        assert.deepEqual(waits, [true, false, false])
        staff.help == null
        staff.refused.every(said => /not authorized|may not/.test(said))
        more == 0
    }
})

feature("the button of a question is held to ten presses in a minute on each of the two pages, whatever becomes of the question", {
    when() {
        const [row, ...more] = Array.from(find("moqui.security.ArtifactTarpit", {userGroupId: GROUP}).list()),
            members = Array.from(find("moqui.security.ArtifactGroupMember", {artifactGroupId: row.artifactGroupId}).list()),
            // the transitions of the village's pages that it holds
            held = [...Object.entries(OPEN), ...Object.entries(CLOSED)].flatMap(([page, names]) => names.map(name => [page, name].join("/"))).filter(path =>
                members.some(({artifactName, artifactTypeEnumId}) => artifactTypeEnumId === "AT_XML_SCREEN_TRANS" && new RegExp(`^(?:${artifactName})$`).test(`${SCREEN}/${path.replace("/", ".xml/")}`))
            )
        return {more: more.length, limits: [row.maxHitsCount, row.maxHitsDuration, row.tarpitDuration].map(Number), held, patterns: members.every(one => one.nameIsPattern === "Y")}
    },
    then({more, limits, held, patterns}) {
        more == 0 && patterns
        assert.deepEqual(limits, [10, 60, 60])
        assert.deepEqual(held, ["Town/askHelp", "Room/askHelp"])
    }
})
