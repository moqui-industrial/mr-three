// What VillageWalk.spec and acceptance/client/TownBuilt.spec have in their page: the town with its walk grid and what stands there, the person and the
// camera (screen/threestatic/js), and a round of its doors.
window.openWalk = async () => {
    const at = "/files/component/mr-three/"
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
        solid = [...town.lots, ...town.houses.filter(({gate, build}) => !gate && build?.kind !== "forum")].map(({box}) => box),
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
}
/** Somebody goes from door to door, to so many of them, with the camera behind: what is wrong on the way, how fast the camera went at most, and which
 *  walls fade in the yard of the works. */
window.roundOf = (most = Infinity) => {
    const {Walker, RUN} = walker,
        {Rig, between, facing} = camera
    const person = new Walker(space),
        rig = new Rig(),
        faults = new Set(),
        top = {speed: 0}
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
    const [first, ...others] = [...town.houses].sort((a, b) => ((a.number * 7) % 23) - ((b.number * 7) % 23)).slice(0, most)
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
            if (Math.hypot(person.at[0] - at[0], person.at[1] - at[1]) > RUN * seconds + 0.001) faults.add(id + ": a leap")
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
            top.speed = Math.max(top.speed, Math.hypot(...rig.position.map((value, axis) => value - from[axis])) / seconds)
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
    return {faults: [...faults], speed: top.speed, walls}
}
