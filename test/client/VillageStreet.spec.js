// What stands in the street, in words and as it is asked for (js/pure/street-words.mjs, js/street-data.mjs): the lists beside the map, the card
// of each thing, and when it is read. How it is drawn is VillageBuilders' and acceptance/client/TownBuilt's; the pages are VillageMap's and VillageEngine's.
// No server.
let page
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body></body></html>")
        page.evaluate(async at => {
            const [words, data] = await Promise.all(["pure/street-words", "street-data"].map(name => import(`${at}${name}.mjs`)))
            const street = {
                handoffs: [
                    {cart: "c1", way: "p", state: "ok", value: 9, late: 2, label: "To pick", text: "9 lists, 2 overdue", note: "East", path: "Picks", parameters: {f: "E"}, rows: [{title: "Only the overdue", path: "Picks", parameters: {f: "E", overdue: "Y"}}]},
                    {cart: "c2", way: "p", state: "missing", value: null, label: "To put away", text: "To put away: Choose a facility", open: "Choose a facility", path: "Home"},
                    {cart: "c3", way: "gone", state: "failed", value: null, label: "Bills", text: "Bills: Reading unavailable", path: "Bills"}
                ],
                jobs: {lists: [{title: "Cases", state: "ok", count: 12, path: "Cases"}, {title: "Orders", state: "failed", count: null, path: "Orders"}], slips: [{title: "No water", note: "Support", late: true, path: "Case", parameters: {id: "1"}, act: {act: "take", parameters: {id: "1"}}}], more: 11},
                day: {holiday: {title: "Fair", path: "Calendar"}, events: [{title: "Run", path: "Event"}]},
                terrace: {organization: {name: null, text: "None is chosen"}, month: {label: "Month", text: "It is over", path: "Close"}, checks: null},
                signs: [{place: "s1", title: "Orders", source: "Sales", figure: "1,284", asOf: "T", path: "Board"}, {place: "s2", title: "Table", source: "Sales", figure: null, path: "Board"}],
                refreshSeconds: 60
            } // prettier-ignore
            Object.assign(window, {words, data, street})
        }, "/files/component/mr-three/screen/threestatic/js/")
    }
})

feature("each thing says its sentence with the list of just these, and one with nothing to say has no card and no list", {
    when() {
        return page.evaluate(() => {
            const {sectionsOf, toldAt, SAYS} = words,
                format = count => `#${count}`,
                told = (kind, id, of = street) => toldAt(of, {kind, id}, undefined, format),
                linksOf = card =>
                    card.links.map(({text, path, parameters}) => [text, path, ...Object.values(parameters)].join(" "))
            return {
                lists: sectionsOf(street, [{id: "p", title: "Craft"}], undefined, format).map(({title, lines, more}) => [title, more || 0, ...lines.map(({text, note}) => [text, note].filter(Boolean).join(" / "))]), // prettier-ignore
                cart: [told("handcart", "c1"), told("handcart", "c2"), told("handcart", "c3")].map(card => [card.title, card.text, ...linksOf(card)]), // prettier-ignore
                board: [linksOf(told("job-board")), told("job-board").more, told("job-board").links[2].act],
                notices: told("notice-board").links.map(({text, note, isTimed}) => [text, note, !!isTimed].join(" / ")),
                sign: [told("sign", "s1").text, linksOf(told("sign", "s1")), told("sign", "s2").text],
                ridge: ["banner", "hourglass", "beacon"].map(kind => told(kind)?.title ?? null),
                icons: SAYS.every(kind => !told(kind, "s1") || told(kind, "s1").icon),
                none: [
                    sectionsOf(null),
                    sectionsOf({}),
                    ...SAYS.map(kind => told(kind, "c9", {})),
                    ...SAYS.map(kind => told(kind, "c1", null)),
                    told("fountain", "c1")
                ].flat()
            }
        })
    },
    then({lists, cart, board, notices, sign, ridge, icons, none}) {
        assert.deepEqual(lists, [
            ["Handcarts", 0, "9 lists, 2 overdue / Craft · East", "To put away: Choose a facility / Craft", "Bills: Reading unavailable"],
            ["Job board", 11, "Cases: #12", "{list}: Reading unavailable", "No water / Support · late"],
            ["Today", 0, "Your holiday: {name}", "Run"],
            ["Ridge terrace", 0, "None is chosen", "It is over"],
            ["Signs", 0, "Orders: 1,284 / Sales", "Table / Sales"]
        ]) // prettier-ignore
        assert.deepEqual(cart, [
            ["To pick", "9 lists, 2 overdue · East", "Open the list Picks E", "Only the overdue Picks E Y"],
            ["To put away", "", "Choose a facility Home"],
            ["Bills", "Bills: Reading unavailable", "Open the list Bills"]
        ])
        assert.deepEqual(board, [
            ["Cases: #12 Cases", "{list}: Reading unavailable Orders", "No water Case 1"],
            11,
            {title: "Take it", act: "take", parameters: {id: "1"}}
        ])
        assert.deepEqual(notices, [
            "Your holiday: {name} /  / false",
            "Run /  / false",
            "None is chosen /  / false",
            "It is over /  / false",
            "Orders: 1,284 / Sales / true",
            "Table / Sales / true"
        ])
        assert.deepEqual(sign, ["1,284", ["Sales Board"], ""])
        assert.deepEqual(ridge, ["Your organizations", "Month", null])
        icons
        assert.ok(
            none.every(card => card === null),
            JSON.stringify(none)
        )
    }
})

feature("it is read once a page asks, keeps its last answer as old, shows it again at once, and a refusal takes it away", {
    when() {
        return page.evaluate(async () => {
            const asked = [],
                told = []
            let answer = async () => ({json: street})
            window.moqui = {request: url => (asked.push(url), answer())}
            const shell = userId => ({userId, shellCounts: {}, $watch: () => () => {}}),
                read = (userId = "A") =>
                    new data.StreetData({shell: shell(userId), base: "/v/Map", changed: what => told.push(what)})
            const first = read()
            await first.goOn()
            const quiet = asked.length
            await first.load()
            const seen = [first.street === street, first.stale, first.every, asked.join(), told.join()]
            // away from it nothing is asked for, and back it is at once
            first.pause()
            await first.goOn()
            seen.push(asked.length)
            answer = () => Promise.reject({status: 503})
            await first.load()
            seen.push(asked.length, first.street === street, first.stale)
            first.stop()
            const kept = [read().street === street, read("B").street]
            answer = () => Promise.reject({status: 403})
            const last = read()
            await last.load()
            kept.push(last.street, window.moqui.threeStreet)
            last.stop()
            return {quiet, seen, kept}
        })
    },
    then({quiet, seen, kept}) {
        quiet == 0
        assert.deepEqual(seen, [true, false, 60000, "/v/Map/street", "street", 1, 2, true, true])
        assert.deepEqual(kept, [true, null, null, null])
    }
})
