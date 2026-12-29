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
// What someone looks like, as data: what they chose of kits/figures.json, or what the number of their visit gives who chose nothing; the hats
// and the cloak; and the plain people of the distance in the parts they are put together from (crowd.mjs), with how these are held as they walk,
// sit, wave and point. Metres, the feet at 0, the face to +z. No three.js and no page here.
import {meshOf, randomOf} from "./mesh.mjs"
import {BASE_SHADE, COLUMNS, SHADES, uvAt} from "./palette.mjs"

/** The parts of a look, in the order they are offered. */
export const PARTS = ["body", "coat", "skin", "hair", "hat", "cloak"]
/** Of those who chose nothing this part has neither a hat nor a cloak. */
const PLAIN = {hat: 0.55, cloak: 0.7}

/**
 * The look of someone: {body, coat, skin, hair, hat, cloak}, each an entry of kits/figures.json (`choices`). figure is what they chose,
 * {part: id}; a part they did not choose, or one there is not, is the first there is. Where they chose nothing at all it comes of figure.chance, what
 * the server drew for them for this while (script/Seen.js), or of `visit`, the id of the figure; neither says anything of the person. Without one it
 * is the first of each.
 */
export function lookOf(choices, figure, visit = "") {
    const chosen = figure && typeof figure === "object" ? figure : {},
        isChosen = PARTS.some(part => choices[part].some(({id}) => id === chosen[part])),
        chance = (typeof chosen.chance === "string" && chosen.chance) || visit,
        random = !isChosen && chance ? randomOf("look " + chance) : null
    const look = Object.fromEntries(
        PARTS.map(part => {
            const all = choices[part]
            if (!random) return [part, all.find(({id}) => id === chosen[part]) || all[0]]
            return [part, random.chance(PLAIN[part] || 0) ? all[0] : random.pick(all)]
        })
    )
    // no hat goes over a hood
    if (look.body.hair === "hood") look.hat = choices.hat[0]
    return look
}
/** A look as one word: the same for two who look the same. */
export const keyOf = look => PARTS.map(part => look[part].id).join(".")

/** Texture coordinates of a body with the colors of a look in place of those it was painted with. */
export function repainted(uvs, {body, ...look}) {
    const columns = new Map(
        Object.entries(body.takes).map(([part, role]) => [Math.floor(uvAt(role)[0] * COLUMNS), look[part].paint])
    )
    const out = Float32Array.from(uvs)
    for (let at = 0; at < out.length; at += 2) {
        const paint = columns.get(Math.floor(out[at] * COLUMNS))
        if (!paint) continue
        const [role, shift] = paint,
            shade = out[at + 1] * SHADES - 0.5
        ;[out[at], out[at + 1]] = uvAt(role, shade + shift)
    }
    return out
}

// ---- hats and the cloak: on a head of the people kit, 0.84 m wide with its hair and 1.69 m high at the top ----

