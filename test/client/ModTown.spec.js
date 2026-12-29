// The town with the houses of mods in it, put on their lots as the server does (script/ModLayout.js): it is as sound as without them. No server.
let page
spec({
    server: false,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body></body></html>")
    }
})

feature(
    "a house of a mod on any lot, or on all of them, leaves the town without a fault, and one that has no lot does not stand",
    {
        when() {
            return page.evaluate(async at => {
                const read = async path => (await fetch(at + path)).text(),
                    {checkLayout} = await import(`${at}screen/threestatic/js/pure/layout.mjs`),
                    {settle, lotFor} = (0, eval)(await read("script/ModLayout.js")),
                    town = JSON.parse(await read("mod/millrace/world/exterior.json"))
                const of = (lotId, name) => ({lotId, app: `App${name}`, house: {id: `mod-${name}`, title: name, meeting: `Room ${name}`, district: "market", emblem: `emblem-${name}`, build: {walls: "plank"}}}), // prettier-ignore
                    all = town.lots.map(({id}) => of(id, id)),
                    full = settle(town, all),
                    one = settle(town, [all[4], of(town.lots[4].id, "late"), of("Z", "lost")])
                return {
                    faults: [...all.map(each => settle(town, [each])), full].map(checkLayout).flat(),
                    left: full.lots.length,
                    built: one.houses.slice(town.houses.length).map(({id, number, district}) => [id, number, district]),
                    lots: one.lots.length,
                    same: settle(town, []) === town,
                    next: [lotFor(town, {district: "market"}, []), lotFor(town, {district: "market"}, ["A"]), lotFor(town, {}, town.lots.map(({id}) => id))] // prettier-ignore
                }
            }, "/files/component/mr-three/")
        },
        then({faults, left, built, lots, same, next}) {
            assert.deepEqual(faults, [])
            left == 0
            assert.deepEqual(built, [["mod-E", 28, "guild"]])
            lots == 5
            same == true
            assert.deepEqual(next, ["A", "B", null])
        }
    }
)
