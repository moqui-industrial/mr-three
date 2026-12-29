// The rooms behind the doors as each person is sent them (Town/room, script/Room.js): the whole answer is searched for what is not theirs,
// a title, a section, a reading or a form; the back of a room whose app is not open to them is plain shapes; a house without a room
// for them has none; and the room as text (village/Room) says the same. The refusal of someone who may not enter the village is
// Village.spec's, and what the stations read RoomSources.spec's.
// Run: ./moq test mr-three --spec Rooms
const {store, join, overdueAtHome, signIn} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const {countersOf} = ec.resource.script("component://mr-three/script/Room.js"),
    {layout, room} = ec.resource.script("component://mr-three/script/Town.js")
const SITE = "ZIZI_SHOP"
const layoutOf = house => JSON.parse(ec.resource.getLocationText(`component://mr-three/mod/millrace/world/${house}.json`, false))
const ask = (username, path, parameters) => {
    signIn(username)
    ec.artifactExecution.enableAuthz()
    try {
        return screenTest("apps/village").renderMode("tui").render(path, parameters, null).output
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
const appOf = house => layout().houses.find(({id}) => id === house).app
const roomOf = (username, house) => ask(username, "Town/room", {house})
/** What `ask` answers while the room of a house has a layout with these changes, which are nowhere but in the cache of the files. */
const withLayout = (house, changes, ask) => {
    const cache = ec.cache.getCache("mr-three.world"),
        location = `component://mr-three/mod/millrace/world/${house}.json`,
        {json} = room(house),
        found = cache.get(location)
    cache.put(location, {...found, json: {...json, ...changes}})
    try {
        return ask()
    } finally {
        cache.put(location, found)
    }
}
/** Every text in a part of a layout that says what something is. */
const saidIn = thing =>
    typeof thing === "string"
        ? [thing]
        : Array.isArray(thing)
          ? thing.flatMap(saidIn)
          : thing && typeof thing === "object"
            ? Object.entries(thing).flatMap(([name, value]) => (["shape", "face", "zone"].includes(name) ? [] : saidIn(value)))
            : []

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        // two of them may use agents
        join({"finance.ar": ["AGENT_MCP_USERS"], "warehouse.pick": ["AGENT_MCP_USERS"], "sales.rep": []})
        // the demo's shop, which is not published, with the public smithy beside its Billing
        store("mantle.public.PublicSiteApp", {
            siteId: SITE,
            appMountId: "smithy",
            appCode: "smithy",
            pathPrefix: "/code",
            disabled: "N"
        })
    },
    cleanupSpec() {
        login("john.doe")
    }
})

