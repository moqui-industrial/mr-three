// Who builds what in the village (js/pure/theme.mjs): the pack that is worn before the mods and these before Millrace, and all of it taken out
// again. And what a mod is given, and that nothing of it stays. No server and no 3D.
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
                    {TOWN} = await import(js + "pure/theme-millrace.mjs"),
                    {buildBuilding} = await import(js + "pure/scenery.mjs"),
                    {meshOf} = await import(js + "pure/mesh.mjs"),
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
                // the seal of a zero and the tag of what is late are the engine's, wherever a look says they are
                const low = theme.add("pack", {look: {stack: {...box, tagAt: [0, -9, 0]}}}, "office"),
                    stateOf = more => buildDecoration({...reading, ...more}, theme),
                    late = stateOf({late: 3})
                seen.marks = [stateOf({state: "zero", value: 0}).triangles > 12, late.triangles > 12 && late.bounds.min[1] > -0.1]
                low()
                // of a style what is none is left out and named, and the rest holds
                const {readPack} = await import(js + "pure/pack.mjs"),
                    marble = {
                        floor: ["marble", ["oak", 4], null, 1],
                        front: ["tiles", ["oak", 4], null, 0.001],
                        wall: ["tiled", {low: ["oak", 4]}]
                    },
                    style = {...marble, door: ["oak", 4], wood: ["pine", 4], legs: "stilts", case: "holes", glow: 1},
                    {slots, faults: wrong} = readPack({trades: {"*": style}})
                seen.style = [Object.keys(slots.trade["*"]).join(), wrong.map(({id}) => id).join()]
                // what is wrong beside the arrays of a building is found while there is somebody else to build it
                theme.add("base", TOWN, "millrace")
                // in the street what failed, is late or old and that something waits is said whoever draws it, and what waits by whoever can
                const {buildBaskets, buildStanding} = await import(js + "pure/scenery.mjs"),
                    door = {id: "a", number: 1, doorAt: [0, 0], out: 0},
                    crate = mesh => mesh.box(0, 0, 0, 0.5, 0.5, 0.5, "oak"),
                    basket = mark => buildBaskets({houses: [door]}, new Map([["a", mark]]), theme)?.triangles || 0,
                    on = (kind, told) => buildStanding({objects: [{id: "it", kind, at: [0, 0], size: [1, 1]}]}, told, theme)?.mesh.triangles || 0, // prettier-ignore
                    cart = more => on("handcart", {handoffs: [{cart: "it", state: "ok", value: 9, ...more}]}),
                    board = (slips, state = "ok") => on("job-board", {jobs: {lists: [{state}], slips}}),
                    fire = state => on("beacon", {terrace: {checks: {state, value: 2}}}),
                    all = () => [basket({count: 3}), basket({count: 3, stale: true}), basket({failed: true}), cart({}), cart({late: 2}), cart({state: "failed"}), board([{late: false}]), board([{late: true}]), board([{late: false}], "failed"), fire("ok"), fire("failed")], // prettier-ignore
                    ours = all(),
                    look = draw => ({ground: {basket: draw}, standing: {handcart: draw, "job-board": draw, beacon: draw}})
                const some = theme.add("pack", look(crate), "office"),
                    [count, old, failed, load, overdue, lost, slips, sealed, unread, burning, unlit] = all()
                some()
                seen.street = [count, load, slips, burning].join()
                seen.told = [old > count, overdue > load, sealed > slips, unread > slips, [failed, lost, unlit].join() === [ours[2], ours[5], ours[10]].join()] // prettier-ignore
                const before = faults.length,
                    none = theme.add(
                        "pack",
                        look(() => {}),
                        "office"
                    )
                seen.unseen = all().every((triangles, at) => triangles >= ours[at] * 0.8)
                none()
                seen.passed = new Set(faults.splice(before)).size
                const house = {
                        id: "shed",
                        number: 1,
                        emblem: "sack",
                        size: [12, 8],
                        at: [0, 0],
                        turn: 0,
                        doorAt: [0, 4.2],
                        out: 0
                    },
                    made = () => buildBuilding(house, {theme, report: (id, err) => faults.push(`${id}: ${err.message}`)}),
                    whole = made(),
                    part = meshOf(mesh => mesh.box(0, 0, 0, 1, 1, 1, "oak")),
                    walls = {...part, footprint: [12, 8], door: {at: [0, 0, 4], width: 1.4, facing: [0, 0, 1]}}
                seen.built = [
                    {building: {house: () => ({...walls, moves: [{name: "vane", mesh: part}]})}},
                    {building: {house: () => ({...walls, moves: [{name: "vane", at: [0, 1, 0], mesh: {}}]})}},
                    {building: {house: () => ({...walls, wheel: part})}},
                    {building: {house: () => ({...walls, sling: part, slingAt: [0, 1, 0]})}},
                    {building: {house: () => ({...walls, hands: {}})}},
                    {building: {house: () => ({...walls, blocks: [{}]})}},
                    {front: {sack: (mesh, random, built, place, moving) => moving.push({name: "vane", mesh: part})}},
                    {building: {house: () => ({...walls, moves: [{name: "vane", at: [0, 1, 0], mesh: part}]})}}
                ].map(slots => {
                    const off = theme.add("pack", slots, "office"),
                        {mesh, moving} = made()
                    off()
                    return `${mesh.triangles === whole.mesh.triangles} ${moving.length}`
                })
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
            seen.style == ["door,case", "trades * floor,trades * front,trades * wall,trades * wood,trades * legs,trades * glow"]
            seen.marks == [true, true]
            // 12 of a crate, all of whose sides are drawn
            seen.street == "12,12,12,12"
            seen.told == [true, true, true, true, true]
            seen.unseen == true
            seen.passed == 4
            assert.deepEqual(seen.built, [...Array.from({length: 7}, () => "true 0"), "false 1"])
            assert.deepEqual(faults, [
                "look stack of office: no wood",
                "building house of office: what moves of it, vane, has no place",
                "building house of office: it answers no arrays",
                "building house of office: what moves of it, wheel, has no place",
                "building house of office: it answers no arrays",
                "building house of office: it answers no arrays",
                "building house of office: a box of it has no two corners",
                "shed sack: what moves of it, vane, has no place"
            ])
        }
    }
)

