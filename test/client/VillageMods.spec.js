// Who builds what in the village (js/pure/theme.mjs): the pack that is worn before the mods and these before Millrace, and all of it taken out
// again. No server and no 3D.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body></body></html>")
    }
})
let page

feature(
    "what a pack or a mod brings is built before what is built in, one that cannot build is passed over by its name, and undone all is as it was",
    {
        when() {
            return page.evaluate(async js => {
                const {Theme} = await import(js + "pure/theme.mjs"),
                    {ROOMS} = await import(js + "pure/theme-millrace-rooms.mjs"),
                    {buildDecoration} = await import(js + "pure/decorations.mjs"),
                    faults = [],
                    theme = new Theme((id, err) => faults.push(`${id}: ${err.message}`))
                theme.add("base", ROOMS, "millrace")
                const reading = {kind: "stack", look: "yard.logs", state: "ok", value: 9},
                stack = () => buildDecoration(reading, theme).triangles,
                box = {size: [1, 1, 1], sealAt: null, draw: mesh => mesh.box(0, 0, 0, 1, 1, 1, "oak")},
                broken = {...box, draw: () => { throw new Error("no wood") }} // prettier-ignore
                const seen = {before: stack()}
                const mod = theme.add("mod", {look: {"stack/yard.logs": box}, light: {"room/day": {sky: "#FFFFFF"}}}, "yard")
                seen.mod = stack()
                // a pack that draws every pile its own way, and cannot
                const pack = theme.add("pack", {look: {stack: broken}}, "office")
                seen.pack = stack()
                // what comes later in one rank is asked first, and is taken out from between
                const later = theme.add("mod", {look: {"stack/yard.logs": broken}}, "barn")
                seen.order = theme.all("look", "stack/yard.logs", "stack").map(({by, key}) => `${by} ${key}`)
                const {sky, ground} = theme.merged("light", "room/day")
                seen.light = [sky, ground]
                mod()
                pack()
                pack()
                later()
                seen.after = stack()
                seen.layers = theme.layers.length
                seen.sky = theme.merged("light", "room/day").sky
                seen.none = [theme.find("look", "toString"), theme.build("cast", ["nobody"])]
                return {seen, faults}
            }, "/files/component/mr-three/screen/threestatic/js/")
        },
        then({seen, faults}) {
            assert.ok(seen.before > 12)
            seen.mod == 12
            seen.pack == 12
            seen.order == ["office stack", "barn stack/yard.logs", "yard stack/yard.logs", "millrace stack"]
            seen.light == ["#FFFFFF", "#D8B48C"]
            seen.after == seen.before
            seen.layers == 1
            seen.sky == "#FFF8EA"
            seen.none == [null, null]
            faults == ["look stack of office: no wood"]
        }
    }
)

feature("without a mod nothing is shown over the town and nothing is taken out of it, and there is no mod without its world", {
    when() {
        return page.evaluate(async js => {
            const {ModHost, SLOTS} = await import(js + "mods.mjs"),
                host = new ModHost({world: "millrace"}, [])
            await host.load()
            let careless = "taken"
            try {
                new ModHost({}, [])
            } catch (err) {
                careless = err.message
            }
            return {
                careless,
                cleared: host.clearScene(new Error("no material")),
                shown: [SLOTS.flatMap(name => host.hud.slots[name]), host.labels(), host.hud.markers, host.hud.panel]
            }
        }, "/files/component/mr-three/screen/threestatic/js/")
    },
    then({careless, cleared, shown}) {
        careless == "A mod is of a world"
        cleared == false
        shown == [[], [], [], null]
    }
})
