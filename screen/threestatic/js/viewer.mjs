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
// The pictures of the m-three-view elements of a page (three-view.js). One renderer draws them all: each picture is drawn on its
// canvas at the picture's size and copied into the picture's own 2D canvas in the same task, where the lines and names are
// written over it. A picture is drawn when its camera, size, theme or data changed, and at rest never. What stands in it is a
// preset's (js/views/<preset>.mjs; js/views/box.mjs says what one must have).
import {THREE} from "./kit.mjs"
import {paletteRoles, paletteTexture} from "./material.mjs"
import {firstOf} from "./pure/clicks.mjs"
import {Losses} from "./pure/losses.mjs"
import * as orbit from "./pure/orbit.mjs"

const MOVE = 240 // milliseconds of a camera's move
const DRAGGED = 5 // pixels a pointer moves before it is a drag and no click
const TURN = 0.0085 // radians for a pixel dragged
const STEP = {button: Math.PI / 6, key: Math.PI / 12}
const LOST_FOR = 5000 // milliseconds a lost context may take to come back
const SHEET = 620 // pixels a picture has across on paper at most, as css/three-view.css has it: the room of a card on A4 and Letter

// ---- the renderer of the page's pictures ----

class Shared {
    constructor(roles) {
        this.canvas = document.createElement("canvas")
        const context = this.canvas.getContext("webgl2", {alpha: true, antialias: true, powerPreference: "low-power"})
        if (!context) throw new Error("the browser gives no WebGL 2")
        this.renderer = new THREE.WebGLRenderer({canvas: this.canvas, context, alpha: true, antialias: true})
        this.renderer.setClearColor(0x000000, 0)
        this.renderer.setScissorTest(true)
        const map = paletteTexture(roles)
        this.solid = new THREE.MeshLambertMaterial({map})
        this.faint = new THREE.MeshLambertMaterial({map, transparent: true, opacity: 0.16, depthWrite: false})
        this.pictures = new Set()
        this.losses = new Losses()
        this.canvas.addEventListener("webglcontextlost", event => {
            event.preventDefault()
            this.lost = true
            clearTimeout(this.wait)
            if (this.losses.isAgain()) this.fail(new Error("the browser took the graphics away twice"))
            else this.wait = setTimeout(() => this.fail(new Error("the graphics did not come back")), LOST_FOR)
        })
        this.canvas.addEventListener("webglcontextrestored", () => {
            clearTimeout(this.wait)
            this.lost = false
            this.pictures.forEach(picture => picture.wake())
        })
    }
    /** As large as the largest picture, and no larger once that is gone. */
    fit() {
        let [width, height] = [1, 1]
        for (const {canvas} of this.pictures) {
            width = Math.max(width, canvas.width)
            height = Math.max(height, canvas.height)
        }
        if (this.canvas.width !== width || this.canvas.height !== height) this.renderer.setSize(width, height, false)
    }
    draw(scene, camera, context, width, height) {
        this.renderer.setViewport(0, 0, width, height)
        this.renderer.setScissor(0, 0, width, height)
        this.renderer.render(scene, camera)
        context.drawImage(this.canvas, 0, this.canvas.height - height, width, height, 0, 0, width, height)
    }
    // every picture falls back to its text; one mounted later starts with a renderer of its own
    fail(err) {
        clearTimeout(this.wait)
        // its context may come back and go again, when the page has another renderer
        if (this.failed) return
        this.failed = true
        shared = null
        ;[...this.pictures].forEach(picture => picture.fail(err))
        this.renderer.dispose()
    }
}
let shared = null
function sharedRenderer() {
    if (!shared) {
        const making = (shared = paletteRoles().then(roles => new Shared(roles)))
        making.catch(() => {
            if (shared === making) shared = null
        })
    }
    return shared
}

// ---- one picture ----

/**
 * Draws a preset's view in a canvas: {turn, tilt, zoom, whole, select, set, show, close}. The preset is one of three-view.js's, and
 * the view as its panel checked it; state is the preset's own (a color, a step). onSelect(id) is called when the viewer chooses
 * a thing in the picture, with "" for none, and changes nothing by itself; onOpen(id, event), where there is one, by a double click on a
 * thing and by Enter with one chosen; onFail(err) when it can draw no more.
 */
export async function open(canvas, preset, view, state, hears) {
    const [{Preset}, renderer] = await Promise.all([import("./views/" + preset + ".mjs"), sharedRenderer()])
    return new Picture(canvas, view, state, Preset, renderer, hears)
}