feature(
    "what a look or a mod says of a thing beside what it draws is looked at, and where it cannot be, who comes next has the thing",
    {
        when() {
            return page.evaluate(async js => {
                const [{Theme}, {ROOMS}, {TOWN}, {meshOf}, {buildDecoration}] = await Promise.all(["theme", "theme-millrace-rooms", "theme-millrace", "mesh", "decorations"].map(name => import(`${js}pure/${name}.mjs`))), // prettier-ignore
                    theme = new Theme(),
                    crate = mesh => mesh.box(0, 0, 0, 0.5, 0.5, 0.5, "oak"),
                    stateOf = more => buildDecoration({kind: "stack", look: "crates", state: "ok", value: 9, ...more}, theme),
                    seen = {}
                for (const slots of [ROOMS, TOWN]) theme.add("base", slots, "millrace")
                // about what is drawn, whatever its look says of its own size and of where they are: before it, beside it or over it
                const marksOf = (look, more) => {
                    const off = theme.add("pack", {look: {stack: {size: [0.6, 0.6, 0.6], draw: mesh => mesh.box(0, 0, 0, 0.6, 0.6, 0.6, "oak"), ...look}}}, "office"), // prettier-ignore
                        {positions, triangles} = stateOf(more)
                    off()
                    // the corners of the box come first
                    const rest = [...positions.subarray(24 * 3)],
                        reach = axis => rest.filter((_, at) => at % 3 === axis).reduce(([low, high], value) => [Math.min(low, value), Math.max(high, value)], [9, -9]) // prettier-ignore
                    return {x: reach(0), z: reach(2), triangles}
                }
                const zero = {state: "zero", value: 0}
                seen.about = [
                    ...[{size: [0.1, 0.1, 0.1]}, {sealAt: [0, 0.1, 0]}, {sealAt: [0, 0.1, -0.6]}].map(look => { const {z} = marksOf(look, zero); return z[0] > 0.25 && z[1] < 0.8 }), // prettier-ignore
                    ...[{size: [0.1, 0.1, 0.1]}, {tagAt: [0, 0.3, 0]}].map(look => { const {x} = marksOf(look, {late: 3}); return x[0] > 0.25 && x[1] < 0.8 }), // prettier-ignore
                    // an old one has its sleeve about all of it, and a place that can be seen is taken
                    marksOf({size: [0.1, 0.1, 0.1]}, {state: "stale"}).x[1] > 0.3,
                    marksOf({sealAt: [0.5, 0.1, 0]}, zero).x[1] > 0.6
                ]
                // what says that it is 60 m wide has none of it, and the next is asked
                const ours = stateOf(zero).triangles
                seen.large = [marksOf({size: [60, 40, 30]}, zero).triangles === ours, marksOf({draw: mesh => mesh.box(0, 0, 0, 9, 1, 1, "oak")}, zero).triangles === ours] // prettier-ignore
                // a thing that says a wrong box or draws nothing is the next one's, and one whose shadow fails is there without it
                const {mergeStreets, streetParts} = await import(js + "pure/scenery.mjs"),
                    {loadOf} = await import(js + "pure/street-states.mjs"),
                    bench = () => {
                        const [{mesh, caster} = {}] = mergeStreets(streetParts({objects: [{id: "it", kind: "bench", at: [0, 0], size: [2, 0.6]}], lots: [], houses: [], walls: []}, new Map(), theme), () => {}) // prettier-ignore
                        return [mesh?.triangles, !!caster].join(" ")
                    },
                    wood = meshOf(crate),
                    wearing = (slots, run) => { const off = theme.add("pack", slots, "office"); try { return run() } finally { off() } }, // prettier-ignore
                    plain = bench()
                seen.things = [{...wood, reach: {}}, {...wood, blocks: [{min: [0, 0, 0]}]}, meshOf(() => {})].map(arrays => wearing({object: {bench: () => arrays}}, bench) === plain) // prettier-ignore
                seen.shade = wearing({object: {bench: () => wood}, caster: {bench: () => { throw new Error("no shade") }}}, bench) // prettier-ignore
                const due = {state: "ok", value: 9}
                seen.load = wearing({ground: {load: () => ({triangles: 3})}}, () => loadOf(theme, due).triangles === loadOf(theme, due).indices.length / 3) // prettier-ignore
                // so is what stands in a room, and who does
                const {buildFitting} = await import(js + "pure/fittings.mjs"),
                    {memberOf} = await import(js + "pure/cast.mjs"),
                    desk = () => buildFitting({id: "d", build: "desk", shape: "desk", width: 2.2, depth: 1.2}, null, "counting", theme).mesh.triangles, // prettier-ignore
                    ourDesk = desk()
                seen.desk = [{books: {at: [0, 1]}}, {slips: "left"}, {tall: NaN}].map(told => wearing({fitting: {desk: mesh => (crate(mesh), told)}}, desk) === ourDesk) // prettier-ignore
                const stick = () => memberOf(theme, "cast", "tallystick").moving.triangles,
                    ourStick = stick()
                seen.stick = [{moving: null}, {moving: wood, still: {}}, {moving: wood, hang: "high"}].map(one => wearing({cast: {tallystick: () => one}}, stick) === ourStick) // prettier-ignore
                return seen
            }, "/files/component/mr-three/screen/threestatic/js/")
        },
        then(seen) {
            seen.about == [true, true, true, true, true, true, true]
            seen.large == [true, true]
            seen.things == [true, true, true]
            seen.shade == "12 false"
            seen.load == true
            seen.desk == [true, true, true]
            seen.stick == [true, true, true]
        }
    }
)