const round = (mesh, wide, deep, draw) => mesh.group(() => draw(mesh.scale(wide, 1, deep)))
export const HATS = {
    straw: mesh =>
        mesh.group(() => {
            mesh.translate(0, 1.5, -0.02).rotateX(-0.08)
            const lathe = [[0.62, -0.035], [0.6, 0], [0.42, 0.03], [0.4, 0.07], [0.35, 0.22], [0.2, 0.28]] // prettier-ignore
            mesh.lathe(lathe, 12, ["straw", 4], {topPaint: ["straw", 5.4], bottom: true, paints: [["straw", 3], ["straw", 5], ["clothRed", 4], ["straw", 4.6], ["straw", 5.2]]}) // prettier-ignore
        }),
    cap: mesh =>
        mesh.group(() => {
            mesh.translate(0, 1.47, -0.02).rotateX(0.06)
            round(
                mesh,
                1,
                1.02,
                () =>
                mesh.lathe([[0.425, 0], [0.47, 0.08], [0.42, 0.18], [0.22, 0.25]], 10, ["roofSlate", 4], {topPaint: ["roofSlate", 5], paints: [["roofSlate", 3], ["roofSlate", 4], ["roofSlate", 5]]}) // prettier-ignore
            )
            // the peak
            mesh.box(0, 0, 0.44, 0.5, 0.035, 0.22, ["roofSlate", 2.6], {taper: [0.05, 0]})
        }),
    beret: mesh =>
        mesh.group(() => {
            mesh.translate(0.04, 1.5, -0.04).rotateZ(-0.16)
            mesh.lathe([[0.4, -0.03], [0.41, 0.03], [0.5, 0.09], [0.42, 0.18], [0.18, 0.23]], 10, ["clothRed", 4], {topPaint: ["clothRed", 5], paints: [["clothRed", 2.6], ["clothRed", 3.4], ["clothRed", 4.4], ["clothRed", 5]]}) // prettier-ignore
            mesh.cylinder(0, 0.22, 0, 0.025, 0.05, 5, ["clothRed", 3])
        }),
    scarf: mesh => {
        // round the head and knotted behind
        round(mesh, 1, 0.98, () =>
            mesh.group(() => {
                mesh.translate(0, 1.42, -0.02).rotateX(-0.2)
                mesh.lathe([[0.44, 0], [0.445, 0.12], [0.37, 0.25], [0.17, 0.33]], 10, ["clothGreen", 5], {topPaint: ["clothGreen", 6], paints: [["limewash", 4.4], ["clothGreen", 4.6], ["clothGreen", 5.4]]}) // prettier-ignore
            })
        )
        mesh.box(0, 1.24, -0.45, 0.14, 0.16, 0.08, ["clothGreen", 4])
        for (const side of [-1, 1]) mesh.beam([side * 0.04, 1.26, -0.45], [side * 0.12, 1.02, -0.5], 0.09, 0.03, ["clothGreen", 3.6]) // prettier-ignore
    }
}
/** A cloak from the shoulders to the knees, open in front. isPlain: as far off as nobody sees more of it. */
export function cloak(mesh, [role, shift = 0], isPlain = false) {
    const all = [[0.24, 0.98, 0.21], [0.34, 0.84, 0.29], [0.4, 0.55, 0.36], [0.47, 0.25, 0.44]], // prettier-ignore
        rings = isPlain ? [all[0], all[1], all[3]] : all,
        steps = isPlain ? 4 : 8,
        point = ([wide, y, deep], step) => {
            const angle = 0.95 + ((2 * Math.PI - 1.9) * step) / steps
            return [Math.sin(angle) * wide, y, Math.cos(angle) * deep]
        }
    for (let ring = 0; ring + 1 < rings.length; ring++)
        for (let step = 0; step < steps; step++) {
            const [high, low] = [rings[ring], rings[ring + 1]],
                quad = [point(low, step), point(low, step + 1), point(high, step + 1), point(high, step)],
                shade = BASE_SHADE + shift + (step % 2 ? 0.4 : -0.3)
            mesh.face(quad, [role, shade])
            // its lining, which shows beside the arms
            mesh.face([...quad].reverse(), [role, shade - 1.6])
        }
}

// ---- how they walk ----

/** How far the foot that stands moves back in one turn of the legs, in metres, for so much of the run in the walk: measured on the kit's
 *  own clips, whose steps fall together. */
const STRIDES = [
    [0, 1.04],
    [0.125, 1.2],
    [0.25, 1.36],
    [0.375, 1.55],
    [0.5, 1.82],
    [0.625, 2.32],
    [0.75, 2.91],
    [0.875, 3.39],
    [1, 4]
]
/** Seconds for one turn of the legs, from a quick walk on. */
const BEAT = 0.78
/** Slower than this they stand more than they walk. */
const STROLL = 0.6

/** How much of each clip a speed takes, and the seconds a turn of the legs then lasts. The feet stay nearly where they are put at a walk;
 *  at a run they slip, as the clip's short steps would else have to come faster than legs move. */
export function gaitOf(speed) {
    const [slow, fast] = [STRIDES[0][1], STRIDES[STRIDES.length - 1][1]]
    if (speed * BEAT <= slow) {
        const walk = Math.min(1, speed / STROLL)
        return {idle: 1 - walk, walk, run: 0, seconds: slow / Math.max(speed, STROLL)}
    }
    if (speed * BEAT >= fast) return {idle: 0, walk: 0, run: 1, seconds: fast / speed}
    const at = STRIDES.findIndex(([, stride]) => stride >= speed * BEAT),
        [[less, short], [more, long]] = [STRIDES[at - 1], STRIDES[at]],
        run = less + ((more - less) * (speed * BEAT - short)) / (long - short)
    return {idle: 0, walk: 1 - run, run, seconds: BEAT}
}

