// Another look while somebody is in the town and in a room of it: the pack of plain boxes (test/client/BoxPack.mjs) is put on and taken off again in
// the live client. Nobody is moved by it, and nothing of a look stays when it is gone, neither with the card nor in the registry. The pictures say
// what it looks like: gate, square and the counting house, by day and in the evening, before, with the pack, and after. By hand, from the
// repository's root:
//   ./moq test-client mr-three --acceptance --serve --nobuild --release -- --spec TownLooks
spec({timeout: 180})
const VIEWS = {gate: [[0, 38.8], 12, -5.7], square: [[0, 3], 14, 0]},
    ROOM = "counting"

feature("another look is put on in the street and in a room and taken off again: who is there stays, and nothing of it does", {
    when() {
        const page = browser.newPage({user: "john.doe", viewport: {width: 1280, height: 720}, timeout: 60})
        page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver|the look broken/)
        page.goto("/qapps/village/Town")
        page.waitFor(() => !!(window.moqui && moqui.three && moqui.three.village))
        page.evaluate(() => moqui.three.village.setLevel("high"))
        page.waitFor(
            () => moqui.three.village.isFull && moqui.three.village.standing.isRead && !!moqui.three.village.walker.figure
        )
        page.evaluate(async text => {
            const {village} = moqui.three,
                {world, looks, theme} = village
            village.setStill(true)
            const style = document.createElement("style")
            style.textContent = "body > :not(.m-three-canvas) {visibility: hidden !important}"
            document.head.append(style)
            // the page's policy takes no module but the site's own
            const pack = new Function(text.replace(/^export const /gm, "const ") + "; return {data, town, rooms}")()
            // the pack is served by no component: what is asked for at these addresses is what the spec has
            looks.ask = async address => {
                if (address.includes("broken")) throw new Error("HTTP 404")
                return {default: address.includes("town") ? pack.town() : pack.rooms()}
            }
            window.boxes = {id: "boxes", data: pack.data, modules: {town: "/x/town.mjs", rooms: "/x/rooms.mjs"}}
            window.broken = {...boxes, id: "broken", modules: {town: "/x/broken.mjs"}}
            window.settle = async () => {
                for (let frame = 0; frame < 4; frame++) {
                    world.shaded = 0
                    world.wake()
                    await new Promise(done => setTimeout(done, 60))
                }
            }
            window.until = async is => {
                while (!is()) await new Promise(done => setTimeout(done, 50))
            }
            window.standAt = async ([at, distance, degrees], dark) => {
                const yaw = (degrees * Math.PI) / 180
                if (world.dark !== dark) world.setDark(dark)
                village.walker.stand(at, yaw + Math.PI)
                world.look({distance, yaw}, true)
                await settle()
            }
            // as the server would have it from then on
            const heard = village.heard.bind(village)
            let worn = null
            village.heard = what => {
                if (what === "town") village.data.town.theme = worn
                return heard(what)
            }
            window.wear = async next => {
                worn = next
                await village.wear(next)
                await until(() => village.stage.loaded === "full")
                await settle()
            }
            window.counted = () => {
                const {memory, programs, render} = world.renderer.info
                return {
                    ...{geometries: memory.geometries, textures: memory.textures, programs: programs.length},
                    ...{owned: village.stage.owned.size, layers: theme.layers.map(({by}) => by).join(), calls: render.calls},
                    ...{triangles: render.triangles, door: theme.find("cue", "door").length, stone: [...world.texture.image.data.slice(0, 1024)].join()} // prettier-ignore
                }
            }
        }, files.read("test/client/BoxPack.mjs"))
        const seen = {}
        const round = name => {
            for (const light of ["day", "dark"])
                for (const [view, place] of Object.entries(VIEWS)) {
                    page.evaluate(({place, dark}) => standAt(place, dark), {place, dark: light === "dark"})
                    page.screenshot(`${name}-${view}-${light}`)
                }
            // all of it has been drawn, wherever the camera was before
            page.evaluate(place => standAt(place, false), [[5, 6], 100, 0])
            seen[name] = page.evaluate(() => counted())
        }
        const inRoom = name => {
            page.evaluate(() => settle())
            for (const light of ["day", "dark"]) {
                page.evaluate(dark => (moqui.three.village.world.setDark(dark), settle()), light === "dark")
                page.screenshot(`${name}-room-${light}`)
            }
            page.evaluate(() => (moqui.three.village.world.setDark(false), settle()))
            seen[name + " room"] = page.evaluate(() => counted())
        }
        const goIn = () => {
                page.evaluate(room => moqui.three.goIn(room), ROOM)
                page.waitFor(() => !!moqui.three.village.inside)
            },
            goOut = () => {
                page.evaluate(() => moqui.three.goOut())
                page.waitFor(() => !moqui.three.village.inside)
            }
        // what is made once for all rooms is there before anything is counted
        goIn()
        inRoom("first")
        goOut()
        round("before")
        goIn()
        inRoom("before")
        // in the room: the person stands where they stood
        const stood = page.evaluate(async () => {
            const {village} = moqui.three
            village.walker.stand([6, 5], 1)
            const was = [...village.walker.at, village.walker.heading]
            await wear(boxes)
            return {was, is: [...village.walker.at, village.walker.heading], isIn: village.inside.house}
        })
        inRoom("boxes")
        goOut()
        round("boxes")
        const failed = page.evaluate(async () => {
            const {village} = moqui.three
            await wear(broken)
            return {text: village.acts.notice?.text, theme: village.view.theme}
        })
        round("failed")
        page.evaluate(async () => {
            await wear(boxes)
            await wear(null)
        })
        round("after")
        goIn()
        inRoom("after")
        return {seen, stood, failed}
    },
    then({seen, stood, failed}) {
        const brief = ({stone, ...rest}) => rest
        for (const [name, one] of Object.entries(seen)) log.warn(`${name}: ${JSON.stringify(brief(one))}`)
        assert.deepEqual(stood.is, stood.was)
        assert.equal(stood.isIn, ROOM)
        assert.equal(failed.theme, null)
        assert.ok(/Plain boxes could not be loaded/.test(failed.text), failed.text)
        assert.ok(seen.boxes.layers.includes("boxes") && seen.boxes.stone !== seen.before.stone && seen.boxes.door === 1)
        for (const name of ["failed", "after"])
            for (const what of ["geometries", "textures", "owned", "calls", "triangles", "stone", "door"])
                assert.equal(seen[name][what], seen.before[what], `${what} ${name}`)
        for (const what of ["geometries", "textures", "calls", "triangles", "layers"])
            assert.equal(seen["after room"][what], seen["before room"][what], `${what} after in the room`)
    }
})

