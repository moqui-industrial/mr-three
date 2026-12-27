// Walking in the town, with no server and nothing drawn: the ways over the walk grid (js/pure/walk.mjs) between all doors, the person who
// goes them (js/walker.mjs), and the camera that goes with them (js/pure/camera.mjs).
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage()
        page.setContent("<!doctype html><html><body></body></html>")
        page.evaluate(async at => {
            const js = at + "screen/threestatic/js/"
            const [layout, walk, camera, planting, {blocksOf}, walker] = await Promise.all(
                ["pure/layout", "pure/walk", "pure/camera", "pure/planting", "pure/blocks", "walker"].map(
                    name => import(js + name + ".mjs")
                )
            )
            const town = layout.readLayout(await (await fetch(at + "mod/millrace/world/exterior.json")).json()),
                trees = planting.placeTrees(town),
                grid = layout.walkGrid(town, {trees}),
                space = {town, grid, entry: {at: town.anchors[0].at, heading: Math.PI}},
                free = at => grid.isFree(...grid.cellOf(at)),
                // what the town has there, whatever the grid says of it: the gate and the steps are walked through
                solid = [...town.lots, ...town.houses.filter(({gate, build}) => !gate && build?.kind !== "forum")].map(
                    ({box}) => box
                ),
                stands = ([x, z]) =>
                    solid.some(({min, max}) => x > min[0] && x < max[0] && z > min[1] && z < max[1]) ||
                    trees.some(({at}) => (at[0] - x) ** 2 + (at[1] - z) ** 2 < 0.09)
            // so many seconds of somebody's walk, twenty times a second; each(seconds) is called after every step of it
            const live = (person, seconds, each = () => {}) => {
                for (let at = 0; at < seconds * 20; at++) {
                    const goes = person.update(1 / 20)
                    if (each(1 / 20, goes) === false) return at / 20
                }
                return Infinity
            }
            Object.assign(window, {layout, walk, camera, blocksOf, walker, town, trees, grid, space, free, stands, live})
        }, "/files/component/mr-three/")
    }
})
let page

feature("a way leads from the gate to every door and from door to door, clear of all that stands there, and is found in 5 ms", {
    when() {
        return page.evaluate(() => {
            const ways = walk.waysOf(town, grid),
                doors = town.houses.map(({id, step}) => ({id, at: step})),
                [gate, ...anchors] = town.anchors,
                faults = []
            // of the ways between two doors every third one, there or back
            let longest = {length: 0}
            const pairs = [
                [gate, [...anchors, ...doors]],
                ...doors.map((from, index) => [from, doors.filter((_, at) => (at + index) % 6 === (at > index ? 1 : 3))])
            ]
            // and straight at some of the trees
            for (const {
                at: [x, z]
            } of trees.slice(0, 9)) {
                const [from, to] = [-3, 3].map(by => ({id: `beside a tree ${x}`, at: [x + by, z]}))
                if (free(from.at) && free(to.at)) pairs.push([from, [to]])
            }
            pairs.forEach(([from, rest]) =>
                rest.forEach(to => {
                    const way = ways.find(from.at, to.at)
                    if (!way) {
                        faults.push(`${from.id} to ${to.id}: none`)
                        return
                    }
                    if (way.length > longest.length) longest = {...way, from, to}
                    let last = null
                    way.line.forEach((point, at) => {
                        if (!at) return
                        const [[ax, az], [bx, bz]] = [way.line[at - 1], point],
                            heading = Math.atan2(bx - ax, bz - az)
                        const parts = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5)
                        for (let part = 0; part <= parts; part++)
                            if (stands([ax + ((bx - ax) * part) / parts, az + ((bz - az) * part) / parts]))
                                faults.push(`${from.id} to ${to.id}: a wall`)
                        if (last !== null && Math.abs(walk.turnTo(last, heading)) > 1)
                            faults.push(`${from.id} to ${to.id}: a corner`)
                        last = heading
                    })
                })
            )
            const times = Array.from({length: 5}, () => {
                const start = performance.now()
                ways.find(longest.from.at, longest.to.at)
                return performance.now() - start
            })
            // the streets are kept to: of the way from the barn to the counting house hardly anything is off them
            const step = id => town.houseOf(id).step,
                {cells} = ways.find(step("barn"), step("counting")),
                paved = at =>
                    town.streets.some(({line, width}) => layout.distanceTo(at, line) < width / 2 + 0.3) ||
                    town.squares.some(({area}) => layout.inArea(at, area))
            // from a point in a wall the way begins beside it
            const [low, high] = [town.houseOf("counting").box, town.houseOf("barn").box],
                out = ways.find([low.min[0] + 0.3, low.max[1] - 1], [high.min[0] + 0.3, high.max[1] - 1]),
                inside = out.line.filter(stands).length + (free(out.line[0]) && free(out.line.at(-1)) ? 0 : 1)
            // the gates of the works shut: nobody gets through, nor round the wall by the ridge
            const guest = layout.readLayout(town, {}),
                shut = layout.walkGrid(guest)
            return {
                faults: [...new Set(faults)],
                long: longest.length,
                time: Math.min(...times),
                off: cells.filter(at => !paved(at)).length / cells.length,
                inside: [inside, out.line.length > 2],
                none: walk.waysOf(guest, shut).find(step("barn"), step("winding"))
            }
        })
    },
    then({faults, long, time, off, inside, none}) {
        assert.deepEqual(faults, [])
        long > 80
        time <= 5
        off < 0.25
        assert.deepEqual(inside, [0, true])
        none == null
    }
})

