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
// The people of the distance: each part of them (CROWD of pure/figures.mjs) is one mesh that is drawn as often as there are people, so that
// fifty of them take a dozen calls. A part has the color of its person's look by the instance, and is turned as they walk, sit or wave.
// Those who are only told to be there (veiled) are one shape in one tone. They throw no shadow; a soft spot on the ground stands for it.
import {THREE} from "./kit.mjs"
import {geometryOf} from "./material.mjs"
import {CROWD, HATS, JOINTS, cloak, poseOf, putPart} from "./pure/figures.mjs"
import {meshOf} from "./pure/mesh.mjs"
import {BASE_SHADE, COLUMNS, ROLES, SHADES} from "./pure/palette.mjs"

/** At most so many: the nearest 50 are told of, seen in full and veiled each. */
const MOST = 100
/** Whoever is only told to be there: the tone of the haze over a zone that is shut (room-stage.mjs), darker, or they would be lost in it. */
export const VEIL = "#6E8184"
const MIDDLE = [0, 0, 0],
    NECK = 0.95
/** Of whom not even the look is known, as its file did not come. */
const PLAIN = {coat: {paint: ["clothBlue", 0]}, skin: {paint: ["skinMid", 0]}, hair: {paint: ["hairDark", 0]}, body: {hair: "short"}, hat: {id: "none"}, cloak: {id: "none"}} // prettier-ignore

export class Crowd {
    constructor(world) {
        this.world = world
        this.group = new THREE.Group()
        this.white = new THREE.Color(1, 1, 1)
        this.parts = {}
        this.colors = new Map()
        // built with the first of them
        this.isBuilt = false
    }
    build() {
        this.isBuilt = true
        const {material} = this.world,
            add = (name, arrays, each = 1, own = material) => {
                const mesh = new THREE.InstancedMesh(geometryOf(arrays), own, MOST * each)
                // they are all over the place, and those out of sight are left out one by one
                mesh.frustumCulled = false
                mesh.setColorAt(0, this.white)
                mesh.count = 0
                this.parts[name] = mesh
                this.group.add(mesh)
            }
        for (const [name, draw] of Object.entries(CROWD)) add(name, draw(), ["arm", "hand", "leg"].includes(name) ? 2 : 1)
        for (const [name, draw] of Object.entries(HATS)) add("hat-" + name, meshOf(draw))
        add(
            "cloak",
            meshOf(mesh => cloak(mesh, ["paper", 2]))
        )
        this.ground = new THREE.MeshBasicMaterial({color: "#1E2A26", transparent: true, opacity: 0.24, depthWrite: false})
        const spot = new THREE.CircleGeometry(0.36, 10)
        spot.rotateX(-Math.PI / 2)
        const mesh = new THREE.InstancedMesh(spot, this.ground, MOST)
        Object.assign(mesh, {frustumCulled: false, count: 0, renderOrder: 1})
        this.parts.spot = mesh
        this.group.add(mesh)
    }
    /** The color of a role with a shift of its shade, as light. */
    colorOf([role, shift = 0]) {
        const key = role + shift
        if (!this.colors.has(key)) {
            const {data} = this.world.texture.image,
                row = Math.max(0, Math.min(SHADES - 1, Math.round(BASE_SHADE + shift))),
                at = (row * COLUMNS + ROLES.indexOf(role)) * 4
            this.colors.set(key, new THREE.Color().setRGB(data[at] / 255, data[at + 1] / 255, data[at + 2] / 255, THREE.SRGBColorSpace)) // prettier-ignore
        }
        return this.colors.get(key)
    }
    /** Draws those given and nobody else: each {x, z, heading, gait, phase, look, act, since}, or with isVeiled {x, z, heading} alone. */
    show(people) {
        if (!this.isBuilt) {
            if (!people.length) return
            this.build()
        }
        const {parts} = this,
            counts = Object.fromEntries(Object.keys(parts).map(name => [name, 0]))
        const put = (name, who, joint, color, tip, side) => {
            const mesh = parts[name],
                at = counts[name]++
            putPart(mesh.instanceMatrix.array, at * 16, who, joint, tip, side)
            if (color) color.toArray(mesh.instanceColor.array, at * 3)
        }
        for (const one of people.slice(0, MOST)) {
            const {x, z, heading} = one
            put("spot", {x, z, heading, rise: 0.03}, MIDDLE)
            if (one.isVeiled) {
                put("veil", {x, z, heading}, MIDDLE, (this.veil = this.veil || new THREE.Color(VEIL)))
                continue
            }
            const {rise, back, lean, nod, arms, legs} = poseOf(one),
                look = one.look || PLAIN,
                upper = {x, z, heading, rise, back, lean},
                lower = {x, z, heading, rise, back},
                [coat, skin, hair] = ["coat", "skin", "hair"].map(part => this.colorOf(look[part].paint))
            put("body", upper, MIDDLE, coat)
            for (const [at, side] of [1, -1].entries()) {
                const [sx, sy, sz] = JOINTS.shoulder,
                    [hx, hy, hz] = JOINTS.hip,
                    arm = [[side * sx, sy, sz], -arms[at].swing, side * arms[at].out]
                put("arm", upper, arm[0], coat, arm[1], arm[2])
                put("hand", upper, arm[0], skin, arm[1], arm[2])
                put("leg", lower, [side * hx, hy, hz], this.white, -legs[at].swing, side * legs[at].out)
            }
            // the head's own arrays have the ground at 0, and it nods about the neck
            const head = [0, NECK * (1 - Math.cos(nod)), -NECK * Math.sin(nod)]
            put("head", upper, head, skin, nod)
            put(look.body.hair, upper, head, hair, nod)
            if (parts["hat-" + look.hat.id]) put("hat-" + look.hat.id, upper, head, this.white, nod)
            if (look.cloak.paint) put("cloak", upper, MIDDLE, this.colorOf(look.cloak.paint))
        }
        for (const [name, mesh] of Object.entries(parts)) {
            mesh.visible = counts[name] > 0
            mesh.count = counts[name]
            if (!counts[name]) continue
            for (const list of [mesh.instanceMatrix, mesh.instanceColor]) {
                if (!list) continue
                list.clearUpdateRanges()
                list.addUpdateRange(0, counts[name] * list.itemSize)
                list.needsUpdate = true
            }
        }
    }
    dispose() {
        for (const mesh of Object.values(this.parts)) {
            mesh.geometry.dispose()
            mesh.dispose()
        }
        if (this.ground) this.ground.dispose()
    }
}
