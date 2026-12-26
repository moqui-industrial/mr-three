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
// One drawn world on one canvas behind the page: the renderer, the light, the camera and its input, and a loop that draws only while
// something moves. What it draws is a space, {id, stage, grid, entry, blocks}: the stage is what stands there, {group, targets,
// update(seconds, {still}) → still moving, fade(ids), setLevel(level), setDark(dark), dispose()}; the blocks, {min, max, id?, isOpen?}, are
// what the camera keeps out of or sees past. Who moves in it are its actors, {update(seconds) → still moving}. It knows no town.
import {THREE} from "./kit.mjs"
import {FIELD_OF_VIEW, Rig, clampDistance, stepYaw} from "./pure/camera.mjs"
import {paletteTexture} from "./material.mjs"

/** What each level of detail draws. The level is the viewer's choice, or what measuring picks for them. */
export const LEVELS = {
    high: {pixelRatio: 2, shadow: 2048, antialias: true},
    medium: {pixelRatio: 1.5, shadow: 1024, antialias: true},
    low: {pixelRatio: 1, shadow: 0, antialias: false}
}
const SKY = {day: ["#CFE0DD", "#F6EBD2"], dark: ["#2B3A46", "#3A4650"]}
/** Where nobody moves and only the scenery does, this many milliseconds are between two frames. */
const CALM = 32
/** How long the picture goes, and comes back, when a place is changed at once. */
const CUT = 130