feature("on a round of all doors nobody is in a wall, and the camera is in none, hides nobody and never jumps", {
    when() {
        return page.evaluate(() => {
            const {Walker, RUN} = walker,
                {Rig, between, facing} = camera
            const person = new Walker(space),
                rig = new Rig(),
                faults = new Set(),
                most = {speed: 0}
            const blocks = [
                ...town.houses.map(({id, box: {min, max}, gate}) => ({
                    id,
                    min: [min[0], 0, min[1]],
                    max: [max[0], id === "clockhouse" ? 17 : 8.5, max[1]],
                    gate
                })),
                // the walls, the trees and the fountain, which fade as a house does
                ...blocksOf(town, {trees})
            ].filter(({gate}) => !gate)
            person.whole = true
            rig.setBlocks(blocks)
            const [first, ...others] = [...town.houses].sort((a, b) => ((a.number * 7) % 23) - ((b.number * 7) % 23))
            person.stand(first.step, first.out + Math.PI)
            const look = () => (rig.goal.target = [person.at[0], 0, person.at[1]])
            Object.assign(rig.goal, {distance: 12, yaw: facing(first.out, 0)})
            look()
            rig.step(0)
            for (const {id, step, out} of others) {
                person.go(step, {heading: out + Math.PI})
                let isTurned = false,
                    at = person.at,
                    from = rig.position
                const there = live(person, 60, (seconds, goes) => {
                    if (!isTurned && person.left < 5) {
                        isTurned = true
                        rig.goal.yaw = facing(out, rig.goal.yaw)
                    }
                    look()
                    const turns = rig.step(seconds, {calm: !goes}),
                        [x, y, z] = rig.position
                    if (!free(person.at)) faults.add(id + ": a wall")
                    if (Math.hypot(person.at[0] - at[0], person.at[1] - at[1]) > RUN * seconds + 0.001)
                        faults.add(id + ": a leap")
                    if (
                        blocks.some(
                            ({min, max, isOpen}) =>
                                !isOpen &&
                                x > min[0] - 0.3 &&
                                x < max[0] + 0.3 &&
                                y < max[1] + 0.3 &&
                                y > min[1] - 0.3 &&
                                z > min[2] - 0.3 &&
                                z < max[2] + 0.3
                        )
                    )
                        // prettier-ignore
                        faults.add(id + ": the camera is in a wall")
                    const close = blocks.filter(
                        ({min, max}) => Math.max(min[0] - at[0], at[0] - max[0], min[2] - at[1], at[1] - max[2]) < 13
                    )
                    if (between(rig.position, rig.now.target, close).some(one => !rig.faded.includes(one.id)))
                        faults.add(id + ": something hides the person")
                    most.speed = Math.max(
                        most.speed,
                        Math.hypot(...rig.position.map((value, axis) => value - from[axis])) / seconds
                    )
                    at = person.at
                    from = rig.position
                    return goes || turns
                })
                if (there === Infinity) faults.add(id + ": no rest")
                if (Math.hypot(person.at[0] - step[0], person.at[1] - step[1]) > 0.01) faults.add(id + ": not there")
                if (Math.abs(walk.turnTo(person.heading, out + Math.PI)) > 0.01) faults.add(id + ": not faced")
            }
            // in the yard of the works the wall before the person fades, which hides the ground there and not them, and no other wall does
            const wallsAt = (x, z, yaw) => {
                Object.assign(rig, {isCut: true, faded: []})
                Object.assign(rig.goal, {target: [x, 0, z], distance: 14, yaw})
                rig.step(0)
                return rig.faded.filter(id => !id.startsWith("tree")).join()
            }
            const walls = [wallsAt(-4, -34, 0), wallsAt(-8, -34, Math.PI), wallsAt(0, 3, 0), wallsAt(4, -26, Math.PI)]
            return {faults: [...faults], most, walls}
        })
    },
    then({faults, most, walls}) {
        assert.deepEqual(faults, [])
        assert.deepEqual(walls, ["proofyard,works 2", "winding", "", "works 2"])
        // metres a second: round the person by a right angle in half a second or more
        most.speed < 45
    }
})

