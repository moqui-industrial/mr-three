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
// The look that is built in, of the rooms, as theme-millrace.mjs has that of the town. It is asked for with the first room.
import {CAST} from "./cast.mjs"
import {BARN} from "./fittings-barn.mjs"
import {COMMON} from "./fittings-common.mjs"
import {COUNTING} from "./fittings-counting.mjs"
import {MEETING} from "./fittings-meeting.mjs"
import {PROOFYARD} from "./fittings-proofyard.mjs"
import {COMMON_TRADES} from "./fittings-trades.mjs"
import {VENUES} from "./fittings-venues.mjs"
import {LOOKS} from "./looks.mjs"
import {MOTIONS} from "./motions.mjs"
import {LIGHTS} from "./outside.mjs"
import {Theme} from "./theme.mjs"
import {TRADES} from "./trade-styles.mjs"

/** The light of a room by day and in the evening: the sky's and the floor's, the sun's, what is around the room and behind its windows, how much what is lit
 *  gives, and how strong the lamps are; and at low detail in the evening, when no lamp is lit: what they give comes from above then, as warm and
 *  everywhere the same. What lies around a room has its own (outside.mjs), by its name. */
const LIGHT = {
    "room/day": {sky: "#FFF8EA", ground: "#D8B48C", all: 1.75, sun: "#FFE2B4", strength: 2.5, around: "#CFD8C9", window: "#EAF5F0", glow: 0, lamps: 0}, // prettier-ignore
    "room/dark": {sky: "#8498C4", ground: "#6B4E36", all: 0.72, sun: "#8FA6D6", strength: 0.62, around: "#1B242B", window: "#2A3B58", glow: 1, lamps: 26}, // prettier-ignore
    "room/lampless": {sky: "#FFC48A", ground: "#8A5C3A", all: 1.5, lamps: 0},
    ...Object.fromEntries(
        Object.entries(LIGHTS).flatMap(([name, {day, dark}]) => [
            [`${name}/day`, day],
            [`${name}/dark`, dark]
        ])
    )
}

export const ROOMS = {
    fitting: {...COMMON, ...COMMON_TRADES, ...MEETING, ...VENUES, ...BARN, ...COUNTING, ...PROOFYARD},
    // each by its kind and name, and the first of a kind also for what of that kind has a name that nobody knows
    look: Object.fromEntries(
        Object.entries(LOOKS).flatMap(([kind, looks]) => [
            [kind, Object.values(looks)[0]],
            ...Object.entries(looks).map(([name, look]) => [`${kind}/${name}`, look])
        ])
    ),
    cast: CAST,
    motion: MOTIONS,
    trade: TRADES,
    light: LIGHT
}

/** The rooms of who asks for no other theme: Millrace alone, into which nothing is ever put. */
export const MILLRACE_ROOMS = new Theme()
MILLRACE_ROOMS.add("base", ROOMS, "millrace")

/** The style of a room of a trade in a theme; that of the counting house for a trade that has none. */
export const styleOf = (theme, trade) => theme.merged("trade", "*", theme.find("trade", trade) ? trade : "counting")