// ---- the people of the distance ----

/** Near white: a part painted so takes the color of its person's look, and is darker in the lower shades. */
const own = (shade = 7) => ["paper", shade]
/** The bones of the people kit's skeleton that something can hang on, without the points of their names: what a look's own body is drawn on. */
export const BONES = [
    ...["root", "hips", "spine", "chest", "head"],
    ...["l", "r"].flatMap(side => ["upperarm", "lowerarm", "wrist", "hand", "handslot", "upperleg", "lowerleg", "foot", "toes"].map(name => name + side)) // prettier-ignore
]
/** What the parts are turned about, in metres: the shoulder and the hip at the right (+x is their left). */
export const JOINTS = {shoulder: [0.2, 0.86, 0], hip: [0.13, 0.41, 0]}

/** The parts of someone far off, each arrays about the point it is turned about: `body` of the coat's color, `arm` and `leg` twice, `hand` of
 *  the skin's, `head`, and what is on it: hair, short or long, a beard, or a hood. A few dozen triangles each; about 260 for all of someone. */
export const CROWD = {
    body: () =>
        meshOf(mesh =>
            round(
                mesh,
                1,
                0.86,
                () =>
                mesh.lathe([[0.33, 0.28], [0.31, 0.44], [0.3, 0.5], [0.25, 0.74], [0.15, 0.97]], 7, own(), {turn: Math.PI / 7, top: false, paints: [own(6), own(1), own(6.6), own()]}) // prettier-ignore
            )
        ),
    arm: () => meshOf(mesh => mesh.box(0, -0.36, 0, 0.17, 0.4, 0.17, own(6.4), {taper: 0.03, skip: "bottom"})),
    hand: () => meshOf(mesh => mesh.box(0, -0.49, 0, 0.15, 0.15, 0.16, own(6.4), {taper: -0.01, skip: "top"})),
    leg: () =>
        meshOf(mesh => {
            mesh.box(0, -0.29, 0, 0.15, 0.3, 0.16, ["ink", 4.4], {skip: "top bottom"})
            mesh.box(0, -0.41, 0.035, 0.18, 0.15, 0.27, ["oakDark", 4], {taper: [0.01, 0.03], skip: "bottom"})
        }),
    head: () =>
        meshOf(mesh => {
            round(
                mesh,
                1,
                0.94,
                () =>
                mesh.lathe([[0.17, 0.92], [0.35, 1.02], [0.39, 1.22], [0.36, 1.45]], 8, own(), {turn: Math.PI / 8, top: false, paints: [own(5.4), own(6.6), own()]}) // prettier-ignore
            )
            for (const side of [-1, 1]) mesh.box(side * 0.14, 1.2, 0.345, 0.07, 0.1, 0.03, ["charcoal", 3], {skip: "back bottom top"}) // prettier-ignore
            mesh.box(0, 1.13, 0.36, 0.07, 0.09, 0.07, own(6), {taper: [0.015, 0.03], skip: "back bottom"})
        }),
    short: () => meshOf(mesh => hair(mesh, 1.14)),
    long: () => meshOf(mesh => hair(mesh, 0.9)),
    beard: () => meshOf(beard),
    // the head goes on where there is no hair
    crown: () =>
        meshOf(mesh =>
            round(
                mesh,
                1,
                0.94,
                () =>
                mesh.lathe([[0.36, 1.45], [0.35, 1.58], [0.26, 1.67]], 8, own(), {turn: Math.PI / 8, topPaint: own()}) // prettier-ignore
            )
        ),
    hood: () => meshOf(mesh => hood(mesh))
}
/** The same parts for farther off, where a hand is no more than a dot: about 100 triangles for all of someone, and 30 for a hat. */
export const PLAINER = {
    body: () => meshOf(mesh => round(mesh, 1, 0.86, () => mesh.lathe([[0.33, 0.27], [0.26, 0.72], [0.15, 0.97]], 5, own(), {turn: Math.PI / 5, top: false, paints: [own(6), own()]}))), // prettier-ignore
    arm: () => meshOf(mesh => mesh.box(0, -0.46, 0, 0.17, 0.5, 0.17, own(6.4), {taper: 0.03, skip: "bottom top"})),
    leg: () => meshOf(mesh => mesh.box(0, -0.41, 0.01, 0.16, 0.42, 0.2, ["ink", 4], {skip: "bottom top"})),
    head: () => meshOf(mesh => mesh.lathe([[0.17, 0.92], [0.38, 1.14], [0.36, 1.45]], 6, own(), {turn: Math.PI / 6, top: false, paints: [own(5.6), own()]})), // prettier-ignore
    short: () => meshOf(mesh => hair(mesh, 1.14, true)),
    long: () => meshOf(mesh => hair(mesh, 0.9, true)),
    beard: () => meshOf(beard),
    crown: () => meshOf(mesh => mesh.lathe([[0.36, 1.45], [0.26, 1.67]], 6, own(), {turn: Math.PI / 6, topPaint: own()})), // prettier-ignore
    hood: () => meshOf(mesh => hood(mesh, true)),
    hats: Object.fromEntries(
        [
            ["straw", [[0.62, 1.47], [0.41, 1.55], [0.26, 1.76]], ["straw", 5]],
            ["cap", [[0.44, 1.46], [0.46, 1.58], [0.24, 1.72]], ["roofSlate", 4]],
            ["beret", [[0.42, 1.48], [0.5, 1.6], [0.2, 1.74]], ["clothRed", 4]],
            ["scarf", [[0.45, 1.36], [0.42, 1.6], [0.2, 1.76]], ["clothGreen", 5]]
        ].map(([id, lathe, [role, shade]]) => [id, mesh => mesh.lathe(lathe, 6, [role, shade], {topPaint: [role, shade + 1], paints: [[role, shade - 1], [role, shade]]})]) // prettier-ignore
    )
}
/** The parts on the head for each `hair` a body has, and whose color of the look each takes. */
export const WORN = {short: {short: "hair"}, long: {long: "hair"}, beard: {crown: "skin", beard: "hair"}, hood: {hood: "coat"}}
/** Before the chin and the cheeks. */
const beard = mesh => mesh.box(0, 0.86, 0.23, 0.4, 0.27, 0.36, own(6), {taper: [-0.09, -0.02], skip: "back"})
/** As long hair, wider and higher. */
const hood = (mesh, isPlain) => mesh.group(() => hair(mesh.scale(1.1, 1.04, 1.12), 0.9, isPlain))
/** Hair to a height at the back and the sides, and over the forehead in front. */
function hair(mesh, low, isPlain = false) {
    const sides = isPlain ? 6 : 9,
        ring = (radius, y, front = y) =>
            Array.from({length: sides}, (_, at) => {
                const angle = ((at + 0.5) * 2 * Math.PI) / sides + Math.PI,
                    ahead = Math.max(0, Math.cos(angle))
                return [
                    Math.sin(angle) * radius,
                    y + (front - y) * Math.min(1, ahead * 1.9),
                    Math.cos(angle) * radius * 0.96 - 0.02
                ]
            })
    if (isPlain) mesh.loft([ring(0.42, low, 1.42), ring(0.41, 1.5), ring(0.2, 1.69)], own(), {paints: [own(5.6), own(6.8)], topPaint: own(7)}) // prettier-ignore
    else mesh.loft([ring(0.41, low, 1.4), ring(0.43, Math.max(low + 0.15, 1.3), 1.47), ring(0.36, 1.58), ring(0.16, 1.69)], own(), {paints: [own(5), own(6.2), own(7)], topPaint: own(7)}) // prettier-ignore
}