export class World {
    constructor({
        roles,
        level = "high",
        dark = false,
        onSelect = () => {},
        onGround = () => {},
        onFrame = () => {},
        onLost = () => {}
    }) {
        Object.assign(this, {onSelect, onGround, onFrame, onLost})
        this.level = LEVELS[level] ? level : "high"
        this.canvas = document.createElement("canvas")
        this.canvas.className = "m-three-canvas"
        this.canvas.setAttribute("aria-hidden", "true")
        // asked for here, so a browser without it says so in one sentence and prints nothing
        const {antialias, shadow} = LEVELS[this.level],
            context = this.canvas.getContext("webgl2", {antialias, alpha: false, powerPreference: "high-performance"})
        if (!context) throw Object.assign(new Error("This browser gives no WebGL 2"), {code: "webgl"})
        this.renderer = new THREE.WebGLRenderer({canvas: this.canvas, context, antialias, powerPreference: "high-performance"})
        this.renderer.shadowMap.enabled = shadow > 0
        this.renderer.shadowMap.type = THREE.PCFShadowMap
        this.renderer.shadowMap.autoUpdate = false
        this.scene = new THREE.Scene()
        this.camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 700)
        this.texture = paletteTexture(roles)
        this.material = new THREE.MeshLambertMaterial({map: this.texture})
        this.rig = new Rig()
        this.space = null
        this.actors = new Set()
        // the camera goes with this actor, {at}; calm: who stands at a door, before which the view keeps clear
        this.followed = null
        this.calm = false
        this.faded = ""
        // still: nothing moves by itself, and the view is changed at once. held: a page covers the world
        this.still = false
        this.held = false
        this.turns = 0
        this.frames = 0
        // the milliseconds between the last frames that followed each other
        this.times = []
        this.request = 0
        this.last = 0
        this.light(LEVELS[this.level])
        this.setDark(dark)
        document.body.appendChild(this.canvas)
        this.listen()
        this.resize()
    }

    // ---- light and detail ----

    light({shadow}) {
        this.hemisphere = new THREE.HemisphereLight("#EAF1EE", "#A08C6C", 1.85)
        // a low sun in the southwest: warm faces toward the gate, long shadows across the streets
        this.sun = new THREE.DirectionalLight("#FFE6BD", 2.35)
        this.sun.position.set(-60, 62, 70)
        Object.assign(this.sun.shadow.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 230})
        this.sun.shadow.bias = -0.0006
        this.sun.shadow.normalBias = 0.05
        this.shade(shadow)
        this.scene.add(this.hemisphere, this.sun, this.sun.target)
    }
    shade(size) {
        this.sun.castShadow = size > 0
        if (size) this.sun.shadow.mapSize.set(size, size)
    }
    setDark(dark) {
        this.dark = dark
        const [near, haze] = SKY[dark ? "dark" : "day"]
        this.scene.background = new THREE.Color(near)
        this.scene.fog = new THREE.Fog(new THREE.Color(haze), 90, 420)
        this.hemisphere.intensity = dark ? 0.8 : 1.35
        this.sun.intensity = dark ? 0.9 : 2.6
        // a space may have a sky and a light of its own
        if (this.stage && this.stage.setDark) this.stage.setDark(dark)
        this.wake()
    }
    /** Another level on the same canvas; only the smoothing of edges stays as it began. */
    setLevel(level) {
        if (!LEVELS[level] || level === this.level) return
        const before = LEVELS[this.level].shadow,
            {shadow} = LEVELS[level]
        this.level = level
        if (shadow !== before) {
            this.shade(shadow)
            if (this.sun.shadow.map) this.sun.shadow.map.dispose()
            this.sun.shadow.map = null
            this.renderer.shadowMap.enabled = shadow > 0
            this.scene.traverse(part => {
                for (const material of [part.material].flat()) if (material) material.needsUpdate = true
            })
        }
        if (this.stage && this.stage.setLevel) this.stage.setLevel(level)
        this.resize()
    }

    /** Put a space in the world in place of the one there. */
    show(space) {
        if (this.stage) {
            this.scene.remove(this.stage.group)
            if (this.stage.dispose) this.stage.dispose()
        }
        this.space = space
        this.faded = ""
        if (space) {
            this.scene.add(space.stage.group)
            if (space.stage.setDark) space.stage.setDark(this.dark)
        }
        this.rig.isCut = true
        this.fence()
    }
    /** What the camera keeps out of, and what of it can be clicked, as the space has it by now. */
    fence() {
        const blocks = (this.space && this.space.blocks) || []
        this.rig.setBlocks(blocks)
        // what is there by now may have to fade, as what stood there before did
        this.faded = ""
        this.solids = new Map()
        for (const {id, min, max} of blocks)
            if (id) this.solids.set(id, [...(this.solids.get(id) || []), new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))]) // prettier-ignore
        this.wake()
    }
    get stage() {
        return this.space && this.space.stage
    }

    // ---- the camera ----

    /** What the view is asked to be: {target, distance, yaw}. */
    get goal() {
        return this.rig.goal
    }

    /** Move the camera toward a target, a distance or a yaw; at once for a cut, and in a world that is still. */
    look({target, distance, yaw}, cut = false) {
        const {rig} = this
        if (target) rig.goal.target = target.length === 2 ? [target[0], 0, target[1]] : target.slice()
        if (distance !== undefined) rig.goal.distance = clampDistance(distance)
        if (yaw !== undefined) rig.goal.yaw = yaw
        rig.isCut = rig.isCut || cut || this.still
        rig.byHand = false
        this.wake()
    }
    turn(direction) {
        this.turns++
        this.look({yaw: stepYaw(this.goal.yaw, direction)})
    }
    zoom(factor) {
        this.look({distance: this.goal.distance * factor})
    }
    /** Turned and zoomed by a drag, a pinch or the wheel: the view goes with the hand. */
    handle(yaw, factor) {
        if (yaw) this.turns++
        this.look({yaw: this.goal.yaw + yaw, distance: this.goal.distance * factor})
        this.rig.byHand = true
    }
    /** The camera goes with the one it follows; true while it is not where it should be. */
    follow(seconds) {
        const {rig, camera, followed} = this
        if (followed) rig.goal.target = [followed.at[0], 0, followed.at[1]]
        const turning = rig.step(seconds, {calm: this.calm})
        camera.position.set(...rig.position)
        camera.lookAt(...rig.look)
        const faded = rig.faded.join()
        if (faded !== this.faded) {
            this.faded = faded
            if (this.stage.fade) this.stage.fade(rig.faded)
        }
        return turning
    }
    /** Change something at once behind a short fade of the picture; not animated where nobody would see it. */
    change(what) {
        const {canvas} = this
        if (this.held || document.hidden || !canvas.animate) {
            what()
            this.look({}, true)
            return
        }
        const fade = (from, to) => canvas.animate([{opacity: from}, {opacity: to}], {duration: CUT, fill: "forwards"})
        fade(1, 0).onfinish = () => {
            if (!this.scene) return
            what()
            this.look({}, true)
            // it comes back with the first picture of the other place
            requestAnimationFrame(() => {
                const back = fade(0, 1)
                back.onfinish = () => back.cancel()
            })
        }
    }

    // ---- the loop: a frame is drawn only while something moves ----

    wake() {
        if (!this.request && !this.lost && this.scene) this.request = requestAnimationFrame(now => this.frame(now))
    }
    frame(now) {
        this.request = 0
        if (this.isCalm && now - this.last < CALM && !this.measuring && !this.rig.isCut) {
            this.wake()
            return
        }
        // a browser that rounds its clock gives two frames one time
        const seconds = this.last ? Math.max(0.001, Math.min(0.1, (now - this.last) / 1000)) : 1 / 60
        let moving = false
        for (const actor of this.actors) moving = actor.update(seconds) || moving
        const turning = this.follow(seconds),
            scenery = this.stage ? this.stage.update(seconds, {still: this.still || this.held}) : false
        this.shadows(now, moving)
        this.renderer.render(this.scene, this.camera)
        this.frames++
        // what the page does with a frame does not stop the next one
        try {
            this.onFrame(now, this)
        } catch (err) {
            console.error("Village", err)
        }
        this.count(now, this.last)
        const again = turning || moving || scenery || !!this.measuring
        this.isCalm = scenery && !turning && !moving
        this.last = again ? now : 0
        if (again) this.wake()
    }
    /** The shadows go with the view: the map covers the 96 m around the person. They are drawn again when someone moves, and now and then
     *  for the scenery. */
    shadows(now, moving) {
        const {position} = this.sun.target,
            snap = value => Math.round(value / 8) * 8,
            [x, z] = [snap(this.rig.now.target[0]), snap(this.rig.now.target[2])]
        if (position.x !== x || position.z !== z) {
            position.set(x, 0, z)
            this.sun.position.set(x - 60, 62, z + 70)
        }
        const still = !moving && now - (this.shaded || 0) < 250 && this.shaded
        if (still) return
        this.shaded = now
        this.renderer.shadowMap.needsUpdate = true
    }

    /** The milliseconds between frames for so many milliseconds in which it draws all it can. */
    measure(time) {
        return new Promise(done => {
            this.measuring = {times: [], time, until: performance.now() + time, last: 0, done}
            this.wake()
        })
    }
    /** The milliseconds a frame takes by now, in the middle of the last ones. */
    get pace() {
        const last = this.times.slice(-15).sort((a, b) => a - b)
        return last[last.length >> 1] || 0
    }
    count(now, last) {
        if (last) {
            this.times.push(now - last)
            if (this.times.length > 240) this.times.shift()
        }
        const {measuring} = this
        if (!measuring) return
        if (measuring.last) measuring.times.push(now - measuring.last)
        measuring.last = now
        if (performance.now() < measuring.until) return
        this.measuring = null
        measuring.done(measuring.times)
    }

    resize() {
        const width = window.innerWidth,
            height = window.innerHeight
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LEVELS[this.level].pixelRatio))
        this.renderer.setSize(width, height, false)
        this.camera.aspect = width / Math.max(1, height)
        // a narrow window sees at least 38 degrees across, so a phone held upright sees the street and not a slit of it
        const across = (38 * Math.PI) / 180
        this.camera.fov = Math.min(
            80,
            Math.max(FIELD_OF_VIEW, (2 * Math.atan(Math.tan(across / 2) / this.camera.aspect) * 180) / Math.PI)
        )
        this.camera.updateProjectionMatrix()
        this.wake()
    }

    // ---- input: only what reaches the canvas, so nothing over the page's own controls ----

    listen() {
        const off = (this.offs = [])
        const on = (target, name, listener, options) => {
            target.addEventListener(name, listener, options)
            off.push(() => target.removeEventListener(name, listener, options))
        }
        const pointers = new Map()
        let moved = 0,
            pinch = 0
        const span = () => {
            const [a, b] = [...pointers.values()]
            return Math.hypot(a.x - b.x, a.y - b.y)
        }
        // a finger is less steady than a mouse
        const isTap = event => moved <= (event.pointerType === "touch" ? 10 : 5)
        on(this.canvas, "pointerdown", event => {
            const active = document.activeElement
            if (active && active !== document.body && active.blur) active.blur()
            this.canvas.setPointerCapture(event.pointerId)
            pointers.set(event.pointerId, {x: event.clientX, y: event.clientY})
            // two fingers are no tap, not even when the first one goes
            moved = pointers.size > 1 ? Infinity : 0
            pinch = pointers.size === 2 ? span() : 0
        })
        on(this.canvas, "pointermove", event => {
            const from = pointers.get(event.pointerId)
            if (!from) {
                this.point(event)
                return
            }
            const dx = event.clientX - from.x,
                dy = event.clientY - from.y
            moved += Math.hypot(dx, dy)
            pointers.set(event.pointerId, {x: event.clientX, y: event.clientY})
            if (pointers.size === 2) {
                const wide = span()
                if (pinch) this.handle(0, pinch / wide)
                pinch = wide
            } else if (pointers.size === 1 && !isTap(event)) {
                this.handle(-dx * 0.006, Math.exp(dy * 0.004))
            }
        })
        const end = event => {
            if (!pointers.delete(event.pointerId)) return
            if (event.type === "pointerup" && isTap(event)) this.select(event.clientX, event.clientY)
        }
        on(this.canvas, "pointerup", end)
        on(this.canvas, "pointercancel", end)
        on(this.canvas, "contextmenu", event => event.preventDefault())
        on(
            this.canvas,
            "wheel",
            event => {
                event.preventDefault()
                this.handle(0, Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.004))
            },
            {passive: false}
        )
        on(this.canvas, "webglcontextlost", event => {
            event.preventDefault()
            this.lost = true
            this.onLost(true)
        })
        on(this.canvas, "webglcontextrestored", () => {
            this.lost = false
            this.shaded = 0
            this.onLost(false)
            this.wake()
        })
        on(window, "resize", () => this.resize())
        on(document, "visibilitychange", () => {
            this.last = 0
            if (document.hidden) return
            // nothing was drawn meanwhile, which is not what a frame takes
            const {measuring} = this
            if (measuring) Object.assign(measuring, {times: [], last: 0, until: performance.now() + measuring.time})
            this.wake()
        })
    }
    /** The pointer over something that can be chosen says so. */
    point(event) {
        if (event.pointerType === "touch" || (this.pointed && event.timeStamp - this.pointed < 60)) return
        this.pointed = event.timeStamp
        this.canvas.style.cursor = this.targetAt(event.clientX, event.clientY) ? "pointer" : ""
    }
    ray(x, y) {
        const point = new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2),
            caster = new THREE.Raycaster()
        caster.setFromCamera(point, this.camera)
        return caster.ray
    }
    /** The nearest of the stage's targets: a house by its walls, so a gate is looked through, and a thing by its box. One that is faded is
     *  looked through as well. */
    targetAt(x, y) {
        const ray = this.ray(x, y),
            hit = new THREE.Vector3()
        let nearest = null,
            best = Infinity
        for (const target of (this.stage && this.stage.targets) || []) {
            if (this.rig.faded.includes(target.id)) continue
            for (const box of this.solids.get(target.id) || [target.box]) {
                if (!ray.intersectBox(box, hit)) continue
                const distance = hit.distanceTo(ray.origin)
                if (distance < best) {
                    best = distance
                    nearest = target
                }
            }
        }
        return nearest
    }
    /** What a click lands on: a target, else the ground. */
    select(x, y) {
        const target = this.targetAt(x, y)
        if (target) {
            this.onSelect(target)
            return
        }
        const hit = this.ray(x, y).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
        if (hit) this.onGround([hit.x, hit.z])
    }

    dispose() {
        cancelAnimationFrame(this.request)
        this.offs.forEach(off => off())
        this.show(null)
        cancelAnimationFrame(this.request)
        this.material.dispose()
        this.texture.dispose()
        this.renderer.dispose()
        this.renderer.forceContextLoss()
        this.canvas.remove()
        this.scene = null
    }
}
