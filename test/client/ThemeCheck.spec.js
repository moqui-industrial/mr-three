// The check of theme packs (js/pure/theme-check.mjs) against a look of plain boxes (BoxPack.mjs): it passes in the whole town, and with one fault in it that one is named.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body></body></html>")
    }
})
let page

feature("a look of plain boxes passes the check of the whole town, and one with a single fault has that one named at its piece", {
    when() {
        return page.evaluate(async () => {
            const at = "/files/component/mr-three/",
                js = `${at}screen/threestatic/js/pure/`,
                layout = async name => (await fetch(`${at}mod/millrace/world/${name}.json`)).json()
            const [boxes, {checkTheme}, {slotsOf}, {TOWN}, {ROOMS}, all, counting] = await Promise.all([
                    import(`${at}test/client/BoxPack.mjs`),
                    ...["theme-check", "pack", "theme-millrace", "theme-millrace-rooms"].map(name => import(`${js}${name}.mjs`)),
                    ...["exterior", "counting"].map(layout)
                ]),
                base = {...TOWN, ...ROOMS},
                rooms = {counting}
            const check = async (town, fault = "", data = {}) => {
                const pack = {
                    id: "boxes",
                    data: {...boxes.data, ...data},
                    town: await slotsOf(boxes.town(fault), base),
                    rooms: await slotsOf(boxes.rooms(fault), base)
                }
                return checkTheme(pack, {town, rooms}).problems.map(({rule, id}) => `${rule} ${id}`)
            }
            // each fault is of one house or its room, so the houses around it are enough, and quick
            const near = ["counting", "printyard", "mending", "gatehouse"],
                none = {objects: [], paths: [], lots: [], bunting: [], views: [], walls: []},
                town = {...all, ...none, houses: all.houses.filter(({id}) => near.includes(id))},
                seen = {whole: await check(all), named: {}}
            for (const fault of boxes.WRONG) seen.named[fault] = await check(town, fault)
            seen.hidden = []
            for (const [fault, wanted] of Object.entries(boxes.HIDDEN)) {
                const found = await check(town, fault)
                if (!found.includes(wanted)) seen.hidden.push(`${fault}: ${found}`)
            }
            seen.named.data = await check(town, "", {roles: {limewash: "white"}})
            return seen
        })
    },
    then({whole, named, hidden}) {
        whole == []
        hidden == []
        const unnamed = Object.entries(named).filter(([rule, found]) => !found.some(one => one.startsWith(`${rule} `)))
        unnamed == []
        named.footprint == ["footprint house counting"]
        named.table == ["table counting: receivables"]
        named.data == ["data roles limewash"]
    }
})
