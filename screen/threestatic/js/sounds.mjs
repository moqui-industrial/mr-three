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

/**
 * What each is made of: parts of {of ("noise" or a wave of an oscillator), at (when it begins), long (seconds), gain, from and to (hertz: of
 * the tone, or of the filter that the noise goes through), pass (the filter's type), q}. A part is loudest as it begins.
 */
export const CUES = {
    stone: [
        {of: "noise", at: 0, long: 0.05, gain: 0.16, pass: "bandpass", from: 1500, to: 700, q: 0.9},
        {of: "sine", at: 0, long: 0.05, gain: 0.05, from: 150, to: 90}
    ],
    wood: [
        {of: "noise", at: 0, long: 0.06, gain: 0.12, pass: "lowpass", from: 700, to: 260, q: 0.7},
        {of: "sine", at: 0, long: 0.09, gain: 0.16, from: 190, to: 120}
    ],
    door: [
        {of: "noise", at: 0, long: 0.05, gain: 0.2, pass: "bandpass", from: 2300, to: 1400, q: 4},
        {of: "sawtooth", at: 0.06, long: 0.34, gain: 0.018, from: 210, to: 330},
        {of: "noise", at: 0.42, long: 0.12, gain: 0.3, pass: "lowpass", from: 420, to: 150, q: 0.8},
        {of: "sine", at: 0.42, long: 0.14, gain: 0.25, from: 110, to: 60}
    ],
    paper: [
        {of: "noise", at: 0, long: 0.09, gain: 0.1, pass: "highpass", from: 2600, to: 5200, q: 0.6},
        {of: "noise", at: 0.07, long: 0.13, gain: 0.07, pass: "highpass", from: 4200, to: 2400, q: 0.6}
    ],
    bell: [
        {of: "sine", at: 0, long: 1.1, gain: 0.14, from: 1174.7, to: 1174.7},
        {of: "sine", at: 0, long: 0.6, gain: 0.05, from: 2818, to: 2818},
        {of: "noise", at: 0, long: 0.015, gain: 0.08, pass: "highpass", from: 5000, to: 5000, q: 0.7}
    ],
    crate: [
        {of: "noise", at: 0, long: 0.14, gain: 0.3, pass: "lowpass", from: 520, to: 180, q: 0.9},
        {of: "sine", at: 0, long: 0.18, gain: 0.3, from: 130, to: 70},
        {of: "noise", at: 0.16, long: 0.05, gain: 0.1, pass: "bandpass", from: 900, to: 500, q: 1.5}
    ]
}
/** How far one goes with a step, in metres, at a walk and at a run. */
const STEPS = {walk: 0.72, run: 1.25}

/** Plays a cue into a context, at a time of its clock; answers when it is over. */
export function play(context, name, at = context.currentTime, loud = 1) {
    let end = at
    for (const {of, at: after, long, gain, from, to, pass, q} of CUES[name]) {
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
    /** isOn(): whether the person wants them. */
    constructor(isOn) {
        Object.assign(this, {isOn, context: null, gone: 0, last: null})
    }
    /** A browser lets a page be heard only after a key or a click, so what comes before one is not. */
    play(name, loud) {
        const Context = window.AudioContext || window.webkitAudioContext
        if (!this.isOn() || document.hidden || !Context || !CUES[name]) return
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
        this.context = this.context || new Context()
        if (this.context.state === "suspended") this.context.resume()
        play(this.context, name, this.context.currentTime, loud)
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