feature(
    "a mod builds in the street, a picture that it breaks is drawn without it, and put away it leaves nothing with the card",
    {
        when() {
            const page = browser.newPage({user: "john.doe", viewport: {width: 1280, height: 720}, timeout: 60})
            page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver|the mod/)
            page.goto("/qapps/village/Town")
            page.waitFor(() => !!(window.moqui && moqui.three && moqui.three.village))
            page.waitFor(() => moqui.three.village.isFull && !!moqui.three.village.walker.figure)
            const seen = page.evaluate(async () => {
                const {village} = moqui.three,
                    {world, mods, looks, theme} = village,
                    seen = {},
                    settle = async () => {
                        for (let frame = 0; frame < 6; frame++) {
                            world.shaded = 0
                            world.wake()
                            await new Promise(done => setTimeout(done, 60))
                        }
                    },
                    anew = async () => {
                        await village.redraw()
                        while (village.stage.loaded !== "full") await new Promise(done => setTimeout(done, 50))
                        await settle()
                    },
                    counted = () => ({
                        ...world.renderer.info.memory,
                        layers: theme.layers.length,
                        stage: village.stage.group.children.length
                    })
                village.setStill(true)
                // what the camera saw on its way here is not counted: built anew until it is the same twice
                for (let was = null; was !== JSON.stringify(seen.before); seen.before = counted()) {
                    was = JSON.stringify(seen.before) ?? null
                    await anew()
                }
                const apis = {}
                mods.ask = async address => ({default: api => (apis[address] = api)})
                mods.changed(["yard", "barn"].map(id => ({id, client: [`/x/${id}.mjs`], words: ["cheer"], settings: {}})))
                while (Object.keys(apis).length < 2) await new Promise(done => setTimeout(done, 20))
                // each has a box over the head of the person; that of the barn throws as it is drawn, from the third picture on
                let isBroken = false
                for (const [address, api] of Object.entries(apis)) {
                    const {THREE} = api,
                    box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({map: new THREE.DataTexture(new Uint8Array([200, 60, 40, 255]), 1, 1)})) // prettier-ignore
                    box.material.map.needsUpdate = true
                    box.position.set(village.walker.at[0], address.includes("yard") ? 3 : 5, village.walker.at[1])
                    if (address.includes("barn")) box.onBeforeRender = () => { if (isBroken) throw new Error("no paint") } // prettier-ignore
                    api.node("street").add(box)
                }
                const yard = apis["/x/yard.mjs"]
                yard.figure.emote("cheer", {seconds: 2, like: "wave"})
                yard.label("box", {title: "A box", at: [0, 30]})
                await settle()
                seen.with = counted()
                isBroken = true
                await settle()
                seen.broken = {...counted(), out: [...mods.all.values()].filter(({isOut}) => isOut).map(({id}) => id), label: mods.labels().length} // prettier-ignore
                // a node goes with its space, and is there again as the town is built anew
                await anew()
                seen.again = counted()
                mods.changed([])
                await settle()
                seen.after = {...counted(), label: mods.labels().length}
                // a kit of the pack's own comes as arrays alone
                const start = async ({kit}) => {
                    const [bench] = (await kit("../threestatic/kits/street.glb")).values()
                    return {object: {bench: () => bench}}
                }
                looks.ask = async () => ({default: start})
                await village.wear({id: "kit", data: {}, modules: {town: "/x/kit.mjs"}})
                seen.kit = village.acts.notice?.text || "worn"
                return seen
            })
            page.screenshot("mods")
            return {seen}
        },
        then({seen}) {
            for (const [name, one] of Object.entries(seen)) log.warn(`${name}: ${JSON.stringify(one)}`)
            const {before, broken, again, after} = seen,
                card = ({geometries, textures, layers, stage}) => [geometries, textures, layers, stage]
            assert.deepEqual(card(seen.with), [before.geometries + 2, before.textures + 2, before.layers + 1, before.stage + 2])
            assert.deepEqual([card(broken), broken.out, broken.label], [[before.geometries + 1, before.textures + 1, before.layers + 1, before.stage + 1], ["barn"], 1]) // prettier-ignore
            assert.deepEqual(card(again), card(broken))
            assert.deepEqual([card(after), after.label], [card(before), 0])
            assert.equal(seen.kit, "worn")
        }
    }
)