feature(
    "a hand that has hold of the ground moves the view over it, no farther than the person is found again, and it comes back to them",
    {
        when() {
            return page.evaluate(() => {
                const {Rig, cameraOf, groundAt} = camera,
                    faults = new Set(),
                    apart = (a, b) => Math.hypot(...a.map((value, axis) => value - b[axis]))
                // seen from the camera a point of the ground is where the hand is: how far right of the middle and over it
                const seenAt = ([x, z], view) => {
                    const {position, look} = cameraOf({target: [0, 0, 0], ...view}),
                        unit = way => way.map(value => value / Math.hypot(...way)),
                        dot = (a, b) => a.reduce((sum, value, axis) => sum + value * b[axis], 0),
                        ahead = unit(look.map((value, axis) => value - position[axis])),
                        right = unit([-ahead[2], 0, ahead[0]]),
                        over = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]], // prettier-ignore
                        way = [x, 0, z].map((value, axis) => value - position[axis])
                    return [right, over].map(side => dot(way, side) / dot(way, ahead))
                }
                for (const view of [
                    {distance: 12, yaw: -0.1},
                    {distance: 45, yaw: 2},
                    {distance: 110, yaw: 4}
                ])
                    for (const at of [[0, -0.3], [-0.4, -0.1], [0.5, -0.45]]) // prettier-ignore
                        if (apart(seenAt(groundAt(at, view), view), at) > 1e-9) faults.add(`${view.distance} m, ${at}`)
                // the sky is held as the ground at the end of it
                const {position} = cameraOf({target: [0, 0, 0], distance: 12, yaw: 0}),
                    sky = [0.4, 0.6].map(over => apart(groundAt([0, over], {distance: 12, yaw: 0}), [position[0], position[2]]))

                const rig = new Rig(),
                blocks = town.houses.filter(({gate}) => !gate).map(({id, box: {min, max}}) => ({id, min: [min[0], 0, min[1]], max: [max[0], 8.5, max[1]]})) // prettier-ignore
                rig.setBlocks(blocks)
                rig.extent = town.extent
                Object.assign(rig.goal, {target: [0, 0, 12], distance: 12, yaw: 0})
                rig.step(0)
                const under = at => groundAt(at, rig.view).map((value, axis) => value + rig.aimed[axis * 2])
                // across the roofs and back, nearer and round: what is held stays under the hand, and the camera is in no house
                const from = [0.2, -0.25],
                    held = under(from)
                let slips = 0
                rig.byHand = true
                rig.hold(from)
                for (let at = 0; at <= 120; at++) {
                    const part = Math.sin((at / 120) * Math.PI * 2),
                        to = [from[0] + part * 0.45, from[1] + part * 0.1]
                    if (at === 60) Object.assign(rig.goal, {distance: 20, yaw: 0.6})
                    rig.hold(to)
                    rig.step(1 / 60)
                    slips = Math.max(slips, apart(under(to), held))
                    const [x, y, z] = rig.position
                    if (blocks.some(({min, max}) => x > min[0] && x < max[0] && y < max[1] && z > min[2] && z < max[2])) faults.add("the camera is in a house") // prettier-ignore
                }
                // let go it stays; pulled on and on it goes to where the person is hardly seen, and not out of the town
                rig.hold(null)
                const stays = rig.away.join()
                rig.step(1 / 60)
                const pull = at => {
                    for (let time = 0; time < 9; time++) {
                        rig.hold([0, 0])
                        rig.hold(at)
                        rig.step(1 / 60)
                        rig.hold(null)
                    }
                    return Math.hypot(...rig.away)
                }
                const kept = [stays === rig.away.join(), pull([0.9, 0]).toFixed(1), rig.faded.length]
                Object.assign(rig.goal, {distance: 100, yaw: 0})
                for (let at = 0; at < 60; at++) rig.step(1 / 60)
                pull([-0.9, 0])
                kept.push(Math.round(rig.aimed[0] - town.extent.max[0]))
                // and back, gently: how long, and the most of it at once
                const whole = Math.hypot(...rig.away)
                let [seconds, most] = [0, 0]
                for (rig.comeBack(); rig.isAway && seconds < 5; seconds += 1 / 60) {
                    const last = rig.away
                    rig.step(1 / 60)
                    most = Math.max(most, apart(last, rig.away) / whole)
                }
                const back = apart(rig.aimed, rig.now.target)

                // back at once, as in a world that is still, it stands in that one frame where a camera does that was never away
                const strays = []
                for (const {id, step} of town.houses)
                    for (const yaw of [0, 1.6, 3.1, 4.7]) {
                        const [one, other] = [new Rig(), new Rig()]
                        for (const it of [one, other]) {
                            it.setBlocks(blocks)
                            it.extent = town.extent
                            Object.assign(it.goal, {target: [step[0], 0, step[1]], distance: 14, yaw: yaw + 1.5})
                            it.step(0)
                        }
                        one.hold([0, 0])
                        one.hold([0.5, 0.1])
                        one.step(1 / 60)
                        one.hold(null)
                        one.comeBack()
                        for (const it of [one, other]) {
                            it.goal.yaw = yaw
                            it.isCut = true
                        }
                        const goesOn = one.step(1 / 60)
                        other.step(1 / 60)
                        if (goesOn || Math.hypot(...one.position.map((value, at) => value - other.position[at])) > 0.01)
                            strays.push(id + " " + yaw)
                    }
                return {faults: [...faults], sky, slips, kept, seconds, most, back, strays}
            })
        },
        then({faults, sky, slips, kept, seconds, most, back, strays}) {
            assert.deepEqual(faults, [])
            assert.deepEqual(sky.map(far => far.toFixed(3)), ["24.000", "24.000"]) // prettier-ignore
            slips < 0.001
            // 8 m and 0.8 of the 20 m the camera is away
            assert.deepEqual(kept, [true, "24.0", 0, 0])
            seconds > 0.5
            seconds < 3
            most < 0.04
            back == 0
            assert.deepEqual(strays, [])
        }
    }
)