feature(
    "a look is worn whole or not at all: the last one asked for stays, one from elsewhere is refused, and its hats are seen far off too",
    {
        when() {
            return page.evaluate(async at => {
                const [{Looks}, {Theme}, {Throng}, {lookOf}] = await Promise.all(
                        ["looks", "pure/theme", "pure/crowd", "pure/figures"].map(
                            name => import(`${at}screen/threestatic/js/${name}.mjs`)
                        )
                    ),
                    pack = await import(at + "test/client/BoxPack.mjs"),
                    choices = await (await fetch(at + "screen/threestatic/kits/figures.json")).json(),
                    theme = new Theme(),
                    waiting = {},
                    look = (id, town) => ({id, data: {roles: {}}, modules: {town}}),
                    worn = () => theme.layers.map(one => one.by).join(),
                    looks = new Looks({theme, ask: address => new Promise(done => (waiting[address] = done))})
                // the module of the first comes after another look was chosen
                const slow = looks.wear(look("slow", "/x/slow.mjs")),
                    plain = await looks.wear(look("plain"))
                while (!waiting["/x/slow.mjs"]) await new Promise(done => setTimeout(done, 5))
                waiting["/x/slow.mjs"]({default: pack.town()})
                const seen = {order: [await slow, plain], after: worn()}
                seen.far = await looks.wear(look("far", "https://example.com/far.mjs")).catch(err => err.message)
                seen.none = [worn(), looks.isOut, Object.keys(waiting).length]
                // worn in a room, a look whose module for the rooms does not come has the town all the same, and it is said with the next room
                // what is set of a look is told to what builds it, in the town and in the rooms
                const given = [],
                    set = new Looks({theme, ask: async () => ({default: ({settings}) => (given.push(settings), {})})})
                await set.wear({id: "set", data: {settings: {snow: true, lamps: 3, trim: "gilt"}}, modules: {town: "/x/town.mjs", rooms: "/x/rooms.mjs"}}) // prettier-ignore
                await set.rooms()
                set.close()
                seen.given = given
                const half = new Looks({theme, ask: async address => { if (address.includes("rooms")) throw new Error("no rooms"); return {default: pack.town()} }}) // prettier-ignore
                seen.half = [await half.wear({id: "half", data: {}, modules: {town: "/x/town.mjs", rooms: "/x/rooms.mjs"}}, {withRooms: true}).catch(err => err.message), worn(), await half.rooms().catch(err => err.message)] // prettier-ignore
                half.close()
                const cornersOf = (theme, isPlain = false) => {
                    const throng = new Throng(theme)
                    throng.begin()
                    throng.person({x: 0, z: 0, heading: 0, gait: 0, phase: 0, look: lookOf(choices, {hat: "straw"})}, isPlain)
                    return throng.vertices
                }
                const faults = [],
                    strange = new Theme((id, err) => faults.push(err.message))
                strange.add("pack", {hat: {straw: mesh => mesh.box(0, 1.5, 0, 1, 1, 1, "oak")}})
                const own = cornersOf(strange)
                // a part of a body that is called as what is on the heads takes no hat away
                const bare = new Theme()
                bare.add("pack", {
                    body: {[lookOf(choices, {hat: "straw"}).body.id]: {parts: {hats: mesh => mesh.box(0, 0, 0, 1, 1, 1, "oak")}}}
                })
                seen.kept = cornersOf(bare, true) === cornersOf(null, true)
                strange.add("pack", {hat: {straw: () => { throw new Error("no straw") }}}) // prettier-ignore
                seen.hats = [own < cornersOf(null), cornersOf(strange) === cornersOf(null), faults.join()]
                return seen
            }, "/files/component/mr-three/")
        },
        then({order, after, far, none, half, hats, given, kept}) {
            kept == true
            assert.deepEqual(
                given,
                Array.from({length: 2}, () => ({snow: true, lamps: 3, trim: "gilt"}))
            )
            assert.deepEqual(half, [true, "half,half", "no rooms"])
            order == [false, true]
            after == "plain"
            assert.ok(/is no .mjs of this site/.test(far), far)
            none == ["", true, 1]
            hats == [true, true, "no straw"]
        }
    }
)

