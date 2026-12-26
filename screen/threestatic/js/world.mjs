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
// One drawn world on one canvas behind the page: the renderer, the light, the camera and its input, and a loop that draws only
// while something moves. What stands in it is a stage: {scene group, update(seconds) → still moving, targets, dispose}.
import {THREE} from "./kit.mjs"
import {FIELD_OF_VIEW, cameraOf, clampDistance, clearView, ease, stepYaw} from "./pure/camera.mjs"
import {COLUMNS, SHADES, paletteBytes} from "./pure/palette.mjs"

/** What each level of detail draws. The level is the viewer's choice, or what measuring picks for them. */
export const LEVELS = {
    high: {pixelRatio: 2, shadow: 2048, antialias: true, far: true},
    medium: {pixelRatio: 1.5, shadow: 1024, antialias: true, far: true},
    low: {pixelRatio: 1, shadow: 0, antialias: false, far: false}
}
const SKY = {day: ["#CFE0DD", "#F6EBD2"], dark: ["#2B3A46", "#3A4650"]}

/** The palette as a texture every piece shares: one material for all scenery, recolored by its roles. */
export function paletteTexture(roles) {
    const texture = new THREE.DataTexture(paletteBytes(roles), COLUMNS, SHADES, THREE.RGBAFormat, THREE.UnsignedByteType)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.magFilter = texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
}

/** The arrays a builder returns, as a geometry. */
export function geometryOf(arrays) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(arrays.positions, 3))
    geometry.setAttribute("normal", new THREE.BufferAttribute(arrays.normals, 3))
    geometry.setAttribute("uv", new THREE.BufferAttribute(arrays.uvs, 2))
    geometry.setIndex(new THREE.BufferAttribute(arrays.indices, 1))
    return geometry
}