feature("a room holds what the app's own menu gives the person, and nothing in the answer tells of the rest", {
    when() {
        const text = roomOf("finance.ar", "counting")
        return {text, room: JSON.parse(text), hall: JSON.parse(roomOf("sales.rep", "bargain"))}
    },
    then({text, room, hall}) {
        const {stations: placed, zones, decorations} = layoutOf("counting"),
            station = id => room.stations.find(each => each.id === id)
        assert.deepEqual([room.title, room.appTitle, room.path], ["Counting house", "Accounting", "Accounting"])
        assert.deepEqual([room.zones, room.bays], [{front: true, back: "open"}, {close: "closed"}])
        // whom they can ask there, and what to read where Assist does not open
        assert.deepEqual(
            room.characters.map(({id, ask}) => [id, ask]),
            [["counterfoil", {agentId: "three-counterfoil", other: {title: "Invoices", path: "Accounting/Receivables/Invoices"}}]]
        )
        assert.deepEqual(station("receivables"), {
            ...{id: "receivables", zone: "back", title: "Receivables desk"},
            books: [{name: "Receivables", title: "Receivables", path: "Accounting/Receivables"}],
            slips: [{label: "Invoice", path: "Accounting/QuickCreate/NewInvoice", parameters: {}}],
            readings: ["arOverdue", "invoicesUnpaid"]
        })
        // forms whose pages stand outside the sections, two of them and three at one station
        assert.deepEqual(
            hall.stations.filter(({slips}) => slips.length).map(({id, slips}) => [id, slips.map(({label}) => label)]),
            [
                ["leads", ["Lead", "Account", "Contact of an account"]],
                ["pipeline", ["Opportunity", "Activity on a deal"]],
                ["offers", ["Quote"]]
            ]
        )
        // no installation names a site here
        assert.deepEqual(station("cashier").card, {text: "The counter is closed.", links: []})

        // of the rest no section, station or reading, and the bay is a shape behind its grille
        const theirs = room.index.map(({name}) => name),
            gone = [
                ...placed.flatMap(({screens}) => screens).filter(name => !theirs.includes(name)),
                ...placed.filter(({id}) => !station(id)).flatMap(({title}) => [title]),
                ...decorations.map(({reading}) => reading).filter(key => !["arOverdue", "invoicesUnpaid"].includes(key)),
                ...["Period close", "NewBill", "NewEntry", "accounting.room", "RoomSources"]
            ]
        ;["PeriodClose", "Period Close", "Payables", "Payables desk", "Settings", "closeChecks"].every(name =>
            gone.includes(name)
        )
        gone.filter(name => text.includes(`"${name}"`) || (name.length > 12 && text.includes(name))) == []
        const {area} = zones.find(({id}) => id === "close")
        assert.deepEqual(
            room.layout.zones.find(({id}) => id === "close"),
            {id: "close", access: "bay", area}
        )
    }
})

feature("without the app there is the front of a room, and plain shapes behind the glass; a room of staff only is not there", {
    when() {
        const front = roomOf("warehouse.pick", "counting")
        return {
            front,
            answer: JSON.parse(front),
            none: ["barn", "../exterior"].map(house => roomOf("finance.ar", house))
        }
    },
    then({front, answer, none}) {
        const layout = layoutOf("counting"),
            back = ({zone}) => zone !== "front"
        assert.deepEqual([answer.zones, answer.bays, answer.index], [{front: true, back: "closed"}, {}, []])
        !("path" in answer)
        // it stands at the front, and reads an app that is not theirs
        assert.deepEqual(answer.characters.map(({id, ask}) => [id, ask]), [["counterfoil", null]]) // prettier-ignore
        assert.deepEqual(answer.stations.map(({id, zone, readings}) => [id, zone, readings]), [["cashier", "front", []]]) // prettier-ignore
        // what is said of the back anywhere in its layout, and of its app
        const said = [
            ...layout.stations.filter(back).flatMap(saidIn),
            ...layout.zones.filter(({access}) => access !== "front").flatMap(({id, title}) => [id, title]),
            ...(layout.furniture || []).filter(back).flatMap(saidIn),
            ...layout.decorations.flatMap(({kind, reading}) => [kind, reading])
        ]
        // less what the front has too, as a plant
        const shared = saidIn(
                [layout.furniture, layout.dressing, layout.characters].flatMap(list => (list || []).filter(one => !back(one)))
            ),
            told = JSON.stringify(answer.layout)
        said.length > 40
        said.filter(text => told.includes(`"${text}"`) && !shared.includes(text)) == ["back"]
        !/Receivable|accounting\.|Collections|Period/.test(front)
        const {zones, shapes, portals, decorations} = answer.layout
        assert.deepEqual(zones.map(zone => Object.keys(zone).sort()), [["access", "area", "id", "title"], ["access", "area", "id"]]) // prettier-ignore
        shapes.length == layout.stations.filter(back).length + (layout.furniture || []).filter(back).length
        shapes.every(shape => Object.keys(shape).sort().join() === "at,shape,size")
        assert.deepEqual(portals.map(({id, title}) => [id, title]), [["street", undefined], ["staff", undefined]]) // prettier-ignore
        decorations == []
        // a room that is the staff's alone is answered as one that there is not
        none.every(answered => /There is no room here/.test(answered) && !/Warehouse|barn/i.test(answered))
    }
})