feature(
    "a mod has its api and no more: what it puts in goes with it, what it throws is its own, and nothing it asks for leads elsewhere",
    {
        when() {
            return page.evaluate(async js => {
                const {ModHost} = await import(js + "mods.mjs"),
                    {Theme} = await import(js + "pure/theme.mjs"),
                    theme = new Theme(),
                    told = [],
                    errors = [],
                    does = [],
                    kept = [],
                    wait = () => new Promise(done => setTimeout(done))
                console.error = (...all) => errors.push(all.join(" "))
                console.warn = () => {}
                window.moqui = {t: (text, values) => text.replace(/##\w+$/, "").replace(/\{(\w+)\}/g, (_, name) => values[name])}
                const group = () => ({children: [], add(one) { this.children.push(one); one.parent = this }}) // prettier-ignore
                class Group {
                    constructor() {
                        Object.assign(this, {children: [], parent: null})
                    }
                    removeFromParent() {
                        if (this.parent) this.parent.children = this.parent.children.filter(one => one !== this)
                        this.parent = null
                    }
                    traverse() {}
                    clear() {}
                }
                const village = {
                    ...{
                        state: {house: "yard"},
                        inside: null,
                        baskets: {},
                        street: {stage: {group: group()}},
                        tell: what => told.push(what)
                    },
                    ...{
                        openPage: (path, how) => does.push([path, how]),
                        run: (offer, house) => (does.push([offer.act, offer.confirm, house]), true)
                    },
                    ...{
                        placeOf: id => id === "yard" && {},
                        goTo: at => does.push(["goTo", at]),
                        sounds: {play: name => does.push(["cue", name])}
                    },
                    ...{acts: {notice: {undo: {}}, tell: ({text}) => does.push(["toast", text])}, world: {wake() {}}},
                    others: {
                        people: {me: "me", roster: new Map([["a", {name: "Ann"}]])},
                        mean: (...all) => (does.push(all), true)
                    }
                }
                let api, pressed = true // prettier-ignore
                const modules = {
                    "/x/yard.mjs": given => (api = given),
                    "/x/bad.mjs": ({hud}) => {
                        hud.slot("map", {})
                        throw new Error("half done")
                    }
                }
                const host = new ModHost(
                    {world: "millrace", theme, village},
                    [
                        {id: "yard", client: ["/x/yard.mjs"], words: ["cheer"], settings: {color: {of: "red"}}},
                        {id: "bad", client: ["/x/bad.mjs"]},
                        {id: "far", client: ["https://example.com/far.mjs"]}
                    ],
                    {ask: async address => ({default: modules[address]}), isPressed: () => pressed}
                )
                host.kit = async () => ({Group, Object3D: Group})
                await host.load()
                host.ready()
                const heard = [],
                    refused = run => {
                        try {
                            run()
                            return "done"
                        } catch (err) {
                            return err.message.slice(0, 24)
                        }
                    }
                const seen = {
                    members: Object.keys(api).sort().join(),
                    has: ["net.send", "physics", "constructor"].map(api.has),
                    begun: errors.splice(0)
                }
                seen.refused = [
                    () => api.open("https://example.com"),
                    () => api.open("//example.com/x"),
                    () => api.open("Example/../Admin"),
                    () => api.act("delete#Everything"),
                    () => api.net.send("shout"),
                    () => api.net.send("cheer", "x".repeat(90)),
                    () => api.audio.define("horn", [{of: "sine", at: 0, long: 1, gain: 9, from: 200, to: 200}]),
                    () => api.label("x", {title: "No place"}),
                    () => api.figure.emote("cheer", {seconds: 2, bends: [["head", "w", () => 1]]})
                ].map(refused)
                api.settings.color.of = "blue"
                seen.color = api.settings.color.of
                pressed = false
                seen.unasked = [() => api.open("Example/Work"), () => api.act("yard.act.saw")].map(refused)
                pressed = true
                // what it puts in
                const node = api.node("street")
                api.decor.define("planks", {kind: "stack", size: [1, 1, 1], draw() {}})
                api.audio.define("saw", [{of: "sine", at: 0, long: 1, gain: 0.1, from: 200, to: 200}])
                api.figure.emote("cheer", {seconds: 2, like: "wave"})
                // a figure asks for its bends with every picture
                const none = () => { throw new Error("no bone") }, // prettier-ignore
                    calm = api.figure.emote("cheer", {seconds: 2, bends: [["head", "x", since => since / 2], ["head", "y", () => "up"], ["head", "z", none]]}) // prettier-ignore
                seen.bends = theme
                    .find("emote", "mod.yard.cheer")
                    .bends.map(([bone, axis, far]) => [bone, axis, far(1)].join(" "))
                seen.bent = errors.splice(0)
                calm()
                api.label("logs", {title: "<b>Logs</b>", at: [1, 2], run: () => heard.push("label")})
                api.hud.marker("logs", {at: [1, 2]})
                api.hud.slot("talk", {})
                api.panel({id: "logs", title: "Logs", component: {}, closed: () => heard.push("closed")})
                api.on("place.select", "saw", ({id}) => heard.push(id))
                api.net.on("cheer", ({data, name}) => heard.push([data, name]))
                seen.put = {
                    layers: theme.layers.length,
                    nodes: village.street.stage.group.children.length,
                    hud: JSON.stringify(host.hud),
                    own: node.parent.children.length
                }
                api.open("/qapps/Example/Work", {a: 1})
                api.act("yard.act.saw", {}, {title: "Saw"})
                api.audio.cue("saw")
                api.audio.cue("door")
                api.net.send("cheer", {n: 1})
                seen.toast = api.toast("Sawn")
                seen.travel = [api.travel("yard"), api.travel("nowhere")]
                host.choose("yard.logs")
                host.closePanel()
                village.state.looking = "saw"
                host.told("look")
                for (const text of ['{"n":2}', "no json"]) host.heard({what: "mod.yard.cheer", from: "a", text})
                host.heard({what: "mod.yard.shout", from: "a"})
                await wait()
                seen.told = told.splice(0)
                // from the street it is kept for the mod's own house, which the server knows
                window.moqui.request = async (url, {params}) => (kept.push(params ? [params.scope, params.space] : url.split("?")[1]), {json: {values: {plan: 1}}}) // prettier-ignore
                village.three = {townUrl: () => ""}
                seen.kept = [
                    await api.state.get("plan"),
                    await api.state.set("plan", 2),
                    await api.state.set("plan", 2, {scope: "world"})
                ]
                seen.unbuilt = ["emblem", "object"].map(what => refused(() => api.build.define(what, "saw", () => {})))
                // a stage that is built anew has it too
                village.street.stage = {group: group()}
                host.place()
                seen.again = village.street.stage.group.children.length
                // a picture that throws loses what the mod put into it, and three failures are enough
                seen.cleared = host.clearScene(new Error("no picture"))
                seen.after = {
                    layers: theme.layers.length,
                    nodes: village.street.stage.group.children.length,
                    hud: JSON.stringify(host.hud),
                    label: api.label("late", {title: "Late", at: [0, 0]})
                }
                errors.length = 0
                host.changed([{id: "tick", client: ["/x/yard.mjs"]}])
                await wait()
                await wait()
                api.on("tick", () => { throw new Error("no time") }) // prettier-ignore
                for (let at = 0; at < 5; at++) host.framed(at * 16)
                seen.failed = errors.splice(0)
                return {seen, heard, does, kept}
            }, "/files/component/mr-three/screen/threestatic/js/")
        },
        then({seen, heard, does, kept}) {
            const {members, has, begun, refused, unasked, put, toast, travel, told, again, cleared, after, failed} = seen
            members ==
                "THREE,act,ask,audio,build,decor,figure,has,hud,label,net,node,on,open,panel,prefs,settings,source,state,toast,travel"
            has == [true, false, false]
            assert.ok(begun.length === 4 && /bad failed in its beginning.*half done/.test(begun[0] + begun[2]) && begun.some(text => /far failed.*of this site/.test(text)), begun.join("; ")) // prettier-ignore
            assert.ok(!refused.includes("done"), refused.join("; "))
            seen.color == "red"
            seen.bends == ["head x 0.5", "head y 0", "head z 0"]
            seen.bent == ["Village: the mod yard failed in an emote Error: no bone"]
            unasked == ["a page is opened only ri", "an act is done only righ"]
            assert.deepEqual([put.layers, put.nodes, put.own], [3, 1, 0])
            assert.ok(
                put.hud.includes('"id":"yard.logs"') && put.hud.includes("<b>Logs</b>") && !put.hud.includes("bad"),
                put.hud
            )
            seen.kept == [1, true, true]
            assert.deepEqual(kept, ["mod=yard&scope=space&space=&key=plan", ["space", ""], ["world", ""]])
            seen.unbuilt == ["a mod builds no emblem", "a mod builds no object"]
            assert.deepEqual(does, [
                ["Example/Work", {a: 1}],
                ["yard.act.saw", "Saw: do this now?", "yard"],
                ["cue", "yard.saw"],
                ["cue", "door"],
                ["mod.yard.cheer", {text: '{"n":1}'}],
                ["goTo", "yard"]
            ])
            assert.deepEqual([toast, travel], [false, [true, false]])
            assert.deepEqual(heard, ["label", "closed", "saw", [{n: 2}, "Ann"]])
            told == ["mods"]
            again == 1
            cleared == true
            assert.deepEqual([after.layers, after.nodes, after.label ?? null], [0, 0, null])
            after.hud == '{"slots":{"map":[],"tracker":[],"satchel":[],"talk":[]},"labels":[],"markers":[],"panel":null}'
            assert.deepEqual(failed, ["Village: the mod tick failed in tick Error: no time", "Village: the mod tick is put away"])
        }
    }
)

feature(
    "a mod that begins in an open town hears once what is so by now, and what its start answers ends what it did beside its api",
    {
        when() {
            return page.evaluate(async js => {
                const {ModHost} = await import(js + "mods.mjs"),
                    {Theme} = await import(js + "pure/theme.mjs"),
                    heard = [],
                    wait = () => new Promise(done => setTimeout(done))
                console.error = () => {}
                const village = {
                    state: {station: "saw"},
                    ...{inside: {house: "yard", readings: {logs: {value: 3}}}, baskets: {}, tell() {}},
                    others: {people: {me: "me", roster: new Map([["a", {name: "Ann"}], ["o", {name: "Olaf", isOutside: true}], ["p", {name: "", isOutside: true}]])}}
                }
                let go
                const gate = new Promise(done => (go = done)),
                    EVENTS = ["world.enter", "space.enter", "place.near", "presence.join", "reading"]
                const listen = (name, api) => {
                    for (const event of EVENTS) api.on(event, ({id, space, key, name: called}) => heard.push([name, event, key || id || space || "", called || ""].join(" ").trim())) // prettier-ignore
                    return () => heard.push(`${name} ends`)
                }
                const modules = {
                    "/x/soon.mjs": api => listen("soon", api),
                    // it hears from before its start has ended
                    "/x/late.mjs": async api => {
                        api.on("tick", () => heard.push("late tick"))
                        const end = listen("late", api)
                        await gate
                        return end
                    },
                    "/x/new.mjs": api => listen("new", api)
                }
                const of = id => ({id, client: [`/x/${id}.mjs`]}),
                    host = new ModHost({world: "millrace", theme: new Theme(), village}, [of("soon"), of("late")], {
                        ask: async address => ({default: modules[address]})
                    })
                host.kit = async () => ({})
                host.load()
                await wait()
                host.ready()
                const seen = {first: heard.splice(0)}
                host.framed(16)
                seen.early = heard.splice(0)
                go()
                await wait()
                seen.late = heard.splice(0)
                host.framed(32)
                seen.ticks = heard.splice(0)
                host.changed([of("soon"), of("late"), of("new")])
                await wait()
                seen.anew = heard.splice(0)
                host.told("readings")
                host.told("space")
                seen.again = heard.splice(0)
                host.changed([of("soon")])
                seen.gone = heard.splice(0)
                host.close()
                seen.closed = heard.splice(0)
                return seen
            }, "/files/component/mr-three/screen/threestatic/js/")
        },
        then({first, early, late, ticks, anew, again, gone, closed}) {
            const all = ["world.enter", "space.enter yard", "place.near saw", "presence.join a Ann", "presence.join o Olaf (visitor)", "presence.join p Visitor", "reading logs"], // prettier-ignore
                of = name => all.map(one => `${name} ${one}`)
            assert.deepEqual(first, of("soon"))
            assert.deepEqual([early, ticks], [[], ["late tick"]])
            assert.deepEqual(late, of("late"))
            assert.deepEqual(anew, of("new"))
            assert.deepEqual([again, gone, closed], [[], ["late ends", "new ends"], ["soon ends"]])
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
