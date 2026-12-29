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