feature("the counters open the site the installation names once it is published, and none that site has no app for", {
    when() {
        const at = (house, siteId) =>
            countersOf(appOf(house), layoutOf(house).counters, siteId).map(({station, label, url}) => [
                station,
                label,
                url.replace(/:\/\/[^/]+/, "")
            ])
        const closed = [at("counting", ""), at("counting", SITE), at("counting", "THREE_NONE")]
        store("mantle.public.PublicSite", {siteId: SITE, statusId: "PsiPublished"})
        const open = ["counting", "proofyard", "barn"].map(house => at(house, SITE)),
            billing = disabled => store("mantle.public.PublicSiteApp", {siteId: SITE, appMountId: "billing", disabled})
        billing("Y")
        const without = ["counting", "proofyard"].map(house => at(house, SITE).length)
        // and as a room says it: that of the site's Billing, which it has not, beside those it has
        const asked = withConf("three@pass-site", SITE, () =>
                ["counting", "proofyard"].map(house => JSON.parse(roomOf("finance.ar", house)))
            ),
            cards = asked.flatMap(({stations}) =>
                stations.flatMap(({id, card}) => (card ? [[id, card.text, card.links.length]] : []))
            )
        signIn("john.doe")
        billing("N")
        return {closed, open, without, cards}
    },
    then({closed, open, without, cards}) {
        assert.deepEqual(closed, [[], [], []])
        assert.deepEqual(without, [0, 4])
        assert.deepEqual(cards, [
            ["cashier", "The counter is closed.", 0],
            ["issues", "Slips for what is broken or missing.", 1],
            ["proof", "Two leaves side by side: what is, and what is proposed.", 1],
            ["checks", "A tag for each check, on what is proposed. Open a merge request, then its Checks.", 1],
            ["smithy", "The repositories anyone may read.", 1]
        ])
        assert.deepEqual(open, [
            [["cashier", "My invoices", "https/billing/Invoices"]],
            [
                ["issues", "Search issues", "https/code/-/search?kind=issue"],
                ["proof", "Search merge requests", "https/code/-/search?kind=mergeRequest"],
                ["checks", "Search merge requests", "https/code/-/search?kind=mergeRequest"],
                ["smithy", "Open Smithy", "https/code"]
            ],
            []
        ])
    }
})

feature("the room as text has the same stations, sentences and books, each with its way", {
    when() {
        const page = ask("finance.ar", "Room", {house: "counting", houseBay: "close"})
        return {page, overdue: ec.l10n.formatCurrency(overdueAtHome("BOSS_ACCT_ORG"), "USD")}
    },
    then({page, overdue}) {
        const {c: drawn} = JSON.parse(page),
            said = JSON.stringify(drawn),
            at = text => said.indexOf(`"text":"${text}`)
        assert.deepEqual(
            [
                ...["Counting house · Accounting", "Accounting Demo Company", "Cashier's slope", "Receivables desk"],
                ...[`${overdue} is overdue from customers`, "Open Collections", "Books:", 'Receivables"', "Index cabinet"]
            ].filter((text, index, all) => at(text) < 0 || (index && at(text) < at(all[index - 1]))),
            []
        )
        ;["Front office", "Staff room"].every(zone => said.includes(`"text":"${zone}"`))
        said.includes("/apps/Accounting/Receivables/Collections?organizationPartyId=BOSS_ACCT_ORG")
        // whose voices are in the 3D page alone (Village.md, Talking to who is near)
        said.includes("There is no sound here.")
        // whom they can ask, by a link that the terminal takes for Assist
        said.includes('"text":"Ask Counterfoil"')
        said.includes("assistAgent=three-counterfoil")
        // a bay that is not theirs is not named, though they asked for it
        !/clos(e|ing)|payable/i.test(said.replace("The counter is closed.", ""))
    }
})
