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
// What the spike measures (plan/impl-initial.md P0c): a walk of the streets with the camera turning and zooming, every frame's
// time kept, and how many frames are drawn when nothing moves.
import {STREETS} from "../pure/town.mjs"

const percentile = (sorted, part) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))]
export function summary(times) {
    const sorted = [...times].sort((a, b) => a - b),
        sum = times.reduce((total, time) => total + time, 0)
    if (!sorted.length) return {frames: 0}
    return {
        frames: times.length,
        seconds: +(sum / 1000).toFixed(1),
        median: +percentile(sorted, 0.5).toFixed(1),
        perSecond: +(1000 / percentile(sorted, 0.5)).toFixed(1),
        p95: +percentile(sorted, 0.95).toFixed(1),
        p99: +percentile(sorted, 0.99).toFixed(1),
        worst: +sorted[sorted.length - 1].toFixed(1),
        over50: sorted.filter(time => time > 50).length
    }
}

/** Walk for so many seconds with so many other people about: the frame times, and the time each frame's drawing took here. */
export async function walk(village, {seconds = 60, people = 0, distance = 14} = {}) {
    const {world, stage} = village,
        times = [],
        work = []
    stage.people(people)
    const line = [
        ...STREETS[0],
        ...STREETS[4].slice(1),
        ...STREETS[3].slice().reverse(),
        ...STREETS[2],
        ...STREETS[1].slice().reverse()
    ]
    stage.person.arrived = null
    stage.person.walk(line, {round: true, speed: 5.2})
    world.look({distance, yaw: 0}, true)
    let last = 0,
        started = 0
    const draw = world.frame
    world.frame = function (now) {
        const from = performance.now()
        draw.call(this, now)
        work.push(performance.now() - from)
    }
    await new Promise(resolve => {
        const before = world.onFrame
        world.onFrame = (now, self) => {
            before(now, self)
            if (last) times.push(now - last)
            last = now
            started = started || now
            const at = (now - started) / 1000
            world.goal.yaw = Math.sin(at * 0.35) * 1.2
            world.goal.distance = distance * (1 + 0.7 * Math.sin(at * 0.21))
            if (at > seconds) {
                world.onFrame = before
                resolve()
            }
        }
        world.wake()
    })
    delete world.frame
    stage.person.stand(stage.person.at)
    const {render, memory} = world.renderer.info
    return {
        level: world.level,
        people,
        size: [world.renderer.domElement.width, world.renderer.domElement.height],
        frame: summary(times),
        work: summary(work),
        calls: render.calls,
        triangles: render.triangles,
        geometries: memory.geometries,
        textures: memory.textures,
        labels: village.names.counts
    }
}

/** Frames drawn in so many seconds with nobody else about and no input. */
export async function rest(village, seconds = 5) {
    village.stage.people(0)
    await new Promise(resolve => setTimeout(resolve, 2500))
    const before = village.world.frames
    await new Promise(resolve => setTimeout(resolve, seconds * 1000))
    return {seconds, frames: village.world.frames - before}
}

export function device() {
    const gl = document.createElement("canvas").getContext("webgl2")
    if (!gl) return {webgl2: false}
    const name = gl.getExtension("WEBGL_debug_renderer_info")
    const out = {
        webgl2: true,
        renderer: name ? gl.getParameter(name.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        version: gl.getParameter(gl.VERSION),
        pixelRatio: devicePixelRatio,
        window: [innerWidth, innerHeight],
        agent: navigator.userAgent
    }
    const lose = gl.getExtension("WEBGL_lose_context")
    if (lose) lose.loseContext()
    return out
}
