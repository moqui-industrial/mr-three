/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// The sounds of what a person does in the village: a step, a door, a page, a bell and a crate. Each is made here out of noise and a tone or two,
// so nothing is downloaded and nothing is anybody's. They are off until they are turned on in Settings (THREE_SOUND), and say nothing
// that is not on the page too. In a still world nobody walks, so there are no steps; the others are of what was just done.

import {MILLRACE} from "./pure/theme-millrace.mjs"

/** How far one goes with a step, in metres, at a walk and at a run. */
const STEPS = {walk: 0.72, run: 1.25}

/** Plays a cue (pure/cues.mjs) into a context, at a time of its clock; answers when it is over. */
export function play(context, cue, at = context.currentTime, loud = 1) {
    let end = at
    for (const {of, at: after, long, gain, from, to, pass, q} of cue) {
        const begin = at + after,
            level = context.createGain(),
            source = of === "noise" ? noiseOf(context) : context.createOscillator()
        level.gain.setValueAtTime(0.0001, begin)
        level.gain.exponentialRampToValueAtTime(gain * loud, begin + Math.min(0.008, long / 4))
        level.gain.exponentialRampToValueAtTime(0.0001, begin + long)
        let last = source
        if (of === "noise") {
            last = context.createBiquadFilter()
            Object.assign(last, {type: pass})
            last.Q.value = q
            source.connect(last)
        } else source.type = of
        const pitch = of === "noise" ? last.frequency : source.frequency
        pitch.setValueAtTime(from, begin)
        pitch.exponentialRampToValueAtTime(to, begin + long)
        last.connect(level).connect(context.destination)
        source.start(begin)
        source.stop(begin + long + 0.02)
        end = Math.max(end, begin + long)
    }
    return end
}
const noises = new WeakMap()
/** A second of noise, the same each time. */
function noiseOf(context) {
    if (!noises.has(context)) {
        const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate),
            data = buffer.getChannelData(0)
        let seed = 1
        for (let at = 0; at < data.length; at++) {
            seed = (seed * 48271) % 2147483647
            data[at] = (seed / 2147483647) * 2 - 1
        }
        noises.set(context, buffer)
    }
    const source = context.createBufferSource()
    source.buffer = noises.get(context)
    return source
}

export class Sounds {
    /** isOn(): whether the person wants them; theme: which cue is what (pure/theme.mjs). */
    constructor(isOn, theme = MILLRACE) {
        Object.assign(this, {isOn, theme, context: null, gone: 0, last: null})
    }
    /** A browser lets a page be heard only after a key or a click, so what comes before one is not. */
    play(name, loud) {
        const Context = window.AudioContext || window.webkitAudioContext,
            cue = this.theme.find("cue", name)
        if (!this.isOn() || document.hidden || !Context || !cue) return
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
        this.context = this.context || new Context()
        if (this.context.state === "suspended") this.context.resume()
        play(this.context, cue, this.context.currentTime, loud)
    }
    /** They walked to a place: a step for each so many metres. isCut: they were set down there. */
    walked(at, {isInside, speed, isCut = false}) {
        const {last} = this,
            far = last ? Math.hypot(at[0] - last[0], at[1] - last[1]) : 0
        this.last = at.slice()
        if (isCut || far > 3) {
            this.gone = 0
            return
        }
        this.gone += far
        if (this.gone < (speed > 3.2 ? STEPS.run : STEPS.walk)) return
        this.gone = 0
        this.play(isInside ? "wood" : "stone", 0.7)
    }
    dispose() {
        if (this.context) this.context.close()
        this.context = null
    }
}