/** How far a leg swings at a walk and at a run, in radians. */
const SWING = {walk: 0.62, run: 0.95}
/**
 * How someone of the distance holds themselves: {rise and back (metres), lean, nod, arms: [left, right], legs: [left, right]}, each of these {swing (forward), out
 * (to the side)} in radians. gait: 0 stands, 1 walks, 2 runs, 3 sits; phase: the part of a turn of the legs; act: what they do with their
 * hands, and since: for how many seconds.
 */
export function poseOf({gait = 0, phase = 0, act = "", since = 0}) {
    const isGoing = gait === 1 || gait === 2,
        far = isGoing ? SWING[gait === 2 ? "run" : "walk"] : 0,
        way = Math.sin(phase * 2 * Math.PI),
        isSeated = gait === 3,
        legs = isSeated ? [{swing: 1.45, out: 0.12}, {swing: 1.45, out: 0.12}] : [{swing: way * far, out: 0}, {swing: -way * far, out: 0}], // prettier-ignore
        arms = [{swing: -way * far * 0.8, out: 0.34}, {swing: way * far * 0.8, out: 0.34}] // prettier-ignore
    if (act === "wave") arms[1] = {swing: 0, out: 2.5 + Math.sin(since * 9) * 0.28}
    if (act === "point") arms[1] = {swing: 1.5, out: 0.05}
    if (act === "knock" || act === "bell") arms[1] = {swing: 1.3 + Math.sin(since * 14) * 0.2, out: 0.05}
    if (act === "shrug") for (const arm of arms) Object.assign(arm, {swing: 0.5, out: 0.95})
    return {
        rise: isGoing ? Math.abs(Math.cos(phase * 2 * Math.PI)) * far * 0.045 : 0,
        // as the kit's own clip sits: on what stands behind their feet
        back: isSeated ? 0.3 : 0,
        lean: gait === 2 ? 0.16 : 0,
        nod: act === "nod" ? Math.max(0, Math.sin(since * 9)) * 0.3 : 0,
        arms,
        legs
    }
}