feature("a far way is cut short, a still world has nobody walk, and a hand steers along a wall and not into it", {
    when() {
        return page.evaluate(() => {
            const {Walker} = walker,
                far = town.houseOf("wheelmill"),
                near = town.houseOf("mending"),
                step = town.houseOf("markethall").step
            const goTo = ({step: to, out}, set) => {
                const person = Object.assign(new Walker(space), set)
                person.stand(step)
                let cuts = 0,
                    arrived = 0
                person.cut = change => {
                    cuts++
                    change()
                }
                person.onArrive = () => arrived++
                const how = person.go(to, {heading: out + Math.PI, instant: !!set.instant}),
                    {left} = person
                live(person, 40, (_, goes) => goes)
                return [
                    how,
                    Math.round(left),
                    cuts,
                    arrived,
                    Math.hypot(person.at[0] - to[0], person.at[1] - to[1]) < 0.01
                ].join()
            }
            // an order while the picture is away takes the place of the first
            const person = new Walker(space)
            let change = null
            person.cut = later => (change = change || later)
            person.go(far.step)
            person.go(near.step)
            change()
            live(person, 40, (_, goes) => goes)
            const gone = {
                far: goTo(far, {}),
                whole: goTo(far, {whole: true}).split(","),
                still: goTo(near, {still: true}),
                instant: goTo(near, {instant: true}),
                second: person.at.join() === near.step.join()
            }
            // by hand
            const {WALK, RUN} = walker,
                house = near
            // from the east wall of the house: into it, along it at a slant, and at a run away from it
            const push = (way, run) => {
                person.stand([house.box.max[0] + 1.2, house.at[1] + 1.8])
                person.steer(way, run)
                let inWall = 0,
                    top = 0
                live(person, 1.2, () => {
                    if (!free(person.at)) inWall++
                    top = Math.max(top, person.speed)
                })
                const {at, speed} = person
                person.steer(null)
                const rests = live(person, 2, (_, goes) => goes)
                return {inWall, top, x: at[0] - house.box.max[0], z: at[1] - house.at[1] - 1.8, speed, rests: rests < 0.6}
            }
            const calm = Object.assign(new Walker(space), {still: true})
            calm.stand([0, 30])
            calm.steer([0, -1])
            const hops = new Set()
            live(calm, 0.6, () => hops.add(calm.at[1]))
            return {
                ...gone,
                into: push([-1, 0]),
                along: push([-0.7, -0.7]),
                away: push([1, 0], true),
                hops: hops.size,
                WALK,
                RUN
            }
        })
    },
    then({far, whole, still, instant, second, into, along, away, hops, WALK, RUN}) {
        far == "set down,13,1,1,true"
        whole[0] == "walks"
        Number(whole[1]) > 40
        whole[2] == 0
        still == "set down,0,1,1,true"
        instant == still
        second == true

        into.inWall + along.inWall + away.inWall == 0
        into.x < 1.2
        into.speed < 0.5
        along.z < -0.8
        along.x < 1.2
        Math.abs(away.top - RUN) < 0.01
        into.top <= WALK
        assert.deepEqual([into.rests, along.rests, away.rests], [true, true, true])
        hops == 3
    }
})
