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
// The look that is built in, of the town: under every pack and every mod, so that whatever these do not know is built as it is here. What the rooms have
// is in theme-millrace-rooms.mjs, which is asked for with the first room and not with the town.
import {buildLoad} from "./carts.mjs"
import {CUES} from "./cues.mjs"
import {EMBLEMS, buildEmblem} from "./emblems.mjs"
import {buildCeiba} from "./forum.mjs"
import {buildLand, buildStreets, buildTuft, buildWater} from "./ground.mjs"
import {drawDoor} from "./meeting-doors.mjs"
import {buildTree} from "./nature.mjs"
import {drawBunting} from "./signs.mjs"
import {buildClouds, buildCottage, buildRidges, buildSky} from "./sky.mjs"
import {buildGarden, buildWorksWall, drawBasket} from "./street.mjs"
import {Theme} from "./theme.mjs"
import {BUILDINGS, CASTERS, OBJECTS, SHADES, STANDING} from "./town-parts.mjs"
import {FRONTS} from "./trades.mjs"

/** Late morning, and the last light of an evening: the sky's and the ground's light, the sun's, and the haze of what is far. */
const LIGHT = {
    "town/day": {sky: "#BFC8FF", ground: "#E2AC80", all: 1.6, sun: "#FFD79C", strength: 3.55, haze: "#F1D9C4", glow: 0},
    "town/dark": {sky: "#7384CC", ground: "#5A4252", all: 1.5, sun: "#FF9C66", strength: 0.8, haze: "#5C5878", glow: 1.15}
}

export const TOWN = {
    building: BUILDINGS,
    front: FRONTS,
    object: OBJECTS,
    caster: CASTERS,
    standing: STANDING,
    shade: SHADES,
    ground: {
        ...{land: buildLand, water: buildWater, ways: buildStreets, ridges: buildRidges, tuft: buildTuft, tree: buildTree},
        ...{greatTree: buildCeiba, bunting: drawBunting, load: buildLoad},
        ...{garden: buildGarden, wall: buildWorksWall, basket: drawBasket, meetingDoor: drawDoor},
        ...{cottage: buildCottage, sky: buildSky, clouds: buildClouds}
    },
    emblem: Object.fromEntries(EMBLEMS.map(name => [name, options => buildEmblem(name, options)])),
    light: LIGHT,
    cue: CUES
}

/** The theme of who asks for no other: Millrace alone, into which nothing is ever put. */
export const MILLRACE = new Theme()
MILLRACE.add("base", TOWN, "millrace")
