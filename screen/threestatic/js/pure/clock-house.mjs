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
// The clock house. landmarks.mjs gives it out with the others.
import {Mesh, meshOf, randomOf} from "./mesh.mjs"
import {doorAt, quoins, windowAt} from "./parts.mjs"
import {buildRoof} from "./roof.mjs"
import {THRESHOLD} from "./house.mjs"
import {DIAL} from "./palette.mjs"
import {STONE, TIMBER, shell, sizeOf, within} from "./shell.mjs"

/** A clock's face with its middle at the origin, facing +z: a rim, a pale disc and twelve marks. */
function clockFace(mesh, radius) {
    const disc = Array.from({length: 20}, (_, at) => [
        Math.cos((at * Math.PI) / 10) * radius * 0.92,
        Math.sin((at * Math.PI) / 10) * radius * 0.92,
        0.05
    ])
    mesh.face(disc, DIAL)
    mesh.ring(radius * 0.88, radius, 0.13, 20, ["brass", 5], {side: ["brass", 3], skip: "back"})
    for (let hour = 0; hour < 12; hour++) {
        const long = hour % 3 === 0
        mesh.group(() =>
            mesh
                .rotateZ((hour * Math.PI) / 6)
                .panel(long ? -0.055 : -0.035, long ? 0.055 : 0.035, radius * (long ? 0.62 : 0.7), radius * 0.83, 0.062, [
                    "ink",
                    3
                ])
        )
    }
}

/** Both hands of one face at a time, as minutes of the day, about the middle of the face. */
export function handsAt({hands: {hour, minute}, faces}, minutes) {
    return meshOf(part => {
        for (const {at, turn} of faces)
            part.at(...at, turn, () => {
                part.group(() => part.rotateZ((-minutes / 720) * 2 * Math.PI).append(hour))
                part.group(() => part.rotateZ((-minutes / 60) * 2 * Math.PI).append(minute))
            })
    })
}

/** One hand pointing up from its pivot at the origin, in front of the face at z = 0. */
const handOf = (length, width, z) =>
    meshOf(part =>
        part.group(() =>
            part.translate(0, 0, z).extrude(
                [
                    [-width / 2, -length * 0.2],
                    [width / 2, -length * 0.2],
                    [width * 0.36, length * 0.66],
                    [width * 0.95, length * 0.74],
                    [0, length],
                    [-width * 0.95, length * 0.74],
                    [-width * 0.36, length * 0.66]
                ],
                0.04,
                ["ink", 3]
            )
        )
    )

/**
 * The clock house: two low wings and a tower in front of them, with a face to the front and to both sides and the row
 * of seven day tiles below the front one. spec: width (10.5), depth (5.5), eaves (4.4) of the wings, tower (its width,
 * 3.5), tip (the flagpole's, 14), flag (true), doorState (open, shuttered), seed.
 *
 * Returns the arrays with door, footprint (the tower stands in front of it by `ahead`), faces [{at, turn}], the middles
 * of the faces with their angle about y, pivot (faces[0].at), hands {hour, minute} (arrays that point up from the
 * pivot; turn them by a negative angle about z), and dayTiles [{at, size}], Monday first. The clock is its emblem, so
 * it gives no emblemAt.
 */
export const buildClockHouse = (spec = {}) => within("clockHouse", detail => drawClockHouse(spec, detail), spec)

