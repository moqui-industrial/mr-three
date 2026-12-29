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
// Who builds each thing of the town as it is in Millrace, in tables: its buildings of a kind of their own, the things of its streets, and what of these is
// the person's own to read. theme-millrace.mjs puts them in the registry, and scenery.mjs asks that.
import {buildHandcart, drawCartLoad, shadeCart} from "./carts.mjs"
import {buildForum} from "./forum.mjs"
import {buildHouse} from "./house.mjs"
import {buildBarn, buildClockHouse, buildGatehouse, buildMill} from "./landmarks.mjs"
import {TURN} from "./layout.mjs"
import {buildMarketHall} from "./market.mjs"
import {meshOf} from "./mesh.mjs"
import {buildBench, buildCart, buildFlowerbed, buildHedge, buildLantern} from "./nature.mjs"
import {buildJobBoard, buildSignFoot, drawSign, drawSlips, shadeSign} from "./signs.mjs"
import {
    bollardAt,
    buildBoat,
    buildFingerpost,
    buildFountain,
    buildGoods,
    buildMapTable,
    buildNoticeBoard,
    buildPlanter,
    buildSwallow
} from "./street.mjs"
import {buildBannerStaff, buildBeacon, buildHourglass, drawBanner, drawFire, drawSand} from "./terrace.mjs"

/** How wide a tower of the gate is, which the camera and a person keep out of. */
export const GATE_TOWER = 2

/** The buildings by their kind, from the layout's house and what every builder is told. */
export const BUILDINGS = {
    barn: ({size}, more) => buildBarn({width: size[0], depth: size[1], ...more}),
    clockhouse: ({size}, more) => buildClockHouse({width: size[0], depth: size[1], ...more}),
    gatehouse: ({gate, size}, more) =>
        buildGatehouse({gap: gate, tower: GATE_TOWER, wall: (size[0] - gate) / 2 - GATE_TOWER, height: 2.3, ...more}),
    mill: ({size}, more) => buildMill({width: size[0], depth: size[1], ...more}),
    market: ({size}, more) => buildMarketHall({width: size[0], depth: size[1], ...more}),
    forum: (_, more) => buildForum(more),
    /** Any other, from the parameters of its `build`. */
    house: ({size, build: {kind, ...build} = {}}, {seed, ...more}) =>
        buildHouse({seed, width: size[0], depth: size[1], ...build, ...more})
}

/** How a thing of the street is turned that looks to a side. */
export const turnOf = ({face = "south"}) => TURN[face] ?? 0
/** A size on the ground is given from west to east and from north to south; what faces east or west has its length along z. */
const longOf = ({size, face = "south"}) => (face === "east" || face === "west" ? size[1] : size[0])

/** What an object of the layout is, by its kind, in its town: its arrays, its front to +z. */
export const OBJECTS = {
    fountain: ({seed}) => buildFountain({seed}),
    "map-table": ({seed}, town) => buildMapTable({seed, town}),
    swallow: () => buildSwallow(),
    "notice-board": ({seed}) => buildNoticeBoard({seed}),
    cart: ({seed, load}) => buildCart({seed, ...(load ? {load} : {})}),
    handcart: ({seed, mark}) => buildHandcart({seed, mark}),
    "job-board": ({seed}) => buildJobBoard({seed}),
    sign: ({seed}) => buildSignFoot({seed}),
    banner: buildBannerStaff,
    hourglass: buildHourglass,
    beacon: buildBeacon,
    bench: object => buildBench({seed: object.seed, width: longOf(object), stone: object.stone}),
    lantern: () => buildLantern(),
    crates: ({seed}) => buildGoods({kind: "crates", seed}),
    barrels: ({seed}) => buildGoods({kind: "barrels", seed}),
    sacks: ({seed}) => buildGoods({kind: "sacks", seed}),
    planter: ({seed, flowers}) => buildPlanter({seed, flowers}),
    hedge: object =>
        buildHedge({seed: object.seed, length: longOf(object), height: object.height ?? 0.95, depth: Math.min(...object.size)}),
    bed: object => buildFlowerbed({seed: object.seed, width: longOf(object), depth: Math.min(...object.size)}),
    boat: ({seed}) => buildBoat({seed}),
    bollard: () => meshOf(mesh => bollardAt(mesh, 0, 0, 0)),
    fingerpost: () => buildFingerpost()
}

/** What throws the shadow of a kind that is finer than its shadow shows. That of the terrace falls on the ridge behind it, where nobody sees it. */
const unseen = mesh => mesh.box(0, 0, 0, 0.1, 0.1, 0.1, ["ink", 0])
export const CASTERS = {handcart: mesh => shadeCart(mesh), banner: unseen, hourglass: unseen, beacon: unseen}

/** What of a thing in the street is the person's own to read, over its foot. told: {loads: what waits on a handcart, by its id; up: the signs that are up, by
 *  their places; jobs, terrace: as get#StreetState has them}. */
export const STANDING = {
    handcart: (mesh, {id, mark}, {loads}) => loads.has(id) && drawCartLoad(mesh, {mark, ...loads.get(id)}),
    "job-board": (mesh, _, {jobs}) => jobs && drawSlips(mesh, jobs),
    sign: (mesh, {id}, {up}) => up.has(id) && drawSign(mesh, up.get(id)),
    banner: (mesh, _, {terrace}) => terrace.organization && drawBanner(mesh, terrace.organization),
    hourglass: (mesh, _, {terrace}) => drawSand(mesh, terrace.month),
    beacon: (mesh, _, {terrace}) => drawFire(mesh, terrace.checks)
}
/** What throws the shadow of that. */
export const SHADES = {
    handcart: (mesh, {id}, {loads}) => loads.has(id) && shadeCart(mesh, loads.get(id)),
    sign: (mesh, {id}, {up}) => up.has(id) && shadeSign(mesh)
}
