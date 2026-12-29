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
// What the sounds of the village are made of (sounds.mjs plays them).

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

const isAmount = (value, most) => Number.isFinite(value) && value >= 0 && value <= most
/** Whether a sound is one that can be played: up to eight parts and four seconds, and no louder than the bell's twice. */
export const isCue = cue =>
    Array.isArray(cue) &&
    cue.length > 0 &&
    cue.length <= 8 &&
    cue.every(
        ({of, at, long, gain, from, to, pass, q} = {}) =>
            ["noise", "sine", "square", "triangle", "sawtooth"].includes(of) &&
            isAmount(at, 4) &&
            isAmount(long, 4) &&
            long > 0 &&
            isAmount(gain, 0.4) &&
            gain > 0 &&
            [from, to].every(pitch => pitch >= 20 && pitch <= 20000) &&
            (of !== "noise" || (["lowpass", "highpass", "bandpass"].includes(pass) && isAmount(q, 20)))
    )
