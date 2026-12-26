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
// The page the art is chosen from (plan/impl-initial.md P0b): the same house built in code, from KayKit's Medieval Hexagon and
// from Kenney's Fantasy Town, the receiving barn with its hoist, trees of each, one furnished station and the figures' clips.
import {THREE, piece} from "../kits.mjs"
import {geometryOf} from "../world.mjs"
import {figureMaker} from "../figures.mjs"
import {buildHouse} from "../pure/house.mjs"
import {meshOf, randomOf} from "../pure/mesh.mjs"
import * as landmarks from "../pure/landmarks.mjs"
import {movingParts} from "../pure/scenery.mjs"
import * as nature from "../pure/nature.mjs"

// where the camera goes: what is looked at, from how far, at which pitch
export const VIEWS = {
    houses: {title: "Three houses", target: [0, 2, 0], distance: 25},
    code: {title: "Built in code", target: [-13, 2, 0], distance: 14},
    hexagon: {title: "KayKit", target: [0, 2, 0], distance: 14},
    kenney: {title: "Kenney", target: [13, 2, 0], distance: 14},
    barn: {title: "Barn", target: [-13, 2, -17], distance: 22},
    trees: {title: "Trees", target: [13, 0, -21], distance: 20},
    station: {title: "Station", target: [30.6, 0, 0.5], distance: 9},
    people: {title: "People", target: [31.4, 0, 9.5], distance: 11}
}

export class ArtStage {
    static async make(world) {
        const stage = new ArtStage(world)
        await stage.fill()
        return stage
    }
    constructor(world) {
        this.world = world
        this.group = new THREE.Group()
        this.targets = []
        this.owned = []
        this.figures = []
        this.names = []
    }
    add(arrays, [x, y, z] = [0, 0, 0], turn = 0) {
        const geometry = geometryOf(arrays),
            mesh = new THREE.Mesh(geometry, this.world.material)
        mesh.castShadow = mesh.receiveShadow = true
        mesh.position.set(x, y, z)
        mesh.rotation.y = turn
        this.owned.push(geometry)
        this.group.add(mesh)
        return mesh
    }
    /** A kit's piece at a place; one that is missing is said by name and the rest stand. */
    async put(kit, name, [x, y, z], turn = 0, size = 1) {
        try {
            const object = await piece(kit, name, this.world.material)
            object.position.set(x, y, z)
            object.rotation.y += turn
            object.scale.multiplyScalar(size)
            this.group.add(object)
        } catch (err) {
            console.error("Art page: " + kit + "/" + name, err)
        }
    }
    name(title, at) {
        this.names.push({id: title, number: this.names.length + 1, title, at})
    }