function drawClockHouse(spec, detail) {
    const size = (...rest) => sizeOf("clockHouse", spec, ...rest)
    const [width, depth, eaves] = [size("width", 10.5, 8, 16), size("depth", 5.5, 4.5, 9), size("eaves", 4.4, 3.4, 5.4)]
    const [tower, tip] = [size("tower", 3.5, 3.2, 4.2), size("tip", 14, 12.5, 20)]
    const random = randomOf(spec.seed ?? 1)
    const mesh = new Mesh()
    const ahead = 0.8
    const half = tower / 2
    const [doorState, closed] = [spec.doorState, spec.doorState === "shuttered"]

    // The wings.
    shell(
        mesh,
        random,
        width,
        depth,
        eaves,
        (side, wall) => {
            const slots =
                side === "front"
                    ? [-1, 1].map(way => (way * (half + wall)) / 2)
                    : side === "back"
                      ? [-wall * 0.6, 0, wall * 0.6]
                      : [0]
            const plan = {width: 0.75, height: 0.95, full: side === "front", closed}
            return slots.flatMap(x => [
                windowAt(mesh, random, x, 0.95, plan),
                windowAt(mesh, random, x, eaves - 1.45, {...plan, height: 0.85})
            ])
        },
        {course: 0.55, part: 0.2, detail}
    )
    const wings = buildRoof(mesh, random, {
        kind: "hip",
        length: width,
        span: depth,
        eaves,
        pitch: 36,
        over: 0.35,
        row: 0.75 / detail,
        width: 1.2 / detail
    })

    // The tower stands on a base of plain ironstone; its shaft is limewashed between cornerstones.
    const base = 3.75
    const stage = tip * 0.48
    const cornice = stage + 2.7
    const front = depth / 2 + ahead
    mesh.group(() => {
        mesh.translate(0, 0, front - half)
        const thick = tower + 0.16
        shell(
            mesh,
            random,
            thick,
            thick,
            base,
            side =>
                side === "front"
                    ? [
                          doorAt(mesh, random, 0, THRESHOLD, {
                              kind: "arched",
                              width: 1.6,
                              height: 2.7,
                              role: STONE,
                              leafRole: TIMBER,
                              state: doorState
                          })
                      ]
                    : [],
            {role: STONE, part: 0.5, course: 0.47, back: false}
        )
        mesh.box(0, base, 0, thick + 0.2, 0.2, thick + 0.2, [STONE, 5], {chamfer: 0.05})
        shell(
            mesh,
            random,
            tower,
            tower,
            stage - 0.62,
            side => (side === "back" ? [] : [windowAt(mesh, random, 0, base + 0.7, {width: 0.7, height: 1.1, closed})]),
            {from: base + 0.2, base: false, course: 0.45, back: stage - 0.62 > wings.top}
        )
        // The band that carries the day tiles, then the clock's stage.
        mesh.box(0, stage - 0.62, 0, tower + 0.18, 0.62, tower + 0.18, [STONE, 3.4])
        mesh.box(0, stage, 0, tower + 0.34, 0.16, tower + 0.34, [STONE, 5], {chamfer: 0.04})
        mesh.box(0, stage + 0.16, 0, tower, cornice - stage - 0.16, tower, ["limewash", 4], {skip: "bottom top"})
        quoins(mesh, random, tower, tower, cornice, STONE, {
            from: stage + 0.16,
            course: 0.44,
            long: 0.62,
            short: 0.4,
            proud: 0.05
        })
    })
    const middle = [0, (stage + 0.16 + cornice) / 2, front]
    const radius = Math.min(1.22, tower / 2 - 0.42)
    const faces = [
        {at: [middle[0], middle[1], front], turn: 0},
        {at: [half, middle[1], front - half], turn: Math.PI / 2},
        {at: [-half, middle[1], front - half], turn: -Math.PI / 2}
    ]
    for (const face of faces) mesh.at(...face.at, face.turn, () => clockFace(mesh, radius))
    const tile = Math.min(0.4, (tower - 0.2) / 7 - 0.05)
    const dayTiles = Array.from({length: 7}, (_, at) => {
        const spot = [(at - 3) * (tile + 0.055), stage - 0.31, front + 0.09]
        // Five working days are glazed blue and the last two green, so the week has a shape without a word.
        mesh.box(
            spot[0],
            spot[1] - tile / 2,
            spot[2] + 0.02,
            tile,
            tile,
            0.06,
            [at < 5 ? "clothBlue" : "riverGreen", 5 + (at % 2) * 0.8],
            {skip: "back"}
        )
        mesh.panel(spot[0] - tile * 0.3, spot[0] + tile * 0.3, spot[1] - tile * 0.3, spot[1] + tile * 0.3, spot[2] + 0.056, [
            "paper",
            5
        ])
        return {at: [spot[0], spot[1], spot[2] + 0.05], size: tile}
    })

    // The top: cornice, slate skirt, open lantern with the bell, spire, ball, pole and flag.
    mesh.group(() => {
        mesh.translate(0, cornice, front - half)
        mesh.box(0, 0, 0, tower + 0.34, 0.18, tower + 0.34, [TIMBER, 4])
        mesh.box(0, 0.18, 0, tower + 0.6, 0.12, tower + 0.6, [TIMBER, 5], {})
        const quarter = Math.PI / 4
        const square = radiusOf => radiusOf * Math.SQRT2
        mesh.lathe(
            [
                [square(half + 0.24), 0.3],
                [square(0.98), 0.72],
                [square(0.9), 0.86]
            ],
            4,
            ["roofSlate", 4],
            {
                turn: quarter,
                paints: [
                    ["roofSlate", 4],
                    ["doorBlue", 5]
                ],
                topPaint: ["oakDark", 3]
            }
        )
        const spire = 1.62
        for (const [x, z] of [
            [1, 1],
            [-1, 1],
            [-1, -1],
            [1, -1]
        ]) {
            mesh.box(x * 0.76, 0.86, z * 0.76, 0.2, spire - 0.86, 0.2, [TIMBER, 4], {skip: "bottom top"})
            for (const [dx, dz] of [
                [-x, 0],
                [0, -z]
            ]) {
                // Both ends are inside other timbers: the foot in the post, the head in the plate.
                mesh.beam(
                    [x * 0.76, spire - 0.42, z * 0.76],
                    [x * 0.76 + dx * 0.5, spire + 0.05, z * 0.76 + dz * 0.5],
                    0.12,
                    0.12,
                    [TIMBER, 5],
                    {skip: "top bottom"}
                )
            }
        }
        mesh.group(() =>
            mesh.translate(0, 0.96, 0).lathe(
                [
                    [0.32, 0],
                    [0.24, 0.12],
                    [0.18, 0.36],
                    [0.05, 0.44]
                ],
                8,
                ["brass", 4],
                {bottom: true}
            )
        )
        mesh.beam([0, 1.38, 0], [0, spire, 0], 0.06, 0.06, "iron", {skip: "top bottom"})
        mesh.box(0, spire, 0, 1.95, 0.14, 1.95, [TIMBER, 5])
        // The spire's slates lie in three rows, each standing out a little over the next.
        const peak = tip - cornice - 1.0
        const rows = 4
        const widthAt = part => 1.08 * (1 - part) ** 1.15 + 0.05
        for (let row = 0; row < rows; row++) {
            const [low, high] = [
                spire + 0.14 + ((peak - spire - 0.14) * row) / rows,
                spire + 0.14 + ((peak - spire - 0.14) * (row + 1)) / rows
            ]
            for (let face = 0; face < 8; face++) {
                const at = (radiusOf, step, y) => [
                    Math.sin((step + 0.5) * quarter) * radiusOf,
                    y,
                    Math.cos((step + 0.5) * quarter) * radiusOf
                ]
                const [wide, thin] = [widthAt(row / rows) + 0.06, widthAt((row + 1) / rows)]
                const shade = 4 + random.pick([-1, -0.5, 0, 0.5, 1])
                mesh.face(
                    [at(wide, face, low), at(wide, face + 1, low), at(thin, face + 1, high), at(thin, face, high)],
                    ["roofOchre", shade]
                )
                mesh.face(
                    [at(wide - 0.12, face + 1, low), at(wide, face + 1, low), at(wide, face, low), at(wide - 0.12, face, low)],
                    ["roofOchre", 2]
                )
            }
        }
        mesh.group(() =>
            mesh.translate(0, peak - 0.04, 0).lathe(
                [
                    [0.04, 0],
                    [0.13, 0.08],
                    [0.13, 0.18],
                    [0.03, 0.27]
                ],
                6,
                ["brass", 5]
            )
        )
        const pole = tip - cornice
        mesh.cylinder(0, peak + 0.2, 0, 0.035, pole - peak - 0.2, 5, ["brass", 4])
        if (spec.flag !== false) {
            const [high, low] = [pole - 0.05, pole - 0.58]
            const wave = [
                [0.03, 0],
                [0.45, 0.12],
                [0.9, -0.05],
                [1.3, 0.08]
            ]
            for (let at = 0; at < 3; at++) {
                const [[x0, z0], [x1, z1]] = [wave[at], wave[at + 1]]
                const drop = x => (x > 0.03 ? 0.05 * Math.sin(x * 4) : 0)
                const front4 = [
                    [x0, low - drop(x0), z0],
                    [x1, low - drop(x1), z1],
                    [x1, high - drop(x1), z1],
                    [x0, high - drop(x0), z0]
                ]
                // Its two sides lie in one place: only the one turned to the camera is drawn.
                mesh.face(front4, ["clothBlue", 4 - (at % 2) * 0.8])
                mesh.face([...front4].reverse(), ["clothBlue", 3])
            }
        }
    })
    return {
        ...mesh.toArrays(),
        faces,
        pivot: faces[0].at,
        hands: {hour: handOf(radius * 0.56, 0.13, 0.08), minute: handOf(radius * 0.8, 0.1, 0.13)},
        dayTiles,
        door: {at: [0, THRESHOLD, front + 0.08], width: 1.6, height: 2.7, facing: [0, 0, 1]},
        footprint: [width, depth],
        ahead: ahead + 0.08,
        eaves,
        top: tip,
        // over its door and under its dials, which a name would hide
        nameHigh: faces[0].at[1] - radius - 2.5
    }
}
