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
// The pictures a meeting has in its room, each drawn on a canvas that is a texture: a surface for the big screen or the board, and one sheet for all
// the plaques, so that twelve moving cameras are one call and one upload. What is on them and when is meeting-stage.mjs' and pure/meeting-view.mjs'.
import {THREE} from "./kit.mjs"
import {geometryOf} from "./material.mjs"
import {NUMBER, cornersOf, initialsOf, laidIn, lettersOf, marksOf} from "./pure/meeting-view.mjs"

const INK = "#1C2733",
    NIGHT = "#0E1620",
    PAPER = "#F7F1E1",
    BRASS = "#D8B25A",
    LIT = "#FFDB7D"
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif'

function canvasOf(wide, high) {
    const canvas = document.createElement("canvas")
    canvas.width = wide
    canvas.height = high
    return canvas
}
function textureOf(canvas) {
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.magFilter = texture.minFilter = THREE.LinearFilter
    texture.generateMipmaps = false
    return texture
}

// ---- moving pictures ----

/** The streams that are drawn, each by a video element of its own that nobody sees or hears. */
export class Videos {
    /** heard(one): that a stream has another frame. */
    constructor(heard = () => {}) {
        this.heard = heard
        this.byStream = new Map()
        // Safari plays none that is not in the page
        this.box = document.createElement("div")
        this.box.setAttribute("aria-hidden", "true")
        this.box.inert = true
        this.box.style = "position: fixed; width: 1px; height: 1px; overflow: hidden; opacity: 0; pointer-events: none"
        document.body.append(this.box)
    }
    /** A stream as {video, frame, isAlways, usedAt}: its element, which plays from the first time it is asked for, and the number of the frame it has by now, by
     *  which each who shows it knows whether that is another. isAlways: the browser does not tell of a frame, and each look counts as one. */
    of(stream, now) {
        let one = this.byStream.get(stream)
        if (!one) {
            const video = document.createElement("video")
            one = {video, frame: 0, isAlways: !video.requestVideoFrameCallback}
            Object.assign(video, {
                muted: true,
                autoplay: true,
                playsInline: true,
                disablePictureInPicture: true,
                srcObject: stream
            })
            this.box.append(video)
            const heard = () => {
                if (!video.srcObject) return
                one.frame++
                this.heard(one)
            }
            const next = () => {
                heard()
                if (video.srcObject) video.requestVideoFrameCallback(next)
            }
            video.addEventListener("loadeddata", heard, {once: true})
            if (!one.isAlways) video.requestVideoFrameCallback(next)
            // one that is stopped by the browser stays on its last frame
            video.play?.().catch(() => {})
            this.byStream.set(stream, one)
        }
        if (one.isAlways && one.usedAt !== now) one.frame++
        one.usedAt = now
        return one
    }
    /** Gives back those that were not asked for in so many milliseconds, and the others when that is so of them, also where no picture is drawn meanwhile. */
    tidy(now, after = 2000) {
        clearTimeout(this.timer)
        let first = Infinity
        for (const [stream, one] of this.byStream)
            if (now - one.usedAt > after) this.end(stream)
            else if (one.usedAt < now) first = Math.min(first, one.usedAt)
        if (first < Infinity) this.timer = setTimeout(() => this.tidy(first + after + 1, after), first + after + 1 - now)
    }
    end(stream) {
        const {video} = this.byStream.get(stream)
        this.byStream.delete(stream)
        video.pause()
        video.srcObject = null
        video.remove()
    }
    dispose() {
        clearTimeout(this.timer)
        for (const stream of [...this.byStream.keys()]) this.end(stream)
        this.box.remove()
    }
}
export const hasPicture = video => video.readyState >= 2 && video.videoWidth > 0

/** Draws a picture in a box (laidIn). */
function lay(ink, source, size, [x, y, w, h], {isMirrored = false, ...how} = {}) {
    const {from, to} = laidIn(size, [w, h], how)
    ink.save()
    ink.imageSmoothingQuality = "high"
    ink.translate(x + w / 2, y + h / 2)
    if (isMirrored) ink.scale(-1, 1)
    ink.drawImage(source, ...from, to[0] - w / 2, to[1] - h / 2, to[2], to[3])
    ink.restore()
}

// ---- a wall ----

