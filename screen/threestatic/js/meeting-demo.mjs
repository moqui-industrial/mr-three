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
// A made-up meeting, for measuring and for pictures: as many people as are asked for, whose cameras are canvases on which a face moves, and a
// shared screen that is one as well. It is what js/meeting.mjs answers, by the same names, and nobody is in it.
const NAMES = ["Ada Brook", "Ben Castle", "Cleo Dunn", "Dan Eady", "Eve Farrow", "Finn Gale", "Gwen Hart", "Hal Ives", "Ivy Jago", "Jon Kerr", "Kit Lowe", "Lena Moor", "Max Nye", "Nell Orme", "Otto Pell", "Pia Quill"], // prettier-ignore
    BACKS = ["#8FA9A0", "#C9A27E", "#7D8FA8", "#B7A6C4", "#A9B58A", "#C28E86"],
    SKINS = ["#E9BF9C", "#B9825B", "#7A4F37", "#D9A884"],
    HAIRS = ["#3A2B24", "#B07A3F", "#222222", "#8C8C8C"]

/** Draws somebody at their desk, at a time in seconds. */
function face(ink, [w, h], who, time) {
    const x = w * (0.5 + Math.sin(time * 0.9 + who) * 0.06),
        y = h * (0.47 + Math.sin(time * 1.7 + who * 2) * 0.02),
        size = h * 0.27,
        oval = (cx, cy, rx, ry, color) => {
            ink.fillStyle = color
            ink.beginPath()
            ink.ellipse(cx, cy, rx, ry, 0, 0, 7)
            ink.fill()
        }
    ink.fillStyle = BACKS[who % BACKS.length]
    ink.fillRect(0, 0, w, h)
    ink.fillStyle = "rgba(255, 255, 255, 0.35)"
    ink.fillRect(w * (0.08 + (who % 3) * 0.28), h * 0.08, w * 0.24, h * 0.42)
    oval(x, h * 1.06, size * 1.7, size * 1.35, ["#4C6F8F", "#A5503F", "#61825A", "#5C5470"][who % 4])
    oval(x, y - size * 0.22, size * 0.92, size * 1.08, HAIRS[(who * 3) % HAIRS.length])
    oval(x, y, size * 0.78, size * 0.98, SKINS[(who * 5) % SKINS.length])
    for (const side of [-1, 1]) oval(x + side * size * 0.3, y - size * 0.08, size * 0.085, size * (Math.sin(time + who * 3) > 0.97 ? 0.015 : 0.11), "#1C2733") // prettier-ignore
    oval(x, y + size * 0.46, size * 0.26, size * (0.05 + Math.abs(Math.sin(time * 5 + who)) * 0.09), "#7A2F2A")
}
/** Draws a screen somebody shares: a sheet of figures whose bars grow. */
function sheet(ink, [w, h], time) {
    ink.fillStyle = "#F4F6F8"
    ink.fillRect(0, 0, w, h)
    ink.fillStyle = "#2F4A63"
    ink.fillRect(0, 0, w, h * 0.09)
    ink.fillStyle = "#C3CCD6"
    for (let row = 0; row < 7; row++)
        ink.fillRect(w * 0.04, h * (0.17 + row * 0.11), w * (0.2 + ((row * 7) % 5) * 0.03), h * 0.035)
    for (let bar = 0; bar < 8; bar++) {
        const high = h * (0.18 + 0.12 * (bar % 4) + 0.08 * Math.sin(time + bar))
        ink.fillStyle = bar % 3 ? "#587E70" : "#C98A43"
        ink.fillRect(w * (0.42 + bar * 0.066), h * 0.9 - high, w * 0.045, high)
    }
}

export class DemoMeeting {
    /** count: how many people; cameras: how many of them have one on; stage: "none", "video", "board", "follow" or "speaker". */
    constructor({
        count = 12,
        cameras = count,
        stage = "none",
        figures = [],
        isWritten = true,
        minutes = 25,
        rate = 12,
        size = [320, 180],
        title = "Weekly review",
        board = null
    } = {}) {
        // prettier-ignore
        Object.assign(this, {title, isLive: true, isRecorded: isWritten, isCaptioned: false, rate, drawing: []})
        this.event = {title: "Numbers, then plans", url: "/qapps/Commons/Calendar", thru: Date.now() + minutes * 60000}
        this.notes = {title: "Notes", url: "/qapps/Commons/Knowledge"}
        this.board = board
        this.people = Array.from({length: count}, (_, at) => ({
            legId: "leg" + at,
            name: NAMES[at % NAMES.length],
            isMe: false,
            isMuted: at % 3 === 1,
            isSpeaking: at === 2,
            hand: at === 5 ? 1 : at === 8 ? 2 : 0,
            connection: at === 9 ? "reconnecting" : "good",
            camera: at < cameras ? this.film(size, (ink, time) => face(ink, size, at, time)) : null,
            figure: figures[at] || null
        }))
        this.show(stage)
    }
    /** Puts something on the stage. */
    show(kind) {
        const big = [1280, 720],
            by = "leg2",
            streams = {video: () => (this.shared ||= this.film(big, (ink, time) => sheet(ink, big, time))), speaker: () => this.people[2]?.camera} // prettier-ignore
        this.stage = {
            kind,
            by: kind === "none" ? null : by,
            stream: streams[kind]?.() || null,
            address: kind === "board" ? "/qapps/Comms/Boards/Board?wikiPageId=DEMO" : null,
            path: kind === "follow" ? "/qapps/Accounting/Receivables" : null,
            title: {board: "Sketch of the yard", follow: "Receivables"}[kind] || ""
        }
    }
    /** A stream of a canvas on which something moves. */
    film([wide, high], draw) {
        const canvas = document.createElement("canvas")
        Object.assign(canvas, {width: wide, height: high})
        const ink = canvas.getContext("2d")
        draw(ink, 0)
        this.drawing.push(time => draw(ink, time))
        this.timer ||= setInterval(() => this.drawing.forEach(one => one(performance.now() / 1000)), 1000 / this.rate)
        const stream = canvas.captureStream(this.rate)
        ;(this.streams ||= []).push(stream)
        return stream
    }
    /** What the stage last wished for. */
    want(cameras, {screen = false} = {}) {
        this.wanted = {cameras, screen}
    }
    dispose() {
        clearInterval(this.timer)
        for (const stream of this.streams || []) stream.getTracks().forEach(track => track.stop())
    }
}