/**
 * Where a part of someone goes, as the sixteen numbers of a matrix, column by column, in `out` from `first` on. who: {x, z, heading, rise, back, lean};
 * joint: [x, y, z], what the part is turned about, as its own arrays have it at 0; tip: how far it is tipped forward, and out: to their left.
 */
export function putPart(out, first, {x, z, heading, rise = 0, back = 0, lean = 0}, [jx, jy, jz], tip = 0, side = 0) {
    const [sh, ch] = [Math.sin(heading), Math.cos(heading)],
        // about the hips, which stay where they are
        [sl, cl] = [Math.sin(lean), Math.cos(lean)],
        high = jy - HIPS,
        [px, py, pz] = [jx, HIPS + high * cl - jz * sl + rise, high * sl + jz * cl - back],
        [st, ct] = [Math.sin(tip + lean), Math.cos(tip + lean)],
        [so, co] = [Math.sin(side), Math.cos(side)],
        // the part's own three axes: turned out, then tipped
        axes = [[co, so * ct, so * st], [-so, co * ct, co * st], [0, -st, ct]] // prettier-ignore
    axes.forEach(([ax, ay, az], column) => {
        const at = first + column * 4
        out[at] = ch * ax + sh * az
        out[at + 1] = ay
        out[at + 2] = -sh * ax + ch * az
        out[at + 3] = 0
    })
    out[first + 12] = x + ch * px + sh * pz
    out[first + 13] = py
    out[first + 14] = z - sh * px + ch * pz
    out[first + 15] = 1
    return out
}
const HIPS = 0.41

// ---- what is by them: the shape of who is only told to be there, rings about the feet, and what someone does that stays a while ----

/** Who is only told to be there: the tone of the haze over a zone that is shut (room-stage.mjs), darker, or they would be lost in it. */
const veil = (shade = 0) => ["roofSlate", 4.4 + shade]
/** A ring on the ground, dark within and light without, so that it is seen on any ground and without its color. */
const ringOn = (mesh, wide, sides, paint) =>
    mesh.group(() => {
        mesh.translate(0, 0.035, 0).rotateX(-Math.PI / 2)
        mesh.ring(wide - 0.07, wide, 0.02, sides, paint, {side: ["paper", 7], skip: "back"})
        mesh.ring(wide, wide + 0.045, 0.012, sides, ["paper", 7], {skip: "back"})
    })