/** The metres of a wall for which the sizes of its letters are meant. */
const LARGE = 4.3
/** The big screen or the board: a flat piece at each of its places, all with the one picture. */
export class Surface {
    /** changed(): that another picture is on it. */
    constructor(places, {group, wide = 1024, changed = () => {}}) {
        const [w, h] = places[0].size
        this.changed = changed
        this.places = places.map(place => ({...place, corners: cornersOf(place)}))
        // how wide it is for what is written on it: on a larger one all of it is larger, since it is looked at from farther off
        this.metres = Math.min(w, LARGE)
        this.canvas = canvasOf(wide, Math.round((wide * h) / w))
        this.ink = this.canvas.getContext("2d", {alpha: false})
        this.texture = textureOf(this.canvas)
        this.material = new THREE.MeshBasicMaterial({map: this.texture})
        this.meshes = this.places.map(({corners}) => {
            const mesh = new THREE.Mesh(
                geometryOf({
                    positions: new Float32Array(corners.flat()),
                    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
                    indices: new Uint32Array([0, 1, 2, 0, 2, 3])
                }),
                this.material
            )
            group.add(mesh)
            return mesh
        })
        // what is drawn on it by now
        this.drawn = ""
    }
    get box() {
        return [0, 0, this.canvas.width, this.canvas.height]
    }
    done(what) {
        this.drawn = what
        this.texture.needsUpdate = true
        this.changed()
    }
    fill(color) {
        this.ink.fillStyle = color
        this.ink.fillRect(...this.box)
    }
    /** A picture of a camera, a shared screen or a board. */
    picture(source, size, {what, color = NIGHT, isWhole = true, margin = 0} = {}) {
        const [, , w, h] = this.box
        this.fill(color)
        lay(this.ink, source, size, [margin, margin, w - 2 * margin, h - 2 * margin], {isWhole})
        this.done(what)
    }
    /** A card with a sign and few large words: `title`, and under it `line` where both can be read. sign: "lantern", "window", "screen" or "board";
     *  scale: how many pixels of the window a metre of the wall is. isLight: on paper, as the board is. */
    card({title = "", line = "", button = "", sign = "lantern", isLight = false}, scale, what) {
        const {ink, canvas, metres} = this,
            {width, height} = canvas,
            unit = width / metres,
            [front, back] = isLight ? [INK, PAPER] : [PAPER, INK]
        this.fill(back)
        ink.strokeStyle = BRASS
        ink.lineWidth = unit * 0.035
        const rim = unit * 0.12
        ink.strokeRect(rim, rim, width - 2 * rim, height - 2 * rim)
        const letters = (text, sizes, most, wide = metres - 0.7) =>
            lettersOf(text, {measure: (part, size) => this.wideOf(part, size * unit) / unit, wide, sizes, most, scale})
        const under = letters(button || line, [0.3, 0.24], 1, metres - (button ? 1.6 : 0.7)),
            signHigh = title && letters(title, [0.52, 0.28], 2) ? (button ? 0.42 : 0.62) : 1.25,
            underHigh = button ? 0.62 : 0.4,
            room = height / unit - 0.4,
            // the largest title there is room for, with what is under it, or else without
            fits = [under, null].flatMap(low =>
                [0.52, 0.44, 0.36, 0.3].map(size => ({low, above: letters(title, [size, 0.28], 2)}))
            ),
            highOf = ({above, low}) =>
                signHigh + (above ? 0.16 + above.lines.length * above.size * 1.16 + (low ? underHigh : 0) : 0),
            best = fits.find(one => highOf(one) <= room) || {above: letters(title, [0.3, 0.28], 1), low: null},
            {above} = best,
            low = above && best.low,
            high = highOf(best)
        let y = (height / unit - high) / 2
        this.sign(sign, [width / 2, (y + signHigh / 2) * unit], signHigh * unit, isLight ? "#2F4A63" : LIT)
        y += signHigh + 0.16
        ink.textAlign = "center"
        ink.textBaseline = "middle"
        ink.fillStyle = front
        for (const text of above?.lines || []) {
            this.font(above.size * unit)
            ink.fillText(text, width / 2, (y + above.size * 0.58) * unit)
            y += above.size * 1.16
        }
        if (low) {
            const [text] = low.lines
            if (button) {
                const wide = this.wideOf(text, low.size * unit) + unit * 0.5
                ink.fillStyle = BRASS
                ink.beginPath()
                ink.roundRect((width - wide) / 2, (y + 0.12) * unit, wide, unit * 0.48, unit * 0.1)
                ink.fill()
                ink.fillStyle = NIGHT
            } else ink.globalAlpha = 0.85
            this.font(low.size * unit)
            ink.fillText(text, width / 2, (y + (button ? 0.37 : 0.24)) * unit)
            ink.globalAlpha = 1
        }
        this.done(what)
        // the words that are on it
        this.words = [...(above?.lines || []), ...(low?.lines || [])]
    }
    font(size) {
        this.ink.font = `600 ${size.toFixed(1)}px ${FONT}`
    }
    wideOf(text, size) {
        this.font(size)
        return this.ink.measureText(text).width
    }
    /** A sign in a few strokes, so large, about its middle. */
    sign(name, [x, y], size, color) {
        const {ink} = this,
            at = value => value * size
        ink.save()
        ink.translate(x, y)
        Object.assign(ink, {strokeStyle: color, fillStyle: color, lineWidth: at(0.07), lineJoin: "round", lineCap: "round"})
        const line = (...points) => {
            ink.beginPath()
            points.forEach(([px, py], index) => (index ? ink.lineTo(at(px), at(py)) : ink.moveTo(at(px), at(py))))
            ink.stroke()
        }
        const box = (px, py, w, h, r = 0.04) => {
            ink.beginPath()
            ink.roundRect(at(px), at(py), at(w), at(h), at(r))
        }
        SIGNS[name]({ink, at, line, box})
        ink.restore()
    }
    /** Whether the piece at one of its places is there. */
    show(at, isShown) {
        const mesh = this.meshes[at]
        if (mesh.visible === isShown) return
        mesh.visible = isShown
        this.changed()
    }
    dispose() {
        for (const mesh of this.meshes) {
            mesh.geometry.dispose()
            mesh.parent?.remove(mesh)
        }
        this.material.dispose()
        this.texture.dispose()
        // some browsers keep what is under a canvas until it has no size
        this.canvas.width = this.canvas.height = 0
    }
}
const SIGNS = {
    // the mark of a room to meet in
    lantern({ink, at, line, box}) {
        line([0, -0.5], [0, -0.4])
        line([-0.2, -0.24], [0, -0.4], [0.2, -0.24], [-0.2, -0.24])
        box(-0.2, -0.24, 0.4, 0.56)
        ink.stroke()
        line([-0.27, 0.36], [0.27, 0.36])
        ink.beginPath()
        ink.ellipse(0, at(0.08), at(0.075), at(0.13), 0, 0, 7)
        ink.fill()
    },
    // a page of an app
    window({ink, line, box}) {
        box(-0.46, -0.36, 0.92, 0.72)
        ink.stroke()
        line([-0.46, -0.17], [0.46, -0.17])
        line([-0.28, 0.02], [0.28, 0.02])
        line([-0.28, 0.18], [0.08, 0.18])
    },
    // something is shown and its picture is on its way
    screen({ink, line, box}) {
        box(-0.48, -0.36, 0.96, 0.6)
        ink.stroke()
        line([0, 0.24], [0, 0.42])
        line([-0.2, 0.42], [0.2, 0.42])
    },
    board({ink, line, box}) {
        box(-0.46, -0.36, 0.92, 0.64)
        ink.stroke()
        line([-0.3, 0.12], [-0.12, -0.16], [0.04, 0.08], [0.3, -0.18])
        line([-0.3, 0.28], [-0.36, 0.46])
        line([0.3, 0.28], [0.36, 0.46])
    }
}

