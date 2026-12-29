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
// A look of plain boxes, as a theme pack's module has it: every building, thing, tree, station and decoration is one or two of them. It is what the
// specs hold the check of packs against and change a village to while somebody is in it. fault: one of the names in WRONG, which breaks one rule, or "hidden".
const THINGS = {
    ...{fountain: [3.4, 1, 3.4], "map-table": [1.8, 0.9, 1], swallow: [0.5, 1.6, 0.5], fingerpost: [0.3, 2.4, 0.3]},
    ...{
        "notice-board": [2.2, 1.9, 0.3],
        cart: [1.1, 0.9, 1.6],
        handcart: [1.1, 0.8, 1.9],
        "job-board": [2.6, 2.4, 0.4],
        sign: [0.4, 0.3, 0.4]
    },
    ...{
        banner: [3, 3, 3],
        hourglass: [3, 3, 3],
        beacon: [3, 3, 3],
        planter: [1, 0.7, 1],
        crates: [1.7, 1, 1.4],
        barrels: [1.4, 0.8, 1.2]
    },
    ...{sacks: [1.2, 0.8, 1], bollard: [0.4, 0.7, 0.4], boat: [2, 0.6, 5.6], lantern: [0.3, 2.6, 0.3]}
}
export const WRONG = [
    "footprint",
    "door",
    "walk",
    "solid",
    "height",
    "landmark",
    "table",
    "anchor",
    "triangles",
    "material",
    "built"
]
/** And what the check says where the fault is "hidden": those that are easily missed, in one look. */
export const HIDDEN = [
    "walk house counting",
    "built house mending",
    "built ground basket",
    "built standing job-board",
    "built look stack/crates",
    // of the bodies: one with a bone and one with a part that nobody has, one too high, one sunk into the ground, one with an arm where no shoulder is, one
    // that is too much to draw, and one that is nothing
    ...["bone", "part", "nothing"].map(name => `built body ${name}`),
    ...["high", "sunk"].map(name => `height body ${name}`),
    ...["broad", "arm"].map(name => `footprint body ${name}`),
    ...["near", "far"].map(name => `triangles body ${name}`)
]

const box =
    (...how) =>
    mesh =>
        mesh.box(...how)
/** A body of boxes on the bones of the kit, and of one box for each part of somebody far off. */
export const BODY = {
    bones: {
        chest: box(0, 0.4, 0, 0.5, 0.6, 0.3, ["clothBlue", 4]),
        head: box(0, 1, 0, 0.5, 0.6, 0.5, ["skinMid", 4]),
        ...Object.fromEntries([["l", 1], ["r", -1]].flatMap(([side, way]) => [["upperarm" + side, box(way * 0.5, 0.85, 0, 0.5, 0.15, 0.15, ["clothBlue", 5])], ["upperleg" + side, box(way * 0.13, 0, 0, 0.18, 0.4, 0.2, ["ink", 4])]])) // prettier-ignore
    },
    parts: {
        body: box(0, 0.4, 0, 0.5, 0.6, 0.3, ["paper", 7]),
        head: box(0, 1, 0, 0.5, 0.5, 0.5, ["paper", 7]),
        arm: box(0, -0.4, 0, 0.15, 0.4, 0.15, ["paper", 6]),
        leg: box(0, -0.41, 0, 0.18, 0.4, 0.2, ["ink", 4])
    }
}
const withBones = more => ({...BODY, bones: {...BODY.bones, ...more}}),
    withParts = more => ({...BODY, parts: {...BODY.parts, ...more}}),
    many = draw => mesh => {
        for (let at = 0; at < 500; at++) draw(mesh)
    },
    /** One fault in each. */
    BODIES = {
        bone: withBones({tail: box(0, 0.5, 0, 0.1, 0.1, 0.1, ["ink", 4])}),
        part: withParts({tail: box(0, 0.5, 0, 0.1, 0.1, 0.1, ["ink", 4])}),
        nothing: {bones: {chest() {}}},
        high: withBones({head: box(0, 1, 0, 0.5, 1.2, 0.5, ["skinMid", 4])}),
        sunk: withBones({footl: box(0.13, -0.3, 0, 0.2, 0.4, 0.2, ["ink", 4])}),
        broad: withBones({handl: box(1.2, 0.85, 0, 0.2, 0.2, 0.2, ["skinMid", 4])}),
        // as if it were drawn where it is, and not about its shoulder
        arm: withParts({arm: box(0, 0.5, 0, 0.15, 0.4, 0.15, ["paper", 6])}),
        near: withBones({head: many(BODY.bones.head)}),
        far: withParts({head: many(BODY.parts.head)})
    }