export const SHAPES = {
    veil: () =>
        meshOf(mesh => {
            mesh.lathe([[0.3, 0.02], [0.27, 0.5], [0.16, 0.95]], 7, veil(), {paints: [veil(-0.6), veil(0.2)]}) // prettier-ignore
            mesh.lathe([[0.16, 0.96], [0.33, 1.12], [0.34, 1.4], [0.18, 1.62]], 7, veil(), {topPaint: veil(1.2), paints: [veil(-0.6), veil(), veil(0.7)]}) // prettier-ignore
        }),
    /** About the person's own feet, with a point where they look, as their arrow on the small map. */
    own: () =>
        meshOf(mesh => {
            ringOn(mesh, 0.5, 20, ["clothRed", 5])
            for (const [wide, y, paint] of [[0.23, 0.035, ["paper", 7]], [0.16, 0.05, ["clothRed", 5]]]) mesh.face([[wide, y, 0.53], [-wide, y, 0.53], [0, y, 0.6 + wide * 1.3]], paint) // prettier-ignore
        }),
    /** About the feet of the one whose card is open: two rings. */
    chosen: () =>
        meshOf(mesh => {
            ringOn(mesh, 0.48, 20, ["ink", 4])
            ringOn(mesh, 0.66, 20, ["ink", 4])
        }),
    /** An arrow that comes down on what is pointed at, and a ring about the spot. */
    point: () =>
        meshOf(mesh => {
            mesh.lathe([[0.02, 0.5], [0.24, 0.86], [0.1, 0.86], [0.1, 1.4]], 6, ["clothRed", 5], {paints: [["clothRed", 4.6], ["clothRed", 3], ["paper", 6]], topPaint: ["paper", 7]}) // prettier-ignore
            mesh.group(() => mesh.translate(0, 0.03, 0).rotateX(-Math.PI / 2).ring(0.4, 0.55, 0.03, 16, ["paper", 7], {side: ["clothRed", 4], skip: "back"})) // prettier-ignore
        }),
    /** Three strokes at each side, as of a hand on wood. */
    knock: () =>
        meshOf(mesh => {
            for (const side of [-1, 1])
                for (const [at, angle] of [-0.6, 0, 0.6].entries()) {
                    const [x, y] = [Math.cos(angle) * side, Math.sin(angle)],
                        from = at === 1 ? 0.26 : 0.22
                    mesh.beam([x * from, 1.3 + y * from, 0], [x * (from + 0.17), 1.3 + y * (from + 0.17), 0], 0.05, 0.05, ["brass", 5.6], {up: [0, 0, 1]}) // prettier-ignore
                }
        }),
    /** Over the head of a visitor from outside: a paper tag on a stick, with its hole and a line on it, dark at the edge. It is told by its shape. */
    visitor: () =>
        meshOf(mesh => {
            const tag = wide => [[-0.26 - wide, 1.98 - wide], [0.26 + wide, 1.98 - wide], [0.26 + wide, 2.26 + wide / 2], [0.1 + wide / 2, 2.42 + wide], [-0.1 - wide / 2, 2.42 + wide], [-0.26 - wide, 2.26 + wide / 2]] // prettier-ignore
            mesh.cylinder(0, 1.7, 0, 0.022, 0.26, 5, ["oakDark", 4])
            mesh.group(() => mesh.translate(0, 0, -0.024).extrude(tag(0.04), 0.024, ["ink", 3], {side: ["ink", 3]}))
            mesh.extrude(tag(0), 0.02, ["paper", 7], {side: ["paper", 5]})
            mesh.box(0, 2.27, 0.022, 0.075, 0.075, 0.01, ["ink", 3], {skip: "back"})
            for (const [y, wide] of [[2.16, 0.34], [2.06, 0.22]]) mesh.box(0, y, 0.022, wide, 0.042, 0.01, ["ink", 3], {skip: "back"}) // prettier-ignore
        }),
    /** The counter's flag: someone is there, and nobody says who. */
    bell: () =>
        meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.13, 0.05, 8, ["oakDark", 4])
            mesh.cylinder(0, 0.05, 0, 0.022, 1.75, 6, ["brass", 5])
            const flag = [[0, 1.36], [0.5, 1.36], [0.38, 1.55], [0.5, 1.74], [0, 1.74]] // prettier-ignore
            mesh.group(() => mesh.translate(0.02, 0, -0.012).extrude(flag, 0.024, ["ochre", 5], {side: ["ochre", 3]}))
        })
}
