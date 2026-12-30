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
// something moves, and rests where nobody does anything. What it draws is a space, {id, stage, grid, entry, blocks, extent?, kept?, curve?,
// aim?}: the stage is what stands there, {group, targets, update(seconds, {still, lively}) → still moving, due?() → milliseconds until it
// looks different by itself, fade(ids), setLevel(level), setDark(dark), dispose()}; the blocks, {min, max, id?, isOpen?}, are what the camera
// keeps out of or sees past, and the extent, {min, max}, is the ground a finger may move the view over. A space that is kept stays built while
// another is shown; one with a curve and an aim is looked at in its own way (a room). Who moves in it are its actors, {update(seconds,
// {lively}) → still moving}. It knows no town. `lively`, from 1 to 0, is how much of the time is given to what moves by itself; what answers
// the person has all of it.
import {THREE} from "./kit.mjs"
import {CURVE, FIELD_OF_VIEW, Rig, clampDistance, ease, stepYaw} from "./pure/camera.mjs"
import {paletteTexture} from "./material.mjs"
import {paletteBytes} from "./pure/palette.mjs"

/** What each level of detail draws. The level is the viewer's choice, or what measuring picks for them. */
export const LEVELS = {
    high: {pixelRatio: 2, shadow: 2048, antialias: true},
    medium: {pixelRatio: 1.5, shadow: 1024, antialias: true},
    low: {pixelRatio: 1, shadow: 0, antialias: false}
}
const SKY = {day: ["#CFE0DD", "#F6EBD2"], dark: ["#2B3A46", "#3A4650"]}
/** Where nobody moves and only the scenery does, this many milliseconds are between two frames. */
const CALM = 32
/** So many milliseconds after the person last did something the scenery comes to rest, and so many seconds it takes to stop, and to go on. */
const REST = 20000,
    SLOW = 2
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
        onLost = () => {},
        onPoint = () => {},
        // the drawing threw: true where what may have been the cause is taken out
        onFault = () => false
    }) {
        Object.assign(this, {onSelect, onGround, onFrame, onLost, onPoint, onFault})
        this.level = LEVELS[level] ? level : "high"
        this.canvas = document.createElement("canvas")
        this.canvas.className = "m-three-canvas"
        this.canvas.setAttribute("aria-hidden", "true")
        // beside a page that lies over it, what is pressed here is none of that page's: nothing is counted of it (js/WebrootRum.js)
        this.canvas.dataset.noAnalytics = ""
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
        // one finger moves the view over the ground in place of turning it, and two turn it as they turn: tried on phones (?measure=1)
        this.pans = false
        this.space = null
        // the spaces that are built and not shown, and how the shadows were when each went
        this.kept = new Map()
        // the edges of the window that something lies over, in pixels: what is looked at stands in the middle of the rest. moved: how far the
        // picture is moved for them by now
        this.inset = {top: 0, right: 0, bottom: 0, left: 0}
        this.moved = [0, 0]
        this.actors = new Set()
        this.thrown = new WeakSet() // the actors and stages that threw as they moved
        // who else stands there and can be chosen: a line of sight → {id, distance} or null
        this.persons = () => null
        // what of a picture is theirs, and what the last one took without it that had its shadows drawn too: {calls, triangles}, or null in a
        // place of which none was drawn yet
        this.extra = {calls: 0, triangles: 0}
        this.spent = null
        // the camera goes with this actor, {at}; calm: who stands at a door, before which the view keeps clear
        this.followed = null
        this.calm = false
        this.faded = ""
        // still: nothing moves by itself, and the view is changed at once. held: a page covers the world
        this.still = false
        this.held = false
        // when the person last did something, how long after it the scenery rests, and how far it is from that by now: 1 as ever, 0 at rest.
        // restless: it never does, for whoever reads what a frame takes
        this.stirred = performance.now()
        this.rest = REST
        this.restless = false
        this.lively = 1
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
            this.freshen(this.scene)
        }
        if (this.stage && this.stage.setLevel) this.stage.setLevel(level)
        this.resize()
    }
    /** Materials are made ready again for a world with shadows, or without. */
    freshen(group) {
        group.traverse(part => {
            for (const material of [part.material].flat()) if (material) material.needsUpdate = true
        })
    }

    /** Put a space in the world in place of the one there, which is given back, or goes on standing where nobody sees it when it is kept. */
    show(space) {
        const before = this.space,
            hasShadows = this.sun.castShadow
        if (before && before !== space) {
            this.scene.remove(before.stage.group)
            if (before.kept) this.keep(before)
            else if (before.stage.dispose) before.stage.dispose()
        }
        this.space = space
        this.spent = null
        this.faded = ""
        // whoever comes to a place sees it move
        this.stirred = performance.now()
        this.lively = 1
        this.rig.curve = (space && space.curve) || CURVE
        this.rig.person = null
        this.rig.extent = (space && space.extent) || null
        this.rig.settle()
        if (space) {
            const {stage} = space,
                was = this.kept.get(space)
            this.kept.delete(space)
            this.scene.add(stage.group)
            // what changed while it was away
            if (was && was.hasShadows !== hasShadows) this.freshen(stage.group)
            if (was && stage.setLevel) stage.setLevel(this.level)
            // the light is one space's at a time
            this.setDark(this.dark)
            this.shaded = 0
        }
        this.rig.isCut = true
        this.fence()
    }
    /** Another stage for a space that is shown or kept, in the place of the one it has. That is given back first: a stage has something of the world, such
     *  as what shines in the evening, that the next one takes over. make() answers the new one at once. */
    restage(space, make) {
        const isShown = this.space === space,
            glow = this.material.emissiveIntensity
        if (isShown) this.scene.remove(space.stage.group)
        if (space.stage.dispose) space.stage.dispose()
        space.stage = make()
        if (isShown) {
            this.scene.add(space.stage.group)
            this.spent = null
            this.faded = ""
            this.shaded = 0
            this.setDark(this.dark)
        } else {
            // what goes about in the space that is shown has the world's material
            this.material.emissiveIntensity = glow
            if (this.kept.has(space)) this.keep(space)
        }
        this.wake()
        return space.stage
    }
    /** Other colors for all that is painted with the palette, whatever has it by now. */
    paint(roles) {
        this.texture.image.data.set(paletteBytes(roles))
        this.texture.needsUpdate = true
        this.wake()
    }
    /** A space that is built and is to be shown later. */
    keep(space) {
        this.kept.set(space, {hasShadows: this.sun.castShadow})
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
        if (distance !== undefined) rig.goal.distance = clampDistance(distance, rig.curve)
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
    /** One finger pans, or turns the view as ever, and then the view is where the person is. */
    setPans(pans) {
        this.pans = pans
        this.rig.hold(null)
        if (!pans) this.comeBack()
        this.wake()
    }
    /** The view that was moved away goes back to the person, at once in a world that is still. */
    comeBack() {
        const {rig} = this
        rig.comeBack()
        rig.isCut = rig.isCut || (this.still && !!rig.back)
    }
    /** A finger, or the middle of two, has hold of the ground there in the window, which stays under it. */
    hold(x, y) {
        const {camera, moved} = this,
            high = Math.tan((camera.fov * Math.PI) / 360)
        this.rig.hold([(((x + moved[0]) / window.innerWidth) * 2 - 1) * high * camera.aspect, (1 - ((y + moved[1]) / window.innerHeight) * 2) * high]) // prettier-ignore
        this.wake()
    }
    /** The camera goes with the one it follows; true while it is not where it should be. */
    follow(seconds) {
        const {rig, camera, followed, space} = this
        if (followed) {
            const [x, z] = followed.at
            // whoever walks is looked at again
            if (this.stood && (this.stood[0] !== x || this.stood[1] !== z)) this.comeBack()
            this.stood = [x, z]
            rig.person = space && space.aim ? [x, 0, z] : null
            rig.goal.target = rig.person ? space.aim(followed.at, rig.goal) : [x, 0, z]
        }
        const shifting = this.shift(rig.isCut || this.still ? null : seconds)
        const turning = rig.step(seconds, {calm: this.calm})
        camera.position.set(...rig.position)
        camera.lookAt(...rig.look)
        const faded = rig.faded.join()
        if (faded !== this.faded) {
            this.faded = faded
            if (this.stage.fade) this.stage.fade(rig.faded)
        }
        return turning || shifting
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

    /** One more frame. It shows what changed, and does not wake the scenery from its rest. */
    wake() {
        if (!this.request && !this.lost && this.scene) this.request = requestAnimationFrame(now => this.frame(now))
    }
    /** The person did something: the scenery goes on. */
    stir() {
        const {isAwake} = this
        this.stirred = performance.now()
        // nothing goes on behind a page, or in a still world
        if ((!isAwake || this.lively < 1) && !this.still && !this.held) this.wake()
    }
    /** Whether what moves by itself may: the person did something a while ago at most, or what a frame takes is being measured. */
    get isAwake() {
        return !!this.measuring || this.restless || performance.now() - this.stirred < this.rest
    }
    /** Moves an actor or the stage on. What one throws is said once: the others and the picture go on. */
    move(one, ...how) {
        try {
            return one.update(...how)
        } catch (err) {
            if (!this.thrown.has(one)) console.error("Village", err)
            this.thrown.add(one)
            return false
        }
    }
    frame(now) {
        this.request = 0
        if (this.isCalm && now - this.last < CALM && !this.measuring && !this.rig.isCut) {
            this.wake()
            return
        }
        // a browser that rounds its clock gives two frames one time
        const seconds = this.last ? Math.max(0.001, Math.min(0.1, (now - this.last) / 1000)) : 1 / 60,
            still = this.still || this.held
        if (!still) this.lively = Math.max(0, Math.min(1, this.lively + (this.isAwake ? seconds : -seconds) / SLOW))
        // gently, so that no part is seen to stop or to set off
        const lively = this.lively * this.lively * (3 - 2 * this.lively)
        let moving = false,
            others = false
        for (const actor of this.actors) {
            const moves = this.move(actor, seconds, {lively})
            if (actor.isOther) others = moves || others
            else moving = moves || moving
        }
        // to walk is to do something
        if (moving) this.stirred = performance.now()
        const turning = this.follow(seconds),
            scenery = this.stage ? this.move(this.stage, seconds, {still, lively}) : false
        // the last picture stays, so its shadows are those of what is in it
        this.shadows(now, moving || others || !(turning || scenery || this.measuring))
        const {info, shadowMap} = this.renderer,
            isWhole = shadowMap.needsUpdate || !shadowMap.enabled
        this.draw()
        if (isWhole) this.spent = {calls: info.render.calls - this.extra.calls, triangles: info.render.triangles - this.extra.triangles} // prettier-ignore
        this.frames++
        // what the page does with a frame does not stop the next one
        try {
            this.onFrame(now, this)
        } catch (err) {
            console.error("Village", err)
        }
        this.count(now, this.last)
        const again = turning || moving || others || scenery || !!this.measuring
        this.isCalm = (scenery || others) && !turning && !moving
        this.last = again ? now : 0
        clearTimeout(this.timer)
        if (again) this.wake()
        else if (!still && this.stage && this.stage.due) this.timer = setTimeout(() => this.wake(), this.stage.due())
    }
    /** The shadows go with the view: the map covers the 96 m around the person. They are drawn again when someone moves, and now and then
     *  for the scenery. */
    shadows(now, moving) {
        const {position} = this.sun.target,
            snap = value => Math.round(value / 8) * 8,
            [x, z] = [snap(this.rig.aimed[0]), snap(this.rig.aimed[2])]
        if (position.x !== x || position.z !== z) {
            position.set(x, 0, z)
            this.sun.position.set(x - 60, 62, z + 70)
        }
        const still = !moving && now - (this.shaded || 0) < 250 && this.shaded
        if (still) return
        this.shaded = now
        this.renderer.shadowMap.needsUpdate = true
    }

    /** Draws the picture. What somebody else put into the scene may throw, and would with every frame: it goes, and the rest is drawn. */
    draw() {
        try {
            this.renderer.render(this.scene, this.camera)
        } catch (err) {
            // it may have stopped while the shadows were drawn, and the next picture would be drawn there
            this.renderer.setRenderTarget(null)
            if (!this.onFault(err)) throw err
            this.renderer.render(this.scene, this.camera)
        }
    }

    /** The milliseconds between frames for so many milliseconds in which it draws all it can. */
    measure(time) {
        return new Promise(done => {
            this.measuring = {times: [], time, until: performance.now() + time, last: 0, done}
            this.wake()
        })
    }
    /** The milliseconds that one frame takes this device, however seldom the browser asks for one. */
    cost() {
        const {renderer} = this,
            gl = renderer.getContext(),
            from = performance.now()
        this.draw()
        // read back, so the card has drawn it
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
        return performance.now() - from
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
        this.place()
        this.wake()
    }
    /** Something lies over these edges of the window by now: the picture is moved, not turned, so what stands in its middle is seen. */
    setInset(inset) {
        const next = {top: 0, right: 0, bottom: 0, left: 0, ...inset}
        if (Object.keys(next).every(side => next[side] === this.inset[side])) return
        this.inset = next
        this.wake()
    }
    /** The picture on its way clear of what lies over it, at once where there are no seconds; true while it is not there. */
    shift(seconds) {
        const {inset, moved} = this,
            goal = [(inset.right - inset.left) / 2, (inset.bottom - inset.top) / 2]
        if (goal.every((value, axis) => value === moved[axis])) return false
        this.moved = goal.map((value, axis) => {
            const next = seconds === null ? value : ease(moved[axis], value, 0.08, seconds)
            return Math.abs(next - value) < 0.5 ? value : next
        })
        this.place()
        return this.moved.some((value, axis) => value !== goal[axis])
    }
    place() {
        const {camera} = this,
            [width, height] = [window.innerWidth, window.innerHeight],
            [x, y] = this.moved
        if (x || y) camera.setViewOffset(width, height, x, y, width, height)
        else camera.clearViewOffset()
        camera.updateProjectionMatrix()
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
            pinch = 0,
            twist = 0
        const span = () => {
            const [a, b] = [...pointers.values()]
            return Math.hypot(a.x - b.x, a.y - b.y)
        }
        const slant = () => {
            const [a, b] = [...pointers.values()]
            return Math.atan2(b.y - a.y, b.x - a.x)
        }
        const hold = () => {
            const all = [...pointers.values()]
            this.hold(...["x", "y"].map(way => all.reduce((sum, one) => sum + one[way], 0) / all.length))
        }
        const isPan = event => this.pans && event.pointerType === "touch"
        // another finger, or one less: what these have hold of is theirs. One that has just come down may be a tap
        const grasp = event => {
            this.rig.hold(null)
            if (isPan(event) && pointers.size && moved === Infinity) hold()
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
            twist = pinch && slant()
            grasp(event)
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
            const pans = isPan(event)
            pointers.set(event.pointerId, {x: event.clientX, y: event.clientY})
            if (pointers.size === 2) {
                const wide = span(),
                    way = slant()
                if (pans) hold()
                // the ground goes round as the fingers do
                if (pinch) this.handle(pans ? Math.atan2(Math.sin(way - twist), Math.cos(way - twist)) : 0, pinch / wide)
                pinch = wide
                twist = way
            } else if (pointers.size === 1 && !isTap(event)) {
                if (pans) hold()
                else this.handle(-dx * 0.006, Math.exp(dy * 0.004))
            }
        })
        const end = event => {
            if (!pointers.delete(event.pointerId)) return
            grasp(event)
            // the other buttons of a mouse turn the view as the first does, and choose nothing
            if (event.type === "pointerup" && event.button === 0 && isTap(event))
                this.select(event.clientX, event.clientY, event.pointerType !== "touch")
        }
        on(this.canvas, "pointerleave", () => this.onPoint(null, []))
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
        // anywhere on the page, and before whoever keeps an event to themselves
        const stir = () => this.stir()
        for (const name of ["pointerdown", "wheel", "keydown", "focus"]) on(window, name, stir, {capture: true, passive: true})
        let spot = ""
        on(
            window,
            "pointermove",
            ({clientX, clientY}) => {
                // some browsers tell of a pointer that lies still, as what is under it changes
                if (spot !== (spot = clientX + " " + clientY)) stir()
            },
            {capture: true, passive: true}
        )
        on(window, "resize", () => this.resize())
        on(document, "visibilitychange", () => {
            this.last = 0
            if (document.hidden) return
            this.stirred = performance.now()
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
        const target = this.targetAt(event.clientX, event.clientY)
        this.canvas.style.cursor = target ? "pointer" : ""
        this.onPoint(target, [event.clientX, event.clientY])
    }
    ray(x, y) {
        const point = new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2),
            caster = new THREE.Raycaster()
        caster.setFromCamera(point, this.camera)
        return caster.ray
    }
    /** The nearest of the stage's targets: a house by its walls, so a gate is looked through, and a thing by its box. One that is faded is
     *  looked through as well. What stands on another target (`station`) is meant before that. */
    targetAt(x, y) {
        const ray = this.ray(x, y),
            hit = new THREE.Vector3(),
            on = new Map()
        let nearest = null,
            best = Infinity
        for (const target of (this.stage && this.stage.targets) || []) {
            if (this.rig.faded.includes(target.id)) continue
            for (const box of this.solids.get(target.id) || [target.box]) {
                if (!ray.intersectBox(box, hit)) continue
                const distance = hit.distanceTo(ray.origin),
                    {station} = target
                if (station && !(on.has(station) && on.get(station).distance <= distance)) on.set(station, {target, distance})
                if (distance < best) {
                    best = distance
                    nearest = target
                }
            }
        }
        // somebody who stands before it is meant first
        const person = this.persons(ray)
        if (person && person.distance < best) return {kind: person.kind || "person", id: person.id}
        const part = nearest && on.get(nearest.id)
        return part ? part.target : nearest
    }
    /** What a click lands on: a target, else the ground. isFine: by a pointer that hits what is small. */
    select(x, y, isFine = true) {
        const target = this.targetAt(x, y)
        if (target) {
            this.onSelect(target, {isFine: isFine && window.innerWidth >= 600})
            return
        }
        const hit = this.ray(x, y).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
        if (hit) this.onGround([hit.x, hit.z])
    }

    dispose() {
        cancelAnimationFrame(this.request)
        clearTimeout(this.timer)
        this.offs.forEach(off => off())
        this.show(null)
        for (const {stage} of this.kept.keys()) if (stage && stage.dispose) stage.dispose()
        this.kept.clear()
        cancelAnimationFrame(this.request)
        this.material.dispose()
        this.texture.dispose()
        this.renderer.dispose()
        this.renderer.forceContextLoss()
        this.canvas.remove()
        this.scene = null
    }
}