export class World {
    constructor({roles, level = "high", dark = false, onSelect = () => {}, onGround = () => {}, onFrame = () => {}}) {
        this.level = LEVELS[level] ? level : "high"
        const detail = LEVELS[this.level]
        this.canvas = document.createElement("canvas")
        this.canvas.className = "m-three-canvas"
        this.canvas.setAttribute("aria-hidden", "true")
        // throws where the browser gives no WebGL2 context: the caller says so and leaves the page as it is
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: detail.antialias,
            powerPreference: "high-performance"
        })
        this.renderer.shadowMap.enabled = detail.shadow > 0
        this.renderer.shadowMap.type = THREE.PCFShadowMap
        this.renderer.shadowMap.autoUpdate = false
        this.scene = new THREE.Scene()
        this.camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 700)
        this.texture = paletteTexture(roles)
        this.material = new THREE.MeshLambertMaterial({map: this.texture})
        this.onSelect = onSelect
        this.onGround = onGround
        this.onFrame = onFrame
        this.rig = {target: [0, 0, 0], distance: 24, yaw: 0}
        this.goal = {target: [0, 0, 0], distance: 24, yaw: 0}
        this.pitch = undefined
        this.stage = null
        this.frames = 0
        this.request = 0
        this.last = 0
        this.light(detail)
        this.setDark(dark)
        document.body.appendChild(this.canvas)
        this.listen()
        this.resize()
    }

    light(detail) {
        this.hemisphere = new THREE.HemisphereLight("#EAF1EE", "#A08C6C", 1.85)
        // a low sun in the southwest: warm faces toward the gate, long shadows across the streets
        this.sun = new THREE.DirectionalLight("#FFE6BD", 2.35)
        this.sun.position.set(-60, 62, 70)
        this.sun.castShadow = detail.shadow > 0
        if (this.sun.castShadow) {
            this.sun.shadow.mapSize.set(detail.shadow, detail.shadow)
            Object.assign(this.sun.shadow.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 230})
            this.sun.shadow.bias = -0.0006
            this.sun.shadow.normalBias = 0.05
        }
        this.scene.add(this.hemisphere, this.sun, this.sun.target)
    }
    setDark(dark) {
        const [near, haze] = SKY[dark ? "dark" : "day"]
        this.scene.background = new THREE.Color(near)
        this.scene.fog = new THREE.Fog(new THREE.Color(haze), 90, 420)
        this.hemisphere.intensity = dark ? 0.8 : 1.35
        this.sun.intensity = dark ? 0.9 : 2.6
        this.wake()
    }

    /** Put a stage in the world in place of the one there. */
    show(stage) {
        if (this.stage) {
            this.scene.remove(this.stage.group)
            if (this.stage.dispose) this.stage.dispose()
        }
        this.stage = stage
        if (stage) this.scene.add(stage.group)
        this.wake()
    }

    // ---- the camera ----

    /** Move the camera toward a target, a distance or a yaw; at once for a cut. */
    look({target, distance, yaw, pitch}, cut = false) {
        if (target) this.goal.target = target.length === 2 ? [target[0], 0, target[1]] : target.slice()
        if (distance !== undefined) this.goal.distance = clampDistance(distance)
        if (yaw !== undefined) this.goal.yaw = yaw
        this.pitch = pitch
        if (cut) this.rig = {target: this.goal.target.slice(), distance: this.goal.distance, yaw: this.goal.yaw}
        this.cut = this.cut || cut
        this.wake()
    }
    turn(direction) {
        this.look({yaw: stepYaw(this.goal.yaw, direction), pitch: this.pitch})
    }
    zoom(factor) {
        this.look({distance: this.goal.distance * factor, pitch: this.pitch})
    }
    follow(seconds) {
        const {rig, goal} = this
        const step = (value, end, halfLife, near) => {
            const next = ease(value, end, halfLife, seconds)
            return Math.abs(next - end) < near ? end : next
        }
        rig.target = rig.target.map((value, at) => step(value, goal.target[at], 0.1, 0.004))
        rig.distance = step(rig.distance, goal.distance, 0.09, 0.01)
        rig.yaw = step(rig.yaw, goal.yaw, 0.09, 0.0005)
        // what stands between the camera and the person moves the camera, not the view that was asked for
        const clear = clearView({...rig, pitch: this.pitch}, (this.stage && this.stage.blocks) || []),
            seen = this.cut || !this.seen ? clear : this.seen
        this.seen = {distance: step(seen.distance, clear.distance, 0.12, 0.01), pitch: step(seen.pitch, clear.pitch, 0.12, 0.05)}
        this.cut = false
        const {position, look} = cameraOf({...rig, ...this.seen})
        this.camera.position.set(...position)
        this.camera.lookAt(...look)
        return (
            this.seen.distance !== clear.distance ||
            this.seen.pitch !== clear.pitch ||
            rig.distance !== goal.distance ||
            rig.yaw !== goal.yaw ||
            rig.target.some((value, at) => value !== goal.target[at])
        )
    }

    // ---- the loop: a frame is drawn only while something moves ----

    wake() {
        if (!this.request && !this.lost && this.scene) this.request = requestAnimationFrame(now => this.frame(now))
    }
    frame(now) {
        this.request = 0
        const seconds = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60
        const turning = this.follow(seconds)
        const moving = this.stage ? this.stage.update(seconds, this) : false
        // the shadows follow the view: the map covers the 96 m around the person
        const target = this.sun.target.position,
            at = this.rig.target
        const size = 8
        const x = Math.round(at[0] / size) * size,
            z = Math.round(at[2] / size) * size
        if (target.x !== x || target.z !== z) {
            target.set(x, 0, z)
            this.sun.position.set(x - 60, 62, z + 70)
        }
        this.renderer.shadowMap.needsUpdate = true
        this.renderer.render(this.scene, this.camera)
        this.frames++
        this.onFrame(now, this)
        const again = turning || moving || this.busy
        this.last = again ? now : 0
        if (again) this.wake()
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
        on(this.canvas, "pointerdown", event => {
            if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur)
                document.activeElement.blur()
            this.canvas.setPointerCapture(event.pointerId)
            pointers.set(event.pointerId, {x: event.clientX, y: event.clientY})
            moved = pointers.size > 1 ? 99 : 0
            pinch = pointers.size === 2 ? span() : 0
        })
        on(this.canvas, "pointermove", event => {
            const from = pointers.get(event.pointerId)
            if (!from) return
            const dx = event.clientX - from.x,
                dy = event.clientY - from.y
            moved += Math.hypot(dx, dy)
            pointers.set(event.pointerId, {x: event.clientX, y: event.clientY})
            if (pointers.size === 2) {
                const now = span()
                if (pinch) this.zoom(pinch / now)
                pinch = now
            } else if (moved > 5) {
                const pan = event.pointerType === "touch" ? this.touchPans !== false : event.buttons === 2 || event.shiftKey
                if (pan) this.pan(dx, dy)
                else
                    this.look({
                        yaw: this.goal.yaw - dx * 0.006,
                        distance: this.goal.distance * Math.exp(dy * 0.004),
                        pitch: this.pitch
                    })
            }
        })
        const end = event => {
            if (!pointers.delete(event.pointerId)) return
            if (event.type === "pointerup" && moved <= 5) this.select(event.clientX, event.clientY)
        }
        on(this.canvas, "pointerup", end)
        on(this.canvas, "pointercancel", end)
        on(this.canvas, "contextmenu", event => event.preventDefault())
        on(
            this.canvas,
            "wheel",
            event => {
                event.preventDefault()
                this.zoom(Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.004))
            },
            {passive: false}
        )
        on(this.canvas, "webglcontextlost", event => {
            event.preventDefault()
            this.lost = true
        })
        on(this.canvas, "webglcontextrestored", () => {
            this.lost = false
            this.wake()
        })
        on(window, "resize", () => this.resize())
        on(document, "visibilitychange", () => {
            this.last = 0
            if (!document.hidden) this.wake()
        })
    }
    pan(dx, dy) {
        const metre = (this.rig.distance * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / Math.max(1, window.innerHeight)
        const sin = Math.sin(this.rig.yaw),
            cos = Math.cos(this.rig.yaw),
            along = dy * metre * 1.6
        const [x, y, z] = this.goal.target
        this.look({target: [x - dx * metre * cos - along * sin, y, z + dx * metre * sin - along * cos], pitch: this.pitch})
    }
    ray(x, y) {
        const point = new THREE.Vector2((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2)
        const caster = new THREE.Raycaster()
        caster.setFromCamera(point, this.camera)
        return caster.ray
    }
    /** What a click lands on: the nearest of the stage's targets by its box, else the ground. */
    select(x, y) {
        const ray = this.ray(x, y),
            hit = new THREE.Vector3()
        let nearest = null,
            best = Infinity
        for (const target of (this.stage && this.stage.targets) || []) {
            if (!ray.intersectBox(target.box, hit)) continue
            const distance = hit.distanceTo(ray.origin)
            if (distance < best) {
                best = distance
                nearest = target
            }
        }
        if (nearest) {
            this.onSelect(nearest)
            return
        }
        if (ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) this.onGround([hit.x, hit.z])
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