    async fill() {
        const random = randomOf(5)
        const ground = this.add(
            meshOf(mesh => {
                for (let x = -60; x < 70; x += 13)
                    for (let z = -52; z < 40; z += 13)
                        mesh.face(
                            [
                                [x, 0, z],
                                [x, 0, z + 13],
                                [x + 13, 0, z + 13],
                                [x + 13, 0, z]
                            ],
                            ["grass", 4 + Math.round(random.around(0, 0.9))]
                        )
                mesh.face(
                    [
                        [-60, 0.03, 4.4],
                        [-60, 0.03, 8.6],
                        [24, 0.03, 8.6],
                        [24, 0.03, 4.4]
                    ],
                    ["road", 4]
                )
                mesh.face(
                    [
                        [-60, 0.03, -12],
                        [-60, 0.03, -8],
                        [24, 0.03, -8],
                        [24, 0.03, -12]
                    ],
                    ["road", 4]
                )
                // the station's floor of boards, its low back walls, and the ground the people stand on
                for (let at = 0; at < 12; at++)
                    mesh.box(27.25 + at * 0.6, 0, 0, 0.57, 0.08, 5.6, [at % 3 ? "oak" : "oakDark", 4 + (at % 2)])
                mesh.box(30.6, 0, -2.9, 7.4, 1.5, 0.2, ["limewash", 4], {faces: {top: ["oakDark", 4]}})
                mesh.box(26.9, 0, 0, 0.2, 1.5, 5.8, ["limewash", 3], {faces: {top: ["oakDark", 4]}})
                mesh.face(
                    [
                        [24, 0.03, 7],
                        [24, 0.03, 13],
                        [39, 0.03, 13],
                        [39, 0.03, 7]
                    ],
                    ["road", 5]
                )
            })
        )
        ground.castShadow = false

        this.add(buildHouse({seed: 3, walls: "limewash", roof: "gable", shutters: true}), [-13, 0, 0])
        this.name("A · Built in code", [-13, 7.6, 0])
        await this.put("exterior-hex", "home-a", [0, 0, 0])
        this.name("B · KayKit hexagon", [0, 7.6, 0])
        await this.put("exterior-kenney", "house-kenney", [13, 0, 0])
        this.name("C · Kenney", [13, 7.6, 0])

        const barn = landmarks.buildBarn({seed: 12})
        this.add(barn, [-13, 0, -19], Math.PI * 0.08)
        const sin = Math.sin(Math.PI * 0.08),
            cos = Math.cos(Math.PI * 0.08)
        for (const {mesh, at, stretch} of movingParts(barn)) {
            const part = this.add(mesh, [-13 + at[0] * cos + at[2] * sin, at[1], -19 - at[0] * sin + at[2] * cos], Math.PI * 0.08)
            if (stretch) part.scale.y = stretch
        }
        this.name("Receiving barn, in code", [-13, 10.4, -19])
        await this.put("exterior-hex", "watermill", [2.5, 0, -19])
        this.name("KayKit watermill", [2.5, 9, -19])

        this.add(nature.buildTree({seed: 1}), [9, 0, -19])
        this.add(nature.buildTree({seed: 2}), [13.5, 0, -22])
        this.name("Trees in code", [11, 7, -20])
        await this.put("exterior-hex", "tree-spruce", [18, 0, -19])
        await this.put("exterior-hex", "tree-fir", [21, 0, -21])
        this.name("KayKit trees", [19.5, 7, -20])

        // a counting house's desk: books behind, a lantern, a chest and goods to count
        const F = "furniture"
        await Promise.all([
            this.put(F, "rug-oval", [30.8, 0.085, 0.6]),
            this.put(F, "desk", [30.8, 0.08, -0.4]),
            this.put(F, "chair", [30.8, 0.08, -1.45]),
            this.put(F, "cabinet", [28.1, 0.08, -2.35]),
            this.put(F, "wall-shelf-books", [30.8, 1.15, -2.75]),
            this.put(F, "stool", [32.4, 0.08, 1.1], -0.5),
            this.put(F, "trunk", [27.6, 0.08, -0.6], Math.PI / 2),
            this.put(F, "crate-stack", [33.4, 0.08, -2.1]),
            this.put(F, "barrel", [33.5, 0.08, -0.7]),
            this.put(F, "sack-stack", [33.3, 0.08, 0.5], -Math.PI / 2),
            this.put(F, "plant-pot", [27.6, 0.08, 1.9]),
            this.put(F, "lantern", [31.5, 0.9, -0.4]),
            this.put(F, "book", [30.4, 0.9, -0.35], 0.3)
        ])
        this.name("A furnished station", [30.8, 2.6, -1])

        const make = await figureMaker(this.world)
        const clips = [
            ["idle", 0],
            ["walk", 1],
            ["run", 0],
            ["sit", 1],
            ["wave", 0],
            ["carry", 1]
        ]
        clips.forEach(([clip, body], at) => {
            const figure = make(body),
                x = 25.6 + at * 2.3
            figure.stand([x, 10], 0)
            if (figure.actions && !figure.actions.has(clip === "carry" ? "hold" : clip)) {
                this.name(clip + ": no clip yet", [x, 2.3, 10])
                return
            }
            if (clip === "carry") {
                figure.play("walk")
                piece(F, "crate", this.world.material).then(
                    crate => {
                        crate.scale.multiplyScalar(0.55)
                        crate.position.set(0, 0.62, 0.42)
                        figure.carry(crate)
                    },
                    err => console.error("Art page: the crate", err)
                )
            } else figure.play(clip)
            figure.lively = true
            this.figures.push(figure)
            this.group.add(figure.group)
            if (clip === "sit") this.put(F, "chair", [x, 0.03, 9.6])
            this.name(clip, [x, 2.3, 10])
        })
        const clerk = make(1)
        clerk.stand([30.8, 1.5], Math.PI)
        this.group.add(clerk.group)
    }
    look(view, pitch, far = 1) {
        const {target, distance} = VIEWS[view]
        this.world.look({target, distance: distance * far, yaw: 0, pitch}, true)
    }
    update(seconds) {
        let moving = false
        for (const figure of this.figures) moving = figure.update(seconds) || moving
        return moving
    }
    dispose() {
        this.owned.forEach(one => one.dispose())
    }
}