class Picture {
    constructor(canvas, view, state, Preset, renderer, {onSelect, onOpen, onFail}) {
        Object.assign(this, {canvas, Preset, renderer, onSelect, onOpen, onFail})
        this.context = canvas.getContext("2d")
        this.camera = new THREE.PerspectiveCamera()
        this.frame = null
        this.frames = 0
        this.request = 0
        this.pointers = new Map()
        this.offs = []
        this.still = matchMedia("(prefers-reduced-motion: reduce)")
        this.preset = this.presetOf(view, state)
        this.listen()
        renderer.pictures.add(this)
    }
    presetOf(view, state) {
        let preset = null
        const changed = () =>
            this.guard(() => {
                // one that is still being made is laid out when it is done
                if (!this.frame || !preset || this.preset !== preset) return
                preset.layout(this.frame)
                preset.select(preset.selected)
                this.aim(true)
            })
        preset = new this.Preset(view, this.renderer, changed)
        if (preset.set) preset.set(state)
        return preset
    }
    /** The preset's own state changed. The camera stays where it is, unless the preset says that what it frames is another. */
    set(state) {
        if (!this.preset.set) return
        this.preset.set(state)
        this.wake()
    }
    /** Another view in the same picture; what was chosen stays chosen when it is still there. */
    show(view, state) {
        const {selected} = this.preset
        this.preset.dispose()
        this.preset = this.presetOf(view, state)
        this.preset.select(selected)
        if (!this.frame) return
        this.preset.layout(this.frame)
        this.start()
    }

    // ---- the camera: `way` is where it looks from and how near, `goal` the camera that gives, `at` the one drawn ----

    start() {
        const {look} = this.preset.subject
        this.way = {...look, zoom: 1}
        this.turned = false
        this.aim(true)
    }
    aim(cut = false) {
        if (!this.frame) return
        const {points, insets} = this.preset.subject
        this.goal = {...orbit.fit(points, this.way, this.frame, insets), zoom: this.way.zoom}
        if (cut || !this.at || this.still.matches) {
            this.at = this.goal
            this.move = null
        } else this.move = {from: this.at, since: 0}
        this.wake()
    }
    turnBy(yaw, pitch, cut) {
        if (!this.way) return
        this.way.yaw += yaw
        this.way.pitch = orbit.clampPitch(this.way.pitch + pitch)
        this.turned = true
        this.aim(cut)
    }
    turn(steps, by = "button") {
        this.turnBy(steps * STEP[by], 0)
    }
    tilt(steps, by = "button") {
        this.turnBy(0, (steps * STEP[by]) / 1.5)
    }
    zoom(factor, cut = false) {
        if (!this.way) return
        this.way.zoom = orbit.clampZoom(this.way.zoom * factor)
        this.turned = true
        this.aim(cut)
    }
    /** Move to a thing, or with "" back to all of them. */
    select(id, cut = false) {
        this.preset.select(id)
        if (!this.at) return
        const {look} = this.preset.subject
        this.way = {yaw: orbit.nearestYaw(look.yaw, this.at.yaw), pitch: look.pitch, zoom: 1}
        this.turned = false
        this.aim(cut)
    }
    whole() {
        this.select("")
    }

    // ---- drawing ----

