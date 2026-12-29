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

const around = ([x, y, z], [wide, high, deep]) => ({min: [x - wide, y - high, z - deep], max: [x + wide, y + high, z + deep]})
/** The two towers of the gate, each up to the edge of its cap and narrower above, so that what is seen over the slope of a cap can be clicked. */
function gateBlocks(gate, top) {
    const half = GATE_TOWER / 2,
        edge = top - 0.7
    return [-1, 1].flatMap(way =>
        [
            [half, 0, edge],
            [half * 0.6, edge, top]
        ].map(([reach, low, high]) => around([way * (gate / 2 + half), (low + high) / 2, 0], [reach, (high - low) / 2, reach]))
    )
}

/** The buildings by their kind, from the layout's house and what every builder is told. What reaches out of a house is part of it (`reach`): the hoist
 *  over the water, the wheel in the race. The camera keeps out of all of its place up to its top, but for what says otherwise (`blocks`): the gate is
 *  open between its towers, and the steps are lower than a person. */
export const BUILDINGS = {
    barn: ({size}, more) => ({
        ...buildBarn({width: size[0], depth: size[1], ...more}),
        reach: [around([0, 5.2, size[1] / 2 + 2.6], [2.3, 3, 2.3])]
    }),
    clockhouse: ({size}, more) => buildClockHouse({width: size[0], depth: size[1], ...more}),
    gatehouse: ({gate, size}, more) => {
        const built = buildGatehouse({
            gap: gate,
            tower: GATE_TOWER,
            wall: (size[0] - gate) / 2 - GATE_TOWER,
            height: 2.3,
            ...more
        })
        return {...built, blocks: gateBlocks(gate, built.bounds.max[1])}
    },
    mill: ({size}, more) => ({
        ...buildMill({width: size[0], depth: size[1], ...more}),
        reach: [around([size[0] / 2 + 1.1, 2, 0], [2, 2.6, 2])]
    }),
    market: ({size}, more) => buildMarketHall({width: size[0], depth: size[1], ...more}),
    forum: (_, more) => ({...buildForum(more), blocks: []}),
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