export const data = {
    ...{theme: "boxes", title: "Plain boxes", api: 1, fits: ["millrace"]},
    roles: {limewash: "#E9ECEE", stone: "#C7CDD2", roofSlate: "#59636B"},
    light: {day: {sky: "#DCE8F5"}, "room/day": {all: 1.9}},
    trades: {"*": {floor: ["tiles", ["stone", 5], ["stone", 6], 1], wall: ["tiled", {low: ["limewash", 5], high: ["limewash", 6], beam: ["roofSlate", 4], rail: ["roofSlate", 3]}]}}, // prettier-ignore
    cues: {door: [{of: "sine", at: 0, long: 0.1, gain: 0.1, from: 400, to: 300}]},
    words: {"Counting house": "Accounting office"}
}

export const town =
    (fault = "") =>
    ({meshOf, doorOf, base}) => {
        const boxes = (...all) =>
            meshOf(mesh => all.forEach(([x, y, z, w, h, d, paint, how]) => mesh.box(x, y, z, w, h, d, paint, how)))
        const office = (house, {doorState = "open"} = {}) => {
            const {
                    size: [w, d],
                    id,
                    landmark
                } = house,
                door = {...doorOf(house), width: 1.4},
                is = name => fault === name && id === "counting",
                high = is("height") ? 16 : is("landmark") ? 3 : landmark ? 7 : 4.4,
                [x, , z] = door.at,
                [ox, , oz] = door.facing,
                across = oz ? [1.4, 0.1] : [0.1, 1.4]
            const walls = is("solid") ? [[0, 2.4, 0, w, 1, d, ["limewash", 4]]] : [[0, 0, 0, w, high, d, ["limewash", 4], {faces: {top: ["roofSlate", 4]}}]] // prettier-ignore
            if (is("walk")) walls.push([0, 0, d / 2 + 1.6, 1, 1.5, 0.5, "stone"])
            if (is("built")) throw new Error("no crane came")
            const mesh = boxes(...walls, [x + ox * 0.03, 0, z + oz * 0.03, across[0], 2.2, across[1], [doorState === "open" ? "doorBlue" : "bark", 4]]) // prettier-ignore
            if (is("triangles")) return {...many(mesh), footprint: [w, d], door}
            if (is("material"))
                return {...mesh, colors: new Float32Array((mesh.positions.length / 3) * 4), footprint: [w, d], door}
            const vane = {name: "vane", mesh: boxes([0, 0, 0, 1, 1.5, 0.5, "stone"])}
            return {
                ...mesh,
                ...(is("hidden") ? {moves: [{...vane, at: [0, 0, d / 2 + 1.6]}]} : {}),
                ...(fault === "hidden" && id === "mending" ? {moves: [vane]} : {}),
                footprint: is("footprint") ? [w - 1, d] : [w, d],
                door: is("door") ? {...door, at: [x + oz * 0.3, 0, z - ox * 0.3]} : door,
                nameHigh: high + 0.7
            }
        }
        const many = mesh => {
            const all = meshOf(whole => {
                for (let at = 0; at < 450; at++) whole.append(mesh)
            })
            return all
        }
        const gate = ({size: [w, d], gate}) => {
            const side = (w - gate) / 2
            return {
                ...boxes(...[-1, 1].map(way => [(way * (w - side)) / 2, 0, 0, side, 2.6, d, ["stone", 4]])),
                blocks: [-1, 1].map(way => ({min: [Math.min(way * (gate / 2), (way * w) / 2), 0, -d / 2], max: [Math.max(way * (gate / 2), (way * w) / 2), 2.6, d / 2]})), // prettier-ignore
                gate: {at: [0, 0, 0], width: gate},
                footprint: [w, d]
            }
        }
        const steps = ({size: [w, d]}) => ({
            ...boxes(...[0, 1, 2].map(at => [0, 0, -at * 0.8, w - at, 0.4 * (at + 1), d - at * 1.6, ["stone", 4 + at]])),
            ...{footprint: [w, d], blocks: [], door: {at: [0, 0, d / 2], width: 2, facing: [0, 0, 1]}}
        })
        const long = ({size: [w, d], face}, high, paint) => {
            const [x, z] = face === "east" || face === "west" ? [d, w] : [w, d]
            return boxes([0, 0, 0, x, high, z, paint])
        }
        const crown = (radius, high) => boxes([0, 0, 0, 0.4, high * 0.45, 0.4, ["bark", 4]], [0, high * 0.45, 0, radius * 2, high * 0.5, radius * 2, ["leaf", 4]]) // prettier-ignore
        return {
            building: {
                house: office,
                barn: office,
                clockhouse: office,
                mill: office,
                market: office,
                gatehouse: gate,
                forum: steps
            },
            object: {
                ...Object.fromEntries(Object.entries(THINGS).map(([kind, [w, h, d]]) => [kind, () => boxes([0, 0, 0, w, h, d, ["stone", 4]])])), // prettier-ignore
                bench: object => long(object, 0.45, ["oak", 4]),
                hedge: object => long(object, 0.9, ["leafDark", 4]),
                bed: object => long(object, 0.3, ["leaf", 5])
            },
            ...(fault === "hidden" ? {standing: {"job-board"() {}}} : {}),
            ground: {
                ...(fault === "hidden" ? {basket() {}} : {}),
                tree: () => crown(1.7, 5),
                tuft: () => boxes([0, 0, 0, 0.1, 0.2, 0.1, ["grass", 6]]),
                garden: ({width, depth}) => boxes([0, 0, 0, width, 0.1, depth, ["grass", 5]], ...[-1, 1].map(way => [(way * (width - 0.2)) / 2, 0, 0, 0.2, 0.9, depth, ["oak", 4]]), ...[-1, 1].map(way => [0, 0, (way * (depth - 0.2)) / 2, width, 0.9, 0.2, ["oak", 4]])) // prettier-ignore
            },
            emblem: {coin: () => boxes([0, -0.5, 0, 1.1, 1.1, 0.1, ["brass", 5]])},
            body: {coat: BODY, ...(fault === "hidden" ? BODIES : {})},
            hat: {straw: mesh => mesh.box(0, 1.5, 0, 0.8, 0.3, 0.8, ["ochre", 5])},
            front: Object.fromEntries(Object.keys(base.front).map(name => [name, () => {}]))
        }
    }

export const rooms =
    (fault = "") =>
    ({base}) => ({
        fitting: Object.fromEntries(
            Object.entries(base.fitting).map(([name, draw]) => [
                name,
                (mesh, how) => {
                    const is = what => fault === what && how.id === "receivables"
                    // where books, slips and what lies there go is the station's: its boards are Millrace's, in one tone
                    const told = is("table") ? mesh.box(0, 0, 0, how.width, 0.3, how.depth, ["limewash", 5]) && {books: {at: [0, 0.3, 0], wide: 1}, slips: [0, 0.3, 0]} : draw(mesh, how) // prettier-ignore
                    return is("anchor") ? {} : told
                }
            ])
        ),
        look: {stack: {size: [0.6, 0.5, 0.5], draw: (mesh, {level}) => { if (fault !== "hidden") for (let at = 0; at < level; at++) mesh.box(0, at * 0.16, 0, 0.5, 0.14, 0.4, ["straw", 4 + at]) }}} // prettier-ignore
    })
