/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */
// The village behind the shell: the world with the town in it and the names over it, kept in step with the page by three-boot.js.
import {World} from "./world.mjs"
import {facing} from "./pure/camera.mjs"
import {TownStage} from "./town-stage.mjs"
import {Labels} from "./labels.mjs"

export async function open(three) {
    const answer = await fetch("/threestatic/kits/palette.json", {cache: "no-cache", credentials: "same-origin"})
    if (!answer.ok) throw new Error("HTTP " + answer.status + " for the palette")
    const {roles} = await answer.json()
    const kept = three.store.read()
    const village = {place: null, town: false}
    const dark = () => document.body.classList.contains("body--dark")
    const world = (village.world = new World({
        roles,
        level: kept.level || "high",
        dark: dark(),
        onSelect: ({house}) => village.visit(house),
        onGround: at => {
            if (village.artStage) return
            stage.travel(at)
            village.house = null
            keep()
        },
        onFrame: () => {
            if (village.names) village.names.place(world.camera)
            if (village.onFrame) village.onFrame()
        }
    }))
    let stage = (village.stage = await TownStage.make(world).catch(err => {
        world.dispose()
        throw err
    }))
    const townNames = () =>
        new Labels(
            stage.houses.map(house => ({id: house.id, number: house.number, title: house.title, at: house.nameAt, house})),
            item => village.visit(item.house)
        )
    village.names = townNames()
    if (Array.isArray(kept.at) && kept.at.length === 2 && kept.at.every(Number.isFinite))
        stage.person.stand(kept.at, kept.heading || Math.PI)
    world.look({target: stage.person.at, distance: kept.distance || 14, yaw: (kept.yaw || 0) % (2 * Math.PI)}, true)
    world.show(stage)

    const keep = () =>
        three.store.write({
            at: stage.person.line ? stage.person.line[stage.person.line.length - 1] : stage.person.at,
            heading: stage.person.heading,
            distance: world.goal.distance,
            yaw: world.goal.yaw,
            level: world.level
        })
    const theme = new MutationObserver(() => world.setDark(dark()))
    theme.observe(document.body, {attributes: true, attributeFilter: ["class"]})

    // the keys of the town's own page, never while something is typed
    const keys = event => {
        if (!village.town || event.ctrlKey || event.metaKey || event.altKey) return
        const target = event.target
        if (target && target.closest && target.closest("input, textarea, select, [contenteditable], .q-dialog, .q-menu, #m-tray"))
            return
        const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
        const steps = {
            w: [0, -1],
            a: [-1, 0],
            s: [0, 1],
            d: [1, 0],
            ArrowUp: [0, -1],
            ArrowLeft: [-1, 0],
            ArrowDown: [0, 1],
            ArrowRight: [1, 0]
        }
        if (key === "q" || key === "e") world.turn(key === "q" ? -1 : 1)
        else if (key === "+" || key === "=") world.zoom(0.8)
        else if (key === "-") world.zoom(1.25)
        else if (steps[key]) {
            const [x, z] = steps[key],
                sin = Math.sin(world.rig.yaw),
                cos = Math.cos(world.rig.yaw),
                [px, pz] = stage.person.at
            stage.travel([px + (x * cos + z * sin) * 2.2, pz + (-x * sin + z * cos) * 2.2])
        } else return
        event.preventDefault()
        event.stopPropagation()
        keep()
    }
    document.addEventListener("keydown", keys, true)

    /** Choose a building: its app opens at once and the person gets there meanwhile; one with no app is only walked to. */
    village.visit = house => {
        village.house = house
        if (house.app) three.open(house.app)
        else {
            stage.travel(house.step, house.out + Math.PI)
            world.look({yaw: facing(house.out, world.goal.yaw)})
            keep()
        }
    }
    /** The page is at a path: the person stands at that app's building. The town's own page leaves them where they are. */
    village.at = (path, town) => {
        if (town && !village.town) village.read()
        village.town = town
        const house = town ? null : stage.houseAt(path)
        // a page opened at a screen (a link, a reload) starts with the person there; later ones send them
        const first = !village.placed
        village.placed = true
        if (house) {
            village.house = house
            if (first) stage.person.stand(house.step, house.out + Math.PI)
            else stage.travel(house.step, house.out + Math.PI)
            world.look(
                {
                    target: first ? house.step : undefined,
                    distance: Math.min(world.goal.distance, 26),
                    yaw: facing(house.out, world.goal.yaw)
                },
                first
            )
        }
        keep()
        world.wake()
    }
    // what the apps let this user read (world-source), asked for on opening and on each return to the town
    village.read = async () => {
        try {
            const answer = await fetch("/apps/village/Spike/readings", {
                headers: {accept: "application/json"},
                credentials: "same-origin"
            })
            if (!answer.ok) throw new Error("HTTP " + answer.status)
            const {sources} = await answer.json()
            village.readings = (sources || []).flatMap(source => source.readings)
            const waiting = village.readings.find(reading => reading.key === "warehouse.receiving.waiting")
            await village.stage.showQueue(waiting ? waiting.value : null)
        } catch (err) {
            console.warn("The town has no readings: " + ((err && err.message) || err))
        }
        three.changed()
    }
    // the spike's art page in the town's place, and back
    village.art = async on => {
        village.names.dispose()
        if (on) {
            const {ArtStage} = await import("./spike/art-stage.mjs")
            const art = (village.artStage = await ArtStage.make(world))
            world.show(art)
            village.names = new Labels(art.names, () => {})
            art.look("houses", 15)
        } else {
            village.artStage = null
            stage = village.stage = await TownStage.make(world)
            world.show(stage)
            village.names = townNames()
            world.look({target: stage.person.at, distance: 14, yaw: 0}, true)
        }
    }
    village.close = () => {
        document.removeEventListener("keydown", keys, true)
        theme.disconnect()
        village.names.dispose()
        world.dispose()
    }
    return village
}
