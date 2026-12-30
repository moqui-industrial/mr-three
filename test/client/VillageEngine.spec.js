// The village's engine without a server and without a town: what the world (js/world.mjs) draws, when, and what a pointer and a key do to
// it, on one small stage; and how the page and the town are kept together (js/three-boot.js and js/village.mjs), with a stand-in for the
// shell. Frames are counted off by hand, so no time passes. What is drawn is counted and not painted: nobody looks at a pixel here, and the
// test browser draws WebGL in software, where the first picture with each shader is what takes long.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false, viewport: {width: 400, height: 300}})
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head><body><div class='m-layout-page' style='height:80px;overflow:auto'><h2>Orders</h2><form><input name='note'><i role='checkbox'></i></form><button>Find</button><p style='height:900px'></p><h3 id='Late'>Late orders</h3></div></body></html>`
        )
        page.evaluate(async at => {
            for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"])
                WebGL2RenderingContext.prototype[name] = () => {}
            // the engine asks for its library at the address of a server
            const ask = window.fetch
            window.fetch = (what, options) =>
                ask(String(what.url || what).replace(location.origin, "").replace(/^\/threestatic\//, at), options) // prettier-ignore
            const js = at + "js/"
            const [{World}, {THREE}, {walkingKeys}, {gaitOf}, palette] = await Promise.all([
                ...["world", "kit", "keys", "pure/figures"].map(name => import(js + name + ".mjs")),
                fetch(at + "kits/palette.json").then(answer => answer.json())
            ])
            // the frames wait here until they are asked for, 16 milliseconds apart
            let waiting = null,
                now = 1000
            window.requestAnimationFrame = call => ((waiting = call), 1)
            window.cancelAnimationFrame = () => (waiting = null)
            const run = (most, apart = 16) => {
                let ran = 0
                for (; waiting && ran < most; ran++) {
                    const call = waiting
                    waiting = null
                    call((now += apart))
                }
                return ran
            }
            // a pointer that is not there cannot be held
            Element.prototype.setPointerCapture = () => {}
            const told = []
            const build = () =>
                new World({
                    roles: palette.roles,
                    level: "low",
                    onSelect: ({id}) => told.push(id),
                    onGround: ([x, z]) => told.push([Math.round(x), Math.round(z)].join()),
                    onLost: isLost => told.push("lost " + isLost)
                })
            const world = build(),
                box = (id, x, z) => ({id, min: [x - 2, 0, z - 2], max: [x + 2, 5, z + 2]}),
                stage = {
                    group: new THREE.Group(),
                    moves: false,
                    // how much of its time each frame gave to what moves by itself
                    shares: [],
                    update(seconds, {still, lively}) {
                        this.shares.push(still ? 0 : lively)
                        return this.moves && this.shares.at(-1) > 0
                    },
                    fade: ids => told.push("fade " + ids.join())
                },
                // a house, a gate open between its two towers, and a thing without a wall
                blocks = [box("house", -7, -8), box("gate", 4, -14), box("gate", 12, -14)],
                box3 = ({min, max}) => new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))
            stage.targets = [
                {kind: "house", id: "house", box: box3(blocks[0])},
                {kind: "house", id: "gate", box: box3({min: [2, 0, -16], max: [14, 5, -12]})}
            ]
            stage.group.add(new THREE.Mesh(new THREE.BoxGeometry(4, 5, 4), world.material))
            world.followed = {at: [0, 0]}
            world.goal.distance = 14
            world.show({id: "yard", stage, blocks})
            const fire = (type, x, y, more) =>
                world.canvas.dispatchEvent(
                    new PointerEvent(type, {clientX: x, clientY: y, pointerId: 1, pointerType: "mouse", bubbles: true, ...more})
                )
            const press = (key, target = document.body, more, type = "keydown") =>
                target.dispatchEvent(new KeyboardEvent(type, {key, bubbles: true, cancelable: true, ...more}))
            // where a point of the world is in the window
            const spot = (...point) => {
                const {x, y} = new THREE.Vector3(...point).project(world.camera)
                return [(x + 1) * 200, (1 - y) * 150]
            }
            const click = (...at) => (fire("pointerdown", ...at), fire("pointerup", ...at), told.splice(0).join(" "))
            Object.assign(window, {
                world,
                stage,
                told,
                run,
                clock: () => now,
                fire,
                press,
                spot,
                click,
                build,
                walkingKeys,
                gaitOf,
                roles: palette.roles
            })
        }, AT)
    }
})
const AT = "/files/component/mr-three/screen/threestatic/"
let page

feature("the world is drawn while something moves, and does what a pointer and the keys ask", {
    when() {
        const loop = page.evaluate(() => {
            const {renderer} = world,
                {render} = renderer
            const counted = most => {
                const before = world.frames
                run(most)
                return world.frames - before
            }
            const settled = counted(200),
                rest = counted(200),
                {calls} = renderer.info.render
            // what somebody put into the scene cannot be drawn: it is taken out and the rest is drawn, and a fault of our own is told as ever
            let isBroken = true,
                drawn = 0
            renderer.render = () => {
                if (isBroken) throw new Error("no material")
                drawn++
            }
            const faults = [() => false, () => !(isBroken = false)].map(onFault => {
                world.onFault = onFault
                try {
                    world.draw()
                    return drawn
                } catch (err) {
                    return err.message
                }
            })
            // they are counted from here on, not painted
            renderer.render = () => {}
            world.turn(1)
            const turned = counted(400)
            stage.moves = true
            world.wake()
            counted(4)
            const scenery = counted(100)
            world.held = true
            const behind = counted(100)
            world.held = false
            world.still = true
            world.wake()
            const still = counted(100)
            world.turn(1)
            const cut = counted(100)
            stage.moves = world.still = false
            // a browser that rounds its clock gives two frames one time
            world.turn(-1)
            run(5)
            run(5, 0)
            const same = world.rig.position.every(Number.isFinite)
            world.turn(1)
            run(400)
            const yaw = world.rig.now.yaw / (Math.PI / 4)

            // nobody does anything: a while after the last of it the scenery stops, and what changes is one picture
            const {setTimeout} = window,
                waits = []
            performance.now = clock
            window.setTimeout = (then, wait) => waits.push([then, wait])
            Object.assign(world, {rest: 1000, stirred: clock()})
            stage.moves = true
            stage.due = () => 40000
            const paced = what => {
                stage.shares.length = 0
                what()
                const frames = counted(2000),
                    {shares} = stage
                return {frames, full: shares.filter(share => share === 1).length, jump: Math.max(...shares.map((share, at) => Math.abs(share - (shares[at - 1] ?? share)))), last: shares.at(-1)} // prettier-ignore
            }
            const stops = paced(() => world.wake()),
                once = what => (what(), counted(100)),
                [then, wait] = waits.at(-1),
                changes = [
                    () => {},
                    () => world.wake(),
                    () => world.setDark(true),
                    () => window.dispatchEvent(new Event("resize")),
                    then,
                    () => ((world.held = true), world.wake()),
                    // what is typed and clicked in a page over the town
                    () => (press("k"), fire("pointermove", 9, 9)),
                    () => ((world.stirred = -9999), (world.held = false), world.wake())
                ].map(once),
                goes = paced(() => press("k")),
                wakes = [
                    () => fire("pointermove", 10, 9),
                    () => fire("pointermove", 10, 9),
                    () => fire("pointerdown", 10, 9),
                    () => world.canvas.dispatchEvent(new WheelEvent("wheel", {deltaY: 0, bubbles: true, cancelable: true})),
                    () => document.querySelector("input").dispatchEvent(new FocusEvent("focus"))
                ].map(what => ((world.stirred = -9999), what(), world.isAwake))
            fire("pointerup", 10, 9)
            // somebody walks, and what a frame takes is measured
            world.stirred = -9999
            const walker = {left: 60, update: () => --walker.left > 0},
                // one that throws with every frame stops neither the frame nor who comes after it
                broken = {update() { throw new Error("no bone") }} // prettier-ignore
            const {error} = console,
                said = []
            console.error = (...all) => said.push(all.join(" "))
            for (const actor of [broken, walker]) world.actors.add(actor)
            const walks = paced(() => world.wake())
            world.actors.clear()
            console.error = error
            world.measure(4000)
            const measured = counted(200)
            run(400)
            window.setTimeout = setTimeout
            delete performance.now
            delete stage.due
            stage.moves = false
            told.length = 0
            renderer.render = render
            return {same, settled, rest, calls, turned, scenery, behind, still, cut, yaw, stops, wait, changes, goes, wakes, walks, said, measured, faults} // prettier-ignore
        })
        const input = page.evaluate(() => {
            const {goal} = world
            world.look({yaw: 0, distance: 30}, true)
            run(5)
            told.length = 0
            const house = click(...spot(-7, 2, -6)),
                tower = click(...spot(4, 2, -12)),
                gate = click(...spot(8, 0, -14)),
                ground = click(...spot(3, 0, 4))
            world.rig.faded = ["house"]
            const faded = click(...spot(-7, 2, -6))
            world.rig.faded = []
            // a drag turns the view and chooses nothing
            fire("pointerdown", 200, 150)
            fire("pointermove", 230, 150)
            fire("pointermove", 260, 150)
            fire("pointerup", 260, 150)
            // the other buttons of a mouse choose nothing, and turn it as the first does
            const others = [1, 2].map(button => {
                for (const type of ["pointerdown", "pointerup"]) fire(type, ...spot(-7, 2, -6), {button})
                return told.splice(0).length
            })
            const drag = {yaw: goal.yaw, distance: goal.distance, told: told.splice(0).length}
            drag.others = others
            const second = {pointerId: 2, pointerType: "touch"}
            fire("pointerdown", 150, 150, {pointerType: "touch"})
            fire("pointerdown", 250, 150, second)
            fire("pointermove", 350, 150, second)
            fire("pointerup", 350, 150, second)
            fire("pointerup", 150, 150, {pointerType: "touch"})
            const pinch = {distance: goal.distance, told: told.splice(0).length}
            for (let turn = 0; turn < 40; turn++)
                world.canvas.dispatchEvent(new WheelEvent("wheel", {deltaY: -60, cancelable: true}))
            const near = goal.distance
            // one finger turns the view. Where it is tried that it pans, the ground it is on stays under it, and under the middle of two,
            // which turn it as they turn; and whoever then walks is looked at again
            const touch = (type, x, y, pointerId = 1) => fire(type, x, y, {pointerType: "touch", pointerId}),
                under = (x, y) => {
                    const {origin, direction} = world.ray(x, y),
                        far = origin.y / -direction.y
                    return [origin.x + direction.x * far, origin.z + direction.z * far]
                },
                slip = (...ways) => Math.hypot(...[0, 1].map(axis => ways[0][axis] - ways[1][axis]))
            const pull = () => {
                world.look({yaw: 0, distance: 30}, true)
                run(5)
                touch("pointerdown", 200, 200)
                touch("pointermove", 215, 200)
                const from = under(215, 200)
                touch("pointermove", 290, 240)
                run(300)
                return [+goal.yaw.toFixed(2), +goal.distance.toFixed(1), slip(from, under(290, 240)) < 0.01]
            }
            const fingers = [pull()]
            touch("pointerup", 290, 240)
            world.setPans(true)
            fingers.push(pull())
            touch("pointerdown", 290, 140, 2)
            const middle = under(290, 190)
            // a quarter turn as the clock goes, and twice as far apart
            touch("pointermove", 390, 240, 2)
            touch("pointermove", 190, 240)
            run(400)
            fingers.push([+goal.yaw.toFixed(2), +goal.distance.toFixed(1), slip(middle, under(290, 240)) < 0.01])
            touch("pointerup", 390, 240, 2)
            touch("pointerup", 190, 240)
            const away = Math.hypot(...world.rig.away)
            world.followed.at = [0, -1]
            world.wake()
            run(2)
            fingers.push([away > 2, Math.hypot(...world.rig.away) / away > 0.98, told.splice(0).length])
            run(300)
            fingers.push(world.rig.aimed.map(Math.round).join())
            world.followed.at = [0, 0]
            world.setPans(false)
            // the drawing goes and comes back
            world.canvas.dispatchEvent(new Event("webglcontextlost", {cancelable: true}))
            run(5)
            const frames = world.frames
            world.wake()
            run(5)
            const lost = world.frames - frames
            world.canvas.dispatchEvent(new Event("webglcontextrestored"))
            run(5)
            const lose = {lost, back: world.frames > frames, told: told.splice(0).join()}
            // held keys, a field that has the focus, and what is let go
            const steered = [],
                keys = walkingKeys({isOn: () => true, steer: (way, {run}) => steered.push(way ? way.map(x => +x.toFixed(2)) + (run ? " run" : "") : "stop")}) // prettier-ignore
            press("w", document.querySelector("input"))
            const dialog = document.body.appendChild(Object.assign(document.createElement("div"), {className: "q-dialog"}))
            press("w")
            dialog.remove()
            // one that is only touched goes a step before it stops
            const {setTimeout} = window,
                waits = []
            window.setTimeout = (then, wait) => waits.push([then, wait])
            press("w")
            press("w", document.body, {}, "keyup")
            window.setTimeout = setTimeout
            const tap = [steered.join(";"), waits.length, waits[0][1] > 60]
            waits[0][0]()
            tap.push(steered.splice(0).join(";"))
            press("w")
            press("ArrowRight")
            press("D", document.body, {shiftKey: true})
            press("k", document.body, {metaKey: true})
            keys.end()
            press("w")
            // a browser that gives no WebGL
            const {getContext} = HTMLCanvasElement.prototype
            HTMLCanvasElement.prototype.getContext = () => null
            let code = ""
            try {
                build()
            } catch (err) {
                code = err.code
            }
            HTMLCanvasElement.prototype.getContext = getContext
            // the legs take over from each other without a jump
            const gaits = Array.from({length: 105}, (_, at) => gaitOf(at / 20)),
                jumps = gaits.filter(({idle, walk, run, seconds}, at) => {
                    const last = gaits[Math.max(0, at - 1)]
                    return Math.abs(idle + walk + run - 1) > 1e-9 || Math.abs(run - last.run) > 0.1 || Math.abs(seconds - last.seconds) > 0.2 // prettier-ignore
                })
            const canvases = document.querySelectorAll("canvas[data-no-analytics]").length
            world.dispose()
            return {
                ...{house, tower, gate, ground, faded, drag, pinch, near, fingers, lose, tap, steered, code, jumps: jumps.length},
                canvases: [canvases, document.querySelectorAll("canvas").length]
            }
        })
        return {loop, input}
    },
    then({loop, input}) {
        const {same, settled, calls, rest, turned, scenery, behind, still, cut, yaw, stops, wait, changes, goes, wakes, walks, said, measured, faults} = loop // prettier-ignore
        same == true
        faults == ["no material", 1]
        settled < 5
        calls == 1
        rest == 0
        // a second and a half, with a gentle end, and a little more for a wall on the way
        turned > 20
        turned < 150
        scenery >= 45
        scenery <= 55
        behind <= 1
        still <= 2
        cut <= 2
        Math.abs(yaw - 2) < 0.001
        // about 30 pictures a second: one second as ever, and two in which it stops
        assert.ok(stops.frames > 85 && stops.frames < 100 && stops.full > 28 && stops.full < 35, JSON.stringify(stops))
        // a key is a second in which it goes on, and one in which it stops again
        assert.ok(goes.frames > 55 && goes.frames < 70, JSON.stringify(goes))
        assert.deepEqual([stops.last, goes.last], [0, 0])
        stops.jump < 0.03
        goes.jump < 0.03
        wait == 40000
        assert.deepEqual(changes, [0, 1, 1, 1, 1, 1, 0, 1])
        assert.deepEqual(wakes, [true, false, true, true, true])
        walks.frames > 140
        said == ["Village Error: no bone"]
        measured == 200
        const {house, tower, gate, ground, faded, drag, pinch, near, fingers, lose, tap, steered, code, jumps, canvases} = input
        house == "house"
        tower == "gate"
        gate == "8,-14"
        ground == "3,4"
        faded != "house"
        drag.yaw < -0.2
        assert.deepEqual([drag.distance, drag.told, drag.others], [30, 0, [0, 0]])
        pinch.distance == 15
        pinch.told == 0
        near == 6
        const quarter = +(Math.PI / 2).toFixed(2)
        assert.deepEqual(fingers, [[-0.54, 35.2, false], [0, 30, true], [quarter, 15, true], [true, true, 0], "0,0,-1"])
        assert.deepEqual(lose, {lost: 0, back: true, told: "lost true,lost false"})
        assert.deepEqual(tap, ["0,-1", 1, true, "0,-1;stop"])
        assert.deepEqual(steered, ["0,-1", "0.71,-0.71", "0.89,-0.45 run", "stop"])
        code == "webgl"
        jumps == 0
        assert.deepEqual(canvases, [1, 0])
    }
})

feature("a screen over the town takes the focus, and Esc leaves it unless something was typed or chosen", {
    when() {
        page.evaluate(at => {
            const node = document.createElement("script"),
                log = (window.log = []),
                // the page's look each time its recording was ended
                ended = (window.ended = [])
            node.type = "application/json"
            node.id = "moqui-config"
            node.textContent = JSON.stringify({three: {base: at, world: true}})
            document.body.append(node)
            // what is asked for has no answer until there is one here
            Object.assign(window, {asked: [], answers: {}})
            window.moqui = {
                t: (text, values) => text.replace(/##\w+$/, "").replace(/{(\w+)}/g, (_, name) => values[name]),
                back: {push: () => () => {}},
                // the button in the header, as the shell has it
                shellIndicators: {set: (key, one) => (window.wayOut = one), remove: () => (window.wayOut = null)},
                rum: {endReplay: () => ended.push(classes())},
                request: url => {
                    const name = url.replace("/qapps/village/", "").split("?")[0]
                    asked.push(name)
                    if (typeof answers[name] === "number") return Promise.reject(Object.assign(new Error("No " + name), {status: answers[name]})) // prettier-ignore
                    return name in answers ? Promise.resolve({json: answers[name]}) : new Promise(() => {})
                },
                webrootVue: {
                    linkBasePath: "/qapps",
                    currentLinkUrl: "/qapps/AppList",
                    userId: "ANN",
                    addUrlListener: listener => (window.go = url => listener((moqui.webrootVue.currentLinkUrl = url))),
                    setUrl: url => (log.push(url), go(url)),
                    setPreference() {},
                    $watch: () => () => {},
                    $q: {dialog: ({message}) => (log.push(message), {onOk: leave => (window.leave = leave)})}
                }
            }
            window.classes = () => document.body.className.trim()
        }, AT)
        page.addScript(AT + "js/three-boot.js")
        return page.evaluate(async () => {
            const {three} = moqui,
                frame = document.querySelector(".m-layout-page"),
                field = frame.querySelector("input"),
                button = frame.querySelector("button"),
                put = target => target.dispatchEvent(new Event("input", {bubbles: true}))
            const outside = [log.length, classes(), ended.length]
            // gone elsewhere before the town has come: the page is as if it had never been asked for
            go("/qapps/village/Town")
            const load = three.loading
            go("/qapps/Sales")
            const early = [classes(), three.framed, !!three.loading, await load, document.querySelectorAll("canvas").length, three.failed] // prettier-ignore

            three.village = {at: (path, isTown) => log.push(path + (isTown ? " town" : "")), close: () => log.push("closed")}
            go("/qapps/village/Town?a=b")
            const town = classes()
            go("/qapps/village")
            frame.scrollTop = 300
            go("/qapps/Sales")
            const screen = [classes(), frame.scrollTop]
            const wayBack = () => document.querySelector(".m-three-return")
            for (let wait = 0; wait < 80 && !(document.activeElement.tagName === "H2" && wayBack()); wait++)
                await new Promise(done => setTimeout(done, 5))
            const focus = document.activeElement.textContent,
                before = log.splice(0),
                way = wayBack(),
                bar = [!way.hidden],
                // what of the town stands beside a page is not counted as the page's
                beside = [...document.querySelectorAll("body > :is(button, canvas):not([data-no-analytics])")].length
            three.back()
            const back = log.splice(0)
            bar.push(way.hidden)
            // typed in the field that has the focus, then beside it, with Esc held down and let go
            go("/qapps/Sales")
            field.focus()
            put(field)
            log.length = 0
            three.back()
            const inField = log.splice(0)
            // an address that names a heading further down leads to that, and to the first where there is no such one
            const named = ["Late", "Gone"].map(id => {
                field.form.dispatchEvent(new Event("submit", {bubbles: true}))
                go("/qapps/village/Town")
                document.activeElement.blur()
                go("/qapps/Sales#" + id)
                return document.activeElement.textContent + (frame.scrollTop ? " below" : "")
            })
            field.focus()
            put(field)
            log.length = 0
            button.focus()
            press("Escape")
            three.back()
            const asks = [log.length]
            press("Escape", document.body, {}, "keyup")
            await new Promise(done => setTimeout(done))
            asks.push(...log.splice(0))
            leave()
            const left = log.splice(0)
            // a box of the shell's that is chosen, by a click or by the Space key, and a form that was sent
            const chosen = ["click", "keyup"].map(type => {
                go("/qapps/Sales")
                const box = frame.querySelector("[role=checkbox]")
                if (type === "click") box.click()
                else press(" ", box, {}, type)
                log.length = 0
                three.back()
                return log.splice(0).join()
            })
            field.form.dispatchEvent(new Event("submit", {bubbles: true}))
            three.back()
            const sent = log.splice(0)
            // a page of text is read again by what is pressed in it: the focus goes to the walk it opened, to what was done, or to what is there now
            const soon = window.setTimeout,
                written = frame.innerHTML,
                again = async (pressed, html) => {
                    frame.querySelector(pressed).focus()
                    frame.querySelector(pressed).click()
                    await new Promise(done => setTimeout(done))
                    frame.innerHTML = html
                    for (let wait = 0; wait < 60 && document.activeElement === document.body; wait++) await new Promise(done => setTimeout(done, 5)) // prettier-ignore
                    return document.activeElement.textContent
                },
                read = '<a href="?townWalk=round">Read it</a><button>Start</button>'
            moqui.focusBack = {place: () => "place", find: () => frame.querySelector("button")}
            window.setTimeout = (run, ms, ...rest) => soon(run, ms === 60 ? 0 : ms, ...rest)
            go("/qapps/village/Directory")
            frame.innerHTML = read
            frame.querySelector("a").addEventListener("click", event => event.preventDefault())
            const texts = [
                await again("a", '<h6 id="TownWalk-round">Round</h6><button>Stop</button>'),
                await again("button", '<span id="TownDone">It runs</span><button>Stop</button>'),
                await again("button", "<button>Start</button>")
            ]
            window.setTimeout = soon
            frame.innerHTML = written
            log.length = 0
            // what a tab keeps is one user's
            three.store.write({at: [1, 2]})
            const mine = three.store.read().at
            moqui.webrootVue.userId = "BOB"
            const theirs = three.store.read().at
            moqui.webrootVue.userId = "ANN"
            // the town cannot be drawn any more: said to who looked at it, and not to who has a screen open
            const {error} = console,
                fail = url => {
                    three.village = {at() {}, close: () => log.push("closed")}
                    go(url)
                    log.length = 0
                    three.fail(new Error("gone"), "Here is the map.")
                    return [...log.splice(0), three.said]
                }
            console.error = () => {}
            const failed = [fail("/qapps/Sales"), fail("/qapps/village/Town")]
            console.error = error
            const end = classes()
            // the way out in the header: over a screen that one stays as it is, in the town there is the map, and then neither has the button
            const exits = ["/qapps/Sales", "/qapps/village/Town?room=barn"].map(url => {
                three.village = {at() {}, close: () => log.push("closed")}
                go(url)
                log.length = 0
                const {place, action} = wayOut
                action()
                return [place, ...log.splice(0), classes(), three.village, three.framed, three.room, !!three.store.read().on, wayOut]
            })
            exits.push(document.activeElement === frame)
            // a page loaded anew with the town behind it: its recording ends before anything of the town is to be seen
            ended.length = 0
            three.store.write({on: true})
            go("/qapps/Sales")
            const anew = [...ended.splice(0), classes()]
            three.store.write({on: false})
            go("/qapps/AppList")
            // while the person is in a meeting the town is closed, and what lies behind the page and the way back are the meeting's: its frame stays
            const theirBar = Object.assign(document.createElement("button"), {className: "m-three-return"})
            document.body.append(theirBar)
            moqui.threeVenue = {isOn: true, meeting: {place: {chatRoomId: "ROOM"}}}
            three.village = {goInto: room => log.push(room), close: () => log.push("closed")}
            document.body.className = "m-three-on m-page-framed"
            log.length = 0
            go("/qapps/village/Town")
            const aside = [...log.splice(0), three.village, three.framed, classes()]
            theirBar.remove()
            delete moqui.threeVenue
            document.body.className = ""
            return {outside, anew, beside, early, town, screen, focus: [focus, ...named], before, back, bar, inField, asks, left, chosen, sent, texts, mine, theirs, failed, end, exits, aside} // prettier-ignore
        })
    },
    then({
        outside,
        anew,
        beside,
        early,
        town,
        screen,
        focus,
        before,
        back,
        bar,
        inField,
        asks,
        left,
        chosen,
        sent,
        texts,
        mine,
        theirs,
        failed,
        end,
        exits,
        aside
    }) {
        assert.deepEqual(outside, [0, "", 0])
        assert.deepEqual(anew, ["", "m-three-on m-page-framed m-three-returns"])
        beside == 0
        assert.deepEqual(early, ["", false, false, null, 0, ""])
        town == "m-three-on m-three-town"
        assert.deepEqual(screen, ["m-three-on m-page-framed", 0])
        assert.deepEqual(focus, ["Orders", "Late orders below", "Orders"])
        assert.deepEqual(before, ["/qapps/village/Town town", "/qapps/Sales"])
        assert.deepEqual(back, ["/qapps/village/Town", "/qapps/village/Town town"])
        assert.deepEqual(bar, [true, true])
        assert.deepEqual(inField, [])
        assert.deepEqual(asks, [0, "What you typed here is not saved."])
        assert.deepEqual(left, back)
        assert.deepEqual(chosen, [asks[1], asks[1]])
        assert.deepEqual(sent, back)
        assert.deepEqual(texts, ["Round", "It runs", "Start"])
        assert.deepEqual([mine, theirs], [[1, 2], undefined])
        assert.deepEqual(failed, [
            ["closed", ""],
            ["closed", "/qapps/village/Map", "Here is the map."]
        ])
        end == ""
        assert.deepEqual(exits, [
            ["screen", "closed", "", null, false, "", false, null],
            ["screen", "closed", "/qapps/village/Map", "", null, false, "", false, null],
            true
        ])
        assert.deepEqual(aside, ["ROOM", "closed", null, false, "m-three-on m-page-framed m-three-returns"])
    }
})

feature("the town has the person at the house of the open screen, takes what the server says, and gives up when it cannot draw", {
    when() {
        return page.evaluate(async at => {
            const {three} = moqui,
                turn = () => new Promise(done => setTimeout(done)),
                layout = await (await fetch(at.replace("screen/threestatic/", "mod/millrace/world/exterior.json"))).json(),
                isHere = ({id}) => ["counting", "bargain", "barn"].includes(id)
            const viewOf = (doors, choices = {}) => ({
                ...{world: "millrace", title: "Millrace", roles, names: "app", choices, districts: layout.districts},
                layout: {...layout, houses: layout.houses.filter(isHere), views: [], paths: [], lots: []},
                houses: layout.houses.filter(isHere).map(({id, number, title, app, district}) => ({
                    ...{id, number, title, district, appTitle: app, door: doors[id] || "open"},
                    path: doors[id] ? undefined : app
                }))
            })
            const waits = value => ({baskets: [{house: "bargain", state: "ok", parcels: [{state: "ok", value}]}]})
            sessionStorage.clear()
            answers = {"Map/town": viewOf({}), "Map/baskets": waits(3), "Town/street": {handoffs: []}}
            go("/qapps/village/Town")
            // turned on in the map while the engine came: the town was asked for before that
            moqui.threePaths = {user: "ANN", ids: ["trade"], since: performance.now()}
            const village = await three.enter(),
                {world, walker, state, stage} = village,
                {counting, bargain} = Object.fromEntries(village.town.houses.map(house => [house.id, house])),
                isAt = ({step}) => Math.hypot(walker.goal[0] - step[0], walker.goal[1] - step[1]) < 0.1
            // nothing is painted, and no fade is waited for
            world.renderer.render = () => {}
            world.canvas.animate = null
            // the rest of the town comes a step at a time and asks for the street as it is whole: before all that is counted here, and its
            // level is judged further down
            village.judge = () => {}
            await stage.stages.full
            await turn()
            delete village.judge
            village.isFull = false
            // a path that is not offered is not turned on, and leaves what is kept
            village.togglePath("sale")
            const starts = [isAt({step: village.space.entry.at}), village.left, stage.marks.get("bargain").count, moqui.threePaths.ids.join()], // prettier-ignore
                fading = new Set(world.space.blocks.map(({id}) => id.replace(/ .*/, "")))
            // the paths of the business are one mesh over the stones, built again for the view from high up and for another light, given back
            const line = [counting.step, [0, 12], bargain.step],
                owned = stage.owned.size,
                over = [],
                ribbons = new Set()
            // nearer than the stones it lies on, and drawn before all that is seen through
            const isOver = ({material, renderOrder}) =>
                material.polygonOffset && material.polygonOffsetUnits < 0 && renderOrder < 0
            const lay = what => {
                what()
                ribbons.add(stage.ribbon)
                over.push(!stage.ribbon || isOver(stage.ribbon))
                return stage.group.getObjectsByProperty("name", "paths").length
            }
            const paths = [
                lay(() =>
                    stage.setPaths([{mark: "order", stops: [{at: "bargain", number: 1}], legs: [{parts: [{line, long: 40}]}]}])
                ),
                lay(() => (world.look({distance: 160}, true), run(1))),
                lay(() => world.setDark(true)),
                lay(() => stage.setPaths(null)),
                ribbons.size,
                stage.owned.size - owned
            ]
            world.look({distance: 12}, true)
            world.setDark(false)
            // nothing is drawn or asked for behind a screen, wherever it was opened from
            log.length = 0
            go("/qapps/Sales")
            const behind = [isAt(bargain), state.house, world.held, village.data.asleep]
            // back in the town: what became of a right, a door and a choice meanwhile
            answers["Map/town"] = viewOf({counting: "shuttered"}, {still: true, walk: true})
            asked.length = 0
            go("/qapps/village/Town")
            await turn()
            const back = [world.held, village.left, asked.includes("Map/town"), village.byId.get("counting").door, world.still, walker.still, walker.whole] // prettier-ignore
            // the key that does what is offered: an open door, and one that is not
            run(300)
            const acts = [state.action.kind, village.act(), log.splice(0).join()]
            go("/qapps/village/Town")
            village.goTo("counting", {instant: true})
            run(60)
            acts.push(isAt(counting), state.action.kind, village.act(), log.length)
            // into the yard behind the gates that are shut, as nobody there lets them in: as far as these. And in, once a house there is open
            const goesTo = at => (village.goTo(at, {instant: true}), walker.at.map(Math.round).join())
            // nor over the ridge, whose foot is in that yard. The prompt says why they stand there
            const gates = [goesTo([-4, -34]), goesTo([2, -55])]
            run(60)
            gates.push(state.action?.kind)
            village.data.town = {...village.view, houses: [...village.view.houses, {id: "winding", door: "open"}]}
            village.heard("town")
            gates.push(walker.at.map(Math.round).join(), goesTo([-4, -34]))
            // and put before the gates as these are shut again
            village.data.town = viewOf({counting: "shuttered"}, {still: true, walk: true})
            village.heard("town")
            gates.push(walker.at.map(Math.round).join())
            // the level: measured from the top once the town is seen, whatever was chosen before
            three.setLevel("low")
            village.setLevel("low")
            three.setLevel("")
            const levels = []
            village.isFull = true
            // covered by other windows, it is given a frame a second though one takes it 3 ms: nothing is said of the device yet
            world.measure = () => Promise.resolve([1000])
            levels.push(world.cost() > 0)
            world.cost = () => 3
            document.dispatchEvent(new Event("visibilitychange"))
            await turn()
            levels.push(three.measured(), stage.level)
            // where one frame takes it nearly as long, it is the device
            world.cost = () => 900
            window.dispatchEvent(new Event("focus"))
            await turn()
            levels.push(three.measured())
            three.setLevel("")
            world.measure = () => (levels.push(world.level), Promise.resolve([world.level === "high" ? 40 : 20]))
            window.dispatchEvent(new Event("focus"))
            await turn()
            levels.push(three.level(), three.measured(), stage.level)
            three.setLevel("")
            // a level that is chosen while it measures is kept, however slow the device is
            world.measure = time => (time === 1000 && village.setLevel("high"), Promise.resolve([900]))
            window.dispatchEvent(new Event("focus"))
            await turn()
            levels.push(three.level(), three.measured(), stage.level)
            village.setLevel("medium")
            three.setLevel("")
            // what stands in the street: asked for once the town is whole, not behind a screen; a thing that says something is offered by its
            // title and has a card, and one that says nothing has neither. What is on the ridge is looked at from where the person is
            village.judge = () => {}
            const near = id => (village.goTo(id, {instant: true}), run(60), [state.action?.label, village.act(), state.looking]),
                cart = {
                    cart: "cart-bills",
                    house: "counting",
                    way: "procurement",
                    state: "ok",
                    value: 3,
                    label: "Bills to pay",
                    text: "3 bills"
                },
                street = [near("cart-bills")]
            answers["Town/street"] = {handoffs: [cart], terrace: {organization: {name: "Mill", text: "You work in Mill"}}}
            asked.length = 0
            village.at("/qapps/Sales", false)
            street.push(asked.includes("Town/street"))
            village.at("/qapps/village/Town", true)
            await turn()
            street.push(asked.filter(name => name === "Town/street").length, !!stage.standing, near("cart-bills"))
            const stood = walker.goal.join()
            village.choose({kind: "thing", id: "ridge-banner"})
            street.push(state.looking, walker.goal.join() === stood, village.toldAt({id: "ridge-banner", kind: "banner"}).title)
            village.choose({kind: "thing", id: "ridge-hourglass"})
            village.standing.show({handoffs: []})
            street.push(state.looking, !!stage.standing)
            // refused by the server, and the drawing lost: once it is waited for, twice is too often
            const {fail} = three,
                {error} = console
            console.error = () => {}
            three.fail = (err, said) => log.push(said)
            // a visitor: of all that is asked for the town alone is not refused, so one forgotten question would close it. They go to an app's page,
            // to the works and back, and stay for a while; and once the town is refused too, as their right ended, it closes
            const {houses, ...rest} = viewOf({counting: "shuttered"})
            answers = new Proxy({"Map/town": {...rest, visit: true, houses: houses.map(({path, appTitle, ...house}) => ({...house, door: "shuttered"}))}}, {has: () => true, get: (own, name) => own[name] || 403}) // prettier-ignore
            await village.data.renew()
            // as in a village that a visitor opened: what was asked for before has no answer here
            village.tracker.due = 0
            asked.length = 0
            for (const path of ["/qapps/village/Map", "/qapps/village/Town", "/qapps/village/Town?walk=welcome"]) go(path)
            await turn()
            const waited = Math.round((village.data.due - Date.now()) / 60000)
            village.data.hurry()
            await turn()
            const visit = [village.isVisit, asked.join(), waited, log.splice(0).join()]
            answers["Map/town"] = 403
            village.data.hurry()
            await turn()
            const refused = log.splice(0).length
            answers = {"Map/town": viewOf({})}
            const lose = type => world.canvas.dispatchEvent(new Event("webglcontext" + type, {cancelable: true}))
            lose("lost")
            lose("restored")
            const once = log.length,
                {now: clock} = Date
            // one that comes hours after the last is one alone
            Date.now = () => clock() + 7200000
            lose("lost")
            lose("restored")
            const soon = log.length
            three.fail = fail
            lose("lost")
            const lost = [once, soon, log.splice(0).join(), three.said, !!three.village, document.querySelectorAll("canvas").length] // prettier-ignore
            // and a browser that gives no WebGL
            const {getContext} = HTMLCanvasElement.prototype
            HTMLCanvasElement.prototype.getContext = () => null
            // what listens to the shell is let go
            let listening = 0
            moqui.webrootVue.$watch = () => (listening++, () => listening--)
            go("/qapps/village/Town")
            await three.loading
            Date.now = clock
            HTMLCanvasElement.prototype.getContext = getContext
            console.error = error
            // a house that cannot be put up stands plain, and so do all the others
            const {TownStage} = await import(at + "js/town-stage.mjs"),
                {theme} = village
            // a part of a house that is called hands is not taken for those of the clock, nor in their place
            const ordinary = theme.find("building", "house"),
                vane = {name: "hands", at: [0, 1, 0], turns: [0, 1, 0]},
                off = theme.add("pack", {building: {counting: (house, how) => { const made = ordinary(house, how); return {...made, moves: [{...vane, mesh: made}]} }}}, "office"), // prettier-ignore
                named = TownStage.make(world, {view: viewOf({}), town: village.town, theme, report() {}}),
                {moving} = named.built.get("counting"),
                [[, turning]] = moving
            named.update(0.1, {lively: 1})
            const turns = [moving.has("hands"), turning.pivot.rotation.y > 0]
            named.dispose()
            off()
            const broken = Object.create(theme, {merged: {value: (slot, ...keys) => { if (keys.includes("barn")) throw new Error("no plan"); return theme.merged(slot, ...keys) }}}), // prettier-ignore
                said = [],
                other = TownStage.make(world, {view: viewOf({}), town: village.town, theme: broken, report: (id, err) => said.push(`${id}: ${err.message}`)}), // prettier-ignore
                put = [[...other.built.keys()].sort().join(), said.join()]
            other.dispose()
            return {
                put,
                turns,
                fading: [...fading].sort(),
                starts,
                paths,
                over,
                behind,
                back,
                acts,
                gates,
                levels,
                street,
                visit,
                refused,
                lost,
                none: [three.said, listening]
            }
        }, AT)
    },
    then({put, turns, fading, starts, paths, over, behind, back, acts, gates, levels, street, visit, refused, lost, none}) {
        assert.deepEqual(fading, ["bargain", "barn", "counting", "fountain", "tree", "works"])
        assert.deepEqual(starts, [true, null, 3, "trade"])
        turns == [false, true]
        put == ["bargain,barn,counting", "barn: no plan"]
        assert.deepEqual(paths, [1, 1, 1, 0, 4, 0])
        assert.deepEqual(over, [true, true, true, true])
        assert.deepEqual(behind, [true, "bargain", true, true])
        assert.deepEqual(back, [false, "bargain", true, "shuttered", true, true, true])
        assert.deepEqual(acts, ["open", true, "/qapps/Sales", true, "closed", true, 0])
        assert.deepEqual(gates, ["6,-24", "6,-24", "closed", "6,-24", "-4,-34", "6,-24"])
        // a moment to get ready, then a second at each level that is too slow
        assert.deepEqual(levels, [true, "", "high", "low", "high", "high", "medium", "", "medium", "medium", "high", "", "high"])
        assert.deepEqual(street, [[null, false, null], false, 1, true, ["Bills to pay", true, "cart-bills"], "ridge-banner", true, "Mill", null, false]) // prettier-ignore
        assert.deepEqual(visit, [true, "Map/town,Map/town", 5, "/qapps/village/Town"])
        refused == 1
        assert.deepEqual(lost, [0, 0, "/qapps/village/Map", "The town could not be drawn any more, so here is the map.", false, 0]) // prettier-ignore
        assert.deepEqual(none, ["This browser cannot draw the town, so here is the map.", 0])
    }
})