    wake() {
        if (!this.request && !this.closed) this.request = requestAnimationFrame(now => this.guard(() => this.step(now)))
    }
    step(now) {
        this.request = 0
        if (this.move) {
            this.move.since = this.move.since || now
            const part = Math.min(1, (now - this.move.since) / MOVE)
            this.at = part < 1 ? orbit.between(this.move.from, this.goal, part) : this.goal
            if (part < 1) this.wake()
            else this.move = null
        }
        this.draw()
    }
    draw() {
        const {frame, at, camera, canvas, context} = this
        if (!frame || !at || this.renderer.lost) return
        const depths = orbit.projector(at, frame)
        const far = this.preset.points.map(point => depths(point).depth)
        camera.near = Math.max(at.distance * 0.02, Math.min(...far) * 0.8)
        camera.far = Math.max(...far) * 1.2 + at.distance
        camera.fov = orbit.fieldOf(frame, at.zoom)
        camera.aspect = canvas.width / canvas.height
        camera.position.set(...orbit.positionOf(at))
        camera.lookAt(...at.target)
        camera.updateProjectionMatrix()
        this.preset.light(at)
        context.setTransform(1, 0, 0, 1, 0, 0)
        context.clearRect(0, 0, canvas.width, canvas.height)
        this.renderer.draw(this.preset.scene, camera, context, canvas.width, canvas.height)
        context.setTransform(canvas.width / frame.width, 0, 0, canvas.height / frame.height, 0, 0)
        this.preset.write(context, at, this.ink || (this.ink = inkOf(canvas, this.onPaper)))
        this.frames++
    }
    resize() {
        const {clientWidth, clientHeight: height} = this.canvas
        // a picture in a closed tab has no size: it is drawn when it has one
        if (!clientWidth || !height) return
        const width = this.onPaper ? Math.min(SHEET, clientWidth) : clientWidth
        const ratio = this.onPaper ? 2 : Math.min(2, window.devicePixelRatio || 1)
        const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)]
        if (this.frame && this.canvas.width === across && this.canvas.height === down) return
        this.canvas.width = across
        this.canvas.height = down
        this.frame = {width, height}
        this.ink = null
        this.renderer.fit()
        this.preset.layout(this.frame)
        // things may stand otherwise now and be looked at from elsewhere, unless the viewer chose from where
        if (this.turned) this.aim(true)
        else this.start()
        // now, not in the next frame: a canvas with a new size is empty
        cancelAnimationFrame(this.request)
        this.request = 0
        this.draw()
    }
    /** For paper, or for the screen again. A browser lays a page out for paper without a word to what is drawn on it, so the picture is
     *  drawn before that, dark on white and no wider than most sheets have room for; on a narrower one it is made smaller, in proportion
     *  (css/three-view.css). While the graphics are away nothing can be drawn, and paper has what the screen has. */
    print(isPaper) {
        if (isPaper === this.onPaper || (isPaper && this.renderer.lost)) return
        this.onPaper = isPaper
        // drawn also where the size is the same
        this.frame = null
        this.resize()
    }

    // ---- input ----

    on(target, name, listener, options) {
        const guarded = event => this.guard(() => listener(event))
        target.addEventListener(name, guarded, options)
        this.offs.push(() => target.removeEventListener(name, guarded, options))
    }
    get full() {
        const {fullscreenElement} = document
        return !!fullscreenElement && fullscreenElement.contains(this.canvas)
    }
    listen() {
        const {canvas} = this
        const resized = new ResizeObserver(() => this.guard(() => this.resize()))
        resized.observe(canvas)
        const themed = new MutationObserver(() => this.themed())
        for (const part of [document.documentElement, document.body])
            themed.observe(part, {attributes: true, attributeFilter: ["class", "style"]})
        this.offs.push(
            () => resized.disconnect(),
            () => themed.disconnect()
        )
        // a window that moves to a screen with other pixels, and a font that came after the first picture
        this.on(window, "resize", () => this.resize())
        if (document.fonts) this.on(document.fonts, "loadingdone", () => this.themed())
        // the last is for a browser that says neither of the two, and for a page that is shown as it would be printed
        const sheet = matchMedia("print")
        this.onPaper = sheet.matches
        this.on(window, "beforeprint", () => this.print(true))
        this.on(window, "afterprint", () => this.print(false))
        this.on(sheet, "change", () => this.print(sheet.matches))

        this.on(canvas, "pointerdown", event => this.down(event))
        this.on(canvas, "pointermove", event => this.moved(event))
        this.on(canvas, "pointerup", event => this.up(event))
        this.on(canvas, "pointercancel", event => this.up(event))
        this.on(canvas, "pointerleave", () => this.hover(""))
        // the page scrolls under a plain wheel: only a pinch, Ctrl or Cmd, or a picture over the whole screen zooms
        this.on(
            canvas,
            "wheel",
            event => {
                if (!event.ctrlKey && !event.metaKey && !this.full) return
                event.preventDefault()
                const lines = event.deltaMode === 1 ? 16 : 1
                const most = Math.max(-50, Math.min(50, event.deltaY * lines))
                this.zoom(Math.exp(-most * (event.ctrlKey ? 0.01 : 0.004)), true)
            },
            {passive: false}
        )
        this.on(canvas, "keydown", event => this.key(event))
    }
    themed() {
        this.ink = null
        this.wake()
    }
    placeOf(event) {
        const {left, top} = this.canvas.getBoundingClientRect()
        return {x: event.clientX - left, y: event.clientY - top}
    }
    thingAt({x, y}) {
        return this.at ? this.preset.hit(orbit.rayOf(this.at, this.frame, x, y)) : ""
    }
    hover(id) {
        if (this.preset.over === id) return
        this.preset.over = id
        this.canvas.style.cursor = id ? "pointer" : ""
        this.wake()
    }
    span() {
        const [a, b] = [...this.pointers.values()]
        return Math.hypot(a.x - b.x, a.y - b.y)
    }
    down(event) {
        if (event.button !== 0) return
        try {
            this.canvas.setPointerCapture(event.pointerId)
        } catch (err) {
            /* a pointer that is gone again: the drag ends at the canvas's edge */
        }
        this.began = this.placeOf(event)
        this.pointers.set(event.pointerId, this.began)
        this.dragged = this.pointers.size > 1 ? Infinity : 0
        this.pinch = this.pointers.size === 2 ? this.span() : 0
        // one finger turns the picture once it has gone sideways: up or down it is the page's, which scrolls
        this.turning = event.pointerType !== "touch" || this.pointers.size > 1 || this.full
    }
    moved(event) {
        const at = this.placeOf(event),
            from = this.pointers.get(event.pointerId)
        if (event.pointerType === "mouse" && !event.buttons) {
            // no drag goes on when its button was let go unseen, as over a menu of the system
            this.pointers.delete(event.pointerId)
            this.hover(this.thingAt(at))
            return
        }
        if (!from) return
        this.pointers.set(event.pointerId, at)
        if (this.pointers.size === 2) {
            const span = this.span()
            if (this.pinch && span) this.zoom(span / this.pinch, true)
            this.pinch = span
            return
        }
        this.dragged += Math.hypot(at.x - from.x, at.y - from.y)
        if (!this.turning) this.turning = Math.abs(at.x - this.began.x) > Math.abs(at.y - this.began.y)
        if (this.turning && this.dragged > DRAGGED) this.turnBy((from.x - at.x) * TURN, (at.y - from.y) * TURN, true)
    }
    up(event) {
        const at = this.pointers.get(event.pointerId)
        if (!at) return
        this.pointers.delete(event.pointerId)
        if (event.type !== "pointerup" || this.dragged > DRAGGED) return
        const id = this.thingAt(at),
            first = this.onOpen && firstOf(id, event)
        if (first) this.onOpen(first, event)
        else if (id) this.onSelect(id === this.preset.selected ? "" : id)
    }
    key(event) {
        if (event.key === "Enter" && this.onOpen && this.preset.selected) {
            event.preventDefault()
            if (!event.repeat) this.onOpen(this.preset.selected, event)
            return
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return
        const does = {
            ArrowLeft: () => this.turn(1, "key"),
            ArrowRight: () => this.turn(-1, "key"),
            ArrowUp: () => this.tilt(1, "key"),
            ArrowDown: () => this.tilt(-1, "key"),
            "+": () => this.zoom(1.25),
            "=": () => this.zoom(1.25),
            "-": () => this.zoom(0.8),
            0: () => this.home(),
            Home: () => this.home(),
            // with nothing chosen it is the page's
            Escape: this.preset.selected ? () => this.onSelect("") : null
        }[event.key]
        if (!does) return
        event.preventDefault()
        event.stopPropagation()
        does()
    }
    home() {
        if (this.preset.selected) this.onSelect("")
        else this.whole()
    }

    // ---- the end ----

    guard(run) {
        if (this.closed) return
        try {
            run()
        } catch (err) {
            this.fail(err)
        }
    }
    fail(err) {
        this.close()
        this.onFail(err)
    }
    close() {
        if (this.closed) return
        this.closed = true
        cancelAnimationFrame(this.request)
        this.offs.forEach(off => off())
        this.pointers.clear()
        this.preset.dispose()
        this.renderer.pictures.delete(this)
        this.renderer.fit()
    }
}