// ---- the plaques ----

/** A plaque on the sheet, in pixels. */
const CELL = [256, 212],
    COLUMNS = 4
/** How high the letters of a token are, in parts of its cell's width. */
export const TOKEN = 0.38
/** What is behind the letters of who has no camera on: told apart by the letters, not by these. */
const BEHIND = ["#2F4A63", "#587E70", "#8A4A3C", "#6B4A2E", "#4C6F8F", "#5C5470"]

/** All plaques of a room, and the tokens of the speakers' rail: a sheet of cells, and a flat piece for each that is there, which turns to the camera. */
export class Plaques {
    /** changed(): that one is another or elsewhere. */
    constructor(most, {group, scale = 1, changed = () => {}}) {
        Object.assign(this, {most, changed})
        this.cell = CELL.map(value => Math.round(value * scale))
        const rows = Math.ceil(most / COLUMNS)
        this.canvas = canvasOf(this.cell[0] * COLUMNS, this.cell[1] * rows)
        this.ink = this.canvas.getContext("2d")
        this.texture = textureOf(this.canvas)
        this.material = new THREE.MeshBasicMaterial({map: this.texture, transparent: true, alphaTest: 0.4})
        const uvs = [],
            indices = []
        for (let at = 0; at < most; at++) {
            const [column, row] = [at % COLUMNS, Math.floor(at / COLUMNS)],
                [left, right] = [column / COLUMNS, (column + 1) / COLUMNS],
                [top, bottom] = [1 - row / rows, 1 - (row + 1) / rows]
            uvs.push(left, bottom, right, bottom, right, top, left, top)
            indices.push(at * 4, at * 4 + 1, at * 4 + 2, at * 4, at * 4 + 2, at * 4 + 3)
        }
        const geometry = geometryOf({positions: new Float32Array(most * 12), uvs: new Float32Array(uvs), indices: new Uint32Array(indices)}) // prettier-ignore
        this.mesh = new THREE.Mesh(geometry, this.material)
        // it is moved by its corners, of which the library knows nothing
        this.mesh.frustumCulled = false
        this.mesh.renderOrder = 3
        group.add(this.mesh)
        this.drawn = Array.from({length: most}, () => "")
        // the stream and its frame that a cell has: {one, frame}
        this.films = []
        this.placed = ""
    }
    /** Where each plaque is: its four corners, or null for a cell that is not shown. */
    place(all) {
        const key = all.map(corners => (corners ? corners.map(([x, y, z]) => `${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`).join() : "-")).join("|") // prettier-ignore
        if (key === this.placed) return
        this.placed = key
        const {geometry} = this.mesh,
            position = geometry.getAttribute("position")
        for (let at = 0; at < this.most; at++)
            for (let corner = 0; corner < 4; corner++)
                position.setXYZ(at * 4 + corner, ...(all[at] ? all[at][corner] : [0, 0, 0]))
        position.needsUpdate = true
        this.mesh.visible = all.some(Boolean)
        this.changed()
    }
    /** Has a cell drawn anew, on its own part of the sheet: draw({ink, w, h, u}), u a pixel of the full size. */
    cellAt(at, what, draw) {
        const {ink, cell} = this,
            [w, h] = cell
        ink.save()
        ink.translate((at % COLUMNS) * w, Math.floor(at / COLUMNS) * h)
        ink.clearRect(0, 0, w, h)
        ink.beginPath()
        ink.rect(0, 0, w, h)
        ink.clip()
        draw({ink, w, h, u: w / CELL[0]})
        ink.restore()
        this.drawn[at] = what
        this.isStale = true
    }
    /** Draws a cell: a person's, with their camera picture by `video` or without, or how many more there are; as it is seen so many pixels wide. */
    draw(at, {person, more, wide = CELL[0]}, video, what) {
        this.cellAt(at, what, paper => this.plaque(paper, {person, more, wide}, video))
    }
    plaque({ink, w, h, u}, {person, more, wide}, video) {
        const {isSpeaking, isMuted, hand, connection, name, isMe} = person || {},
            // who speaks has a broad bright frame, the others a narrow one
            marks = marksOf(wide, isSpeaking),
            rim = marks.rim * w,
            radius = marks.sign * w,
            inner = [rim + 5 * u, rim + 5 * u, w - 2 * (rim + 5 * u), h - 2 * (rim + 5 * u)]
        ink.fillStyle = isSpeaking ? LIT : BRASS
        ink.beginPath()
        ink.roundRect(2 * u, 2 * u, w - 4 * u, h - 4 * u, 22 * u)
        ink.fill()
        ink.fillStyle = NIGHT
        ink.beginPath()
        ink.roundRect(rim, rim, w - 2 * rim, h - 2 * rim, 16 * u)
        ink.fill()
        ink.save()
        ink.beginPath()
        ink.roundRect(...inner, 12 * u)
        ink.clip()
        const isAway = ["reconnecting", "poor", "lost"].includes(connection)
        if (video) {
            ink.fillStyle = NIGHT
            ink.fillRect(...inner)
            lay(ink, video, [video.videoWidth, video.videoHeight], inner, {isMirrored: isMe, least: 0.75})
        } else {
            const text = person ? initialsOf(person.called || name) : `+${more}`
            ink.fillStyle = person ? BEHIND[[...String(name || "")].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % BEHIND.length] : INK // prettier-ignore
            ink.fillRect(...inner)
            ink.fillStyle = PAPER
            ink.textAlign = "center"
            ink.textBaseline = "middle"
            // below the signs, where those are large
            const low = isMuted || hand ? Math.max(0, 2 * radius - 0.27 * w) : 0,
                size = Math.min((text.length > 2 ? 86 : 112) * u, (inner[3] - low) * 0.8)
            ink.font = `600 ${Math.round(size)}px ${FONT}`
            ink.fillText(text, w / 2, (h + low) / 2 + 6 * u)
        }
        if (isAway) {
            // seen through a veil, with three dots
            ink.fillStyle = "rgba(14, 22, 32, 0.62)"
            ink.fillRect(...inner)
            ink.fillStyle = PAPER
            for (const dot of [-1, 0, 1]) this.dot(w / 2 + dot * 36 * u, h / 2, 12 * u)
        }
        ink.restore()
        // both above, where no plaque that is nearer lies over them
        const edge = radius + 4 * u
        if (isMuted) this.badge([w - edge, edge], radius, NIGHT, PAPER, "mute")
        if (!hand) return
        const number = marks.hasNumber && typeof hand === "number" ? String(hand) : ""
        if (number) {
            ink.font = `700 ${Math.round(radius * NUMBER)}px ${FONT}`
            const long = ink.measureText(number).width
            ink.fillStyle = LIT
            ink.beginPath()
            ink.roundRect(edge - radius, edge - radius, 2 * radius + long + 0.4 * radius, 2 * radius, radius)
            ink.fill()
            ink.fillStyle = NIGHT
            ink.textAlign = "left"
            ink.textBaseline = "middle"
            ink.fillText(number, edge + 0.85 * radius, edge + 0.08 * radius)
        }
        this.badge([edge, edge], radius, LIT, NIGHT, "hand")
    }
    /** Draws a cell: the round token of somebody who wants to speak, with their letters where these can be read, or how many more do. */
    token(at, {person, more, isFirst}, hasLetters, what) {
        this.cellAt(at, what, ({ink, w, h, u}) => {
            ink.fillStyle = isFirst ? NIGHT : BRASS
            this.dot(w / 2, h / 2, 102 * u)
            ink.fillStyle = isFirst ? LIT : PAPER
            this.dot(w / 2, h / 2, 88 * u)
            const text = person ? initialsOf(person.called || person.name) : `+${more}`
            if (!hasLetters) {
                if (isFirst) this.badge([w / 2, h / 2], 78 * u, LIT, NIGHT, "hand")
                return
            }
            ink.fillStyle = NIGHT
            ink.textAlign = "center"
            ink.textBaseline = "middle"
            ink.font = `700 ${Math.round(TOKEN * w * (text.length > 2 ? 0.8 : 1))}px ${FONT}`
            ink.fillText(text, w / 2, h / 2 + 6 * u)
        })
    }
    /** A disc. */
    dot(x, y, radius) {
        this.ink.beginPath()
        this.ink.arc(x, y, radius, 0, 7)
        this.ink.fill()
    }
    badge([x, y], radius, back, front, sign) {
        const {ink} = this
        ink.fillStyle = back
        this.dot(x, y, radius)
        ink.save()
        ink.translate(x, y)
        ink.scale(radius / 30, radius / 30)
        Object.assign(ink, {strokeStyle: front, fillStyle: front, lineWidth: 5, lineCap: "round"})
        const line = (...points) => {
            ink.beginPath()
            points.forEach(([px, py], index) => (index ? ink.lineTo(px, py) : ink.moveTo(px, py)))
            ink.stroke()
        }
        if (sign === "mute") {
            ink.beginPath()
            ink.roundRect(-6, -17, 12, 22, 6)
            ink.fill()
            ink.beginPath()
            ink.arc(0, -2, 12, 0.2, Math.PI - 0.2)
            ink.stroke()
            line([0, 10], [0, 17])
            ink.strokeStyle = LIT
            line([-16, -16], [16, 16])
        } else {
            // an open hand
            for (const [px, top] of [[-9, -10], [-3, -17], [3, -17], [9, -12]]) line([px, 4], [px, top]) // prettier-ignore
            line([-9, 4], [-16, -2])
            ink.beginPath()
            ink.roundRect(-11, 0, 22, 18, 8)
            ink.fill()
        }
        ink.restore()
    }
    /** What was drawn goes to the graphics card, once a picture. */
    send() {
        if (!this.isStale) return
        this.isStale = false
        this.texture.needsUpdate = true
        this.changed()
    }
    dispose() {
        this.mesh.geometry.dispose()
        this.mesh.parent?.remove(this.mesh)
        this.material.dispose()
        this.texture.dispose()
        this.canvas.width = this.canvas.height = 0
    }
}