// ---- the pen: the page's own text color and font, and on paper black on white ----

function inkOf(canvas, onPaper) {
    const style = getComputedStyle(canvas)
    const size = parseFloat(style.fontSize) || 12
    // what lies behind the picture, to set the text off from what it covers
    let behind = "rgb(255, 255, 255)"
    for (let part = onPaper ? null : canvas; part; part = part.parentElement) {
        const color = getComputedStyle(part).backgroundColor
        if (color && color !== "transparent" && !/^rgba\(.*, 0\)$/.test(color)) {
            behind = color
            break
        }
    }
    const {fontFamily} = style,
        color = onPaper ? "rgb(0, 0, 0)" : style.color
    const ink = {
        color,
        behind,
        size,
        font: `500 ${size}px ${fontFamily}`,
        strong: `600 ${size + 1}px ${fontFamily}`,
        text(ctx, text, x, y, quiet) {
            ctx.textBaseline = "top"
            ctx.textAlign = "left"
            ctx.lineJoin = "round"
            ctx.lineWidth = 4
            ctx.strokeStyle = behind
            ctx.globalAlpha = 0.85
            ctx.strokeText(text, x, y)
            ctx.globalAlpha = quiet ? 0.75 : 1
            ctx.fillStyle = color
            ctx.fillText(text, x, y)
            ctx.globalAlpha = 1
        },
        // thin lines, drawn once broad in the color behind them
        path(ctx, trace) {
            for (const [stroke, width, alpha] of [
                [behind, 3.5, 0.7],
                [color, 1.1, 0.9]
            ]) {
                ctx.beginPath()
                trace()
                ctx.strokeStyle = stroke
                ctx.lineWidth = width
                ctx.globalAlpha = alpha
                ctx.stroke()
            }
            ctx.globalAlpha = 1
        }
    }
    return ink
}
