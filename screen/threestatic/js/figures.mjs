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
// People as they are drawn: a body of the people kit with its clips, painted and dressed as its look says (pure/figures.mjs), or a plain peg
// figure where the kit is not there. What moves them is walker.mjs and people-stage.mjs; the figure shows a place, a heading and a speed, with
// its feet where the ground is, and what someone does with their hands.
import {THREE, models} from "./kit.mjs"
import {kit} from "./kits.mjs"
import {geometryOf} from "./material.mjs"
import {HATS, cloak, gaitOf, keyOf, lookOf, repainted} from "./pure/figures.mjs"
import {meshOf} from "./pure/mesh.mjs"

const CHOICES = "/threestatic/kits/figures.json"

// what there is to choose, asked for once; a failure is not kept
let choices = null
export function figureChoices() {
    return (
        choices ||
        (choices = fetch(CHOICES, {cache: "no-cache", credentials: "same-origin"})
            .then(answer => {
                if (!answer.ok) throw new Error("HTTP " + answer.status + " for " + CHOICES)
                return answer.json()
            })
            .catch(err => {
                choices = null
                throw err
            }))
    )
}

const peg = () =>
    geometryOf(
        meshOf(mesh => {
            mesh.cylinder(0, 0, 0, 0.24, 1.0, 10, ["clothBlue", 4])
            mesh.cylinder(0, 1.0, 0, 0.3, 0.35, 10, ["clothBlue", 5])
            mesh.cylinder(0, 1.36, 0, 0.17, 0.34, 10, ["skinMid", 4])
        })
    )
let pegGeometry = null

/** What someone does and for how long, in seconds: with a clip of the kit for the right arm, or with the bones as BENDS has it. */
export const DOES = {
    wave: {seconds: 2.4, clip: "wave"},
    nod: {seconds: 1.4},
    shrug: {seconds: 1.5},
    point: {seconds: 4, clip: "point"},
    knock: {seconds: 1.4, clip: "reach"},
    bell: {seconds: 1.4, clip: "reach"}
}
/** Seconds in which a movement of the arm comes and goes. */
const EASE = 0.22
const swell = (since, seconds) => {
    const part = Math.max(0, Math.min(1, Math.min(since, seconds - since) / EASE))
    return part * part * (3 - 2 * part)
}
/** The bones that something without a clip turns, about which of their own axes and how far, for a part of 0 to 1 of the movement. */
const BENDS = {
    __proto__: null, // it is asked for names that a mod gives
    nod: [["head", "x", since => Math.max(0, Math.sin(since * 9)) * 0.32]],
    shrug: [["upperarml", "z", () => 0.42], ["upperarmr", "z", () => -0.42], ["head", "z", () => 0.16]] // prettier-ignore
}
const STANDS = ["idle", "walk", "run", "sit"],
    /** The bones of an arm that does something while the rest walks on or sits. */
    ARM = /^(upperarm|lowerarm|wrist|hand|handslot)\.?r\./

/** A bone's name as the loader may have changed it. */
const plainOf = name => name.replace(/\W/g, "")

export class Figure {
    /** theme: who has what a word looks like that is none of DOES (pure/theme.mjs, slot "emote"). */
    constructor(world, {object = null, clips = [], theme = null} = {}) {
        this.theme = theme
        this.group = new THREE.Group()
        this.phase = 0
        this.idle = 0
        this.doing = ""
        this.since = 0
        this.bent = []
        if (object) {
            this.group.add(object)
            this.mixer = new THREE.AnimationMixer(object)
            const actionOf = clip => {
                const action = this.mixer.clipAction(clip)
                action.play()
                return [clip.name, action]
            }
            this.actions = Object.fromEntries(clips.filter(({name}) => STANDS.includes(name)).map(actionOf))
            this.arms = Object.fromEntries(clips.filter(({name}) => name.startsWith("arm-")).map(actionOf))
            this.bones = Object.create(null)
            this.object = object
            object.traverse(part => {
                if (part.isBone) this.bones[plainOf(part.name)] = part
            })
        } else {
            pegGeometry = pegGeometry || peg()
            const mesh = new THREE.Mesh(pegGeometry, world.material)
            mesh.castShadow = mesh.receiveShadow = true
            this.group.add(mesh)
        }
        // how much there is to draw of them
        this.triangles = 0
        this.group.traverse(({geometry}) => geometry && (this.triangles += geometry.index.count / 3))
        this.show([0, 0], Math.PI, 0, 0)
    }
    /** Nobody sees them again. What the card has of their bones is each figure's own; the geometry is kept for who looks the same. */
    dispose() {
        if (!this.mixer) return
        this.mixer.stopAllAction()
        this.mixer.uncacheRoot(this.object)
        this.object.traverse(part => part.isSkinnedMesh && part.skeleton.dispose())
    }
    /** Begin to do something of DOES, or go on with it when it began so many seconds ago; "" for nothing. */
    does(what, since = 0) {
        const how = this.howOf(what),
            isKnown = !!how && since < how.seconds
        this.doing = isKnown ? what : ""
        this.since = isKnown ? since : 0
    }
    /** What is known of what someone does: {seconds, clip, bends}, or null. */
    howOf(what) {
        const emote = DOES[what] ? null : this.theme?.find("emote", what)
        return emote ? {clip: DOES[emote.like]?.clip, bends: emote.bends || BENDS[emote.like], ...emote} : DOES[what] || null
    }
    /** Stand at a point with a heading, moving at a speed, so many seconds after the last time; standing takes as much of these as it is lively. */
    show([x, z], heading, speed, seconds, lively = 1, isSeated = false) {
        this.group.position.set(x, 0, z)
        this.group.rotation.y = heading
        if (this.doing) {
            this.since += seconds
            if (!(this.since < this.howOf(this.doing)?.seconds)) this.does("")
        }
        if (!this.mixer) return
        const gait = gaitOf(speed),
            sits = isSeated && !speed && !!this.actions.sit
        // the legs begin a walk from the same step each time
        this.phase = speed ? (this.phase + seconds / gait.seconds) % 1 : 0
        this.idle += seconds * lively
        for (const [name, action] of Object.entries(this.actions)) {
            const {duration} = action.getClip()
            action.setEffectiveWeight(sits ? Number(name === "sit") : gait[name] || 0)
            action.time = name === "idle" || name === "sit" ? this.idle % duration : this.phase * duration
        }
        const {doing, since} = this,
            {clip, seconds: whole = 0, bends = BENDS[doing]} = this.howOf(doing) || {},
            part = doing ? swell(since, whole) : 0
        for (const [name, action] of Object.entries(this.arms)) {
            // beside the weight of 1 that all of the rest has: this much more of the arm is the movement's
            const isIts = name === "arm-" + clip
            action.setEffectiveWeight(isIts ? Math.min(40, part / Math.max(0.025, 1 - part)) : 0)
            action.time = isIts ? since % action.getClip().duration : 0
        }
        // the mixer writes a bone only when its clips say another place than before, so what was bent goes back first
        for (const [bone, was] of this.bent) bone.quaternion.copy(was)
        this.bent = []
        this.mixer.update(0)
        for (const [name, axis, far] of bends || []) {
            const bone = this.bones[name]
            if (!bone) continue
            this.bent.push([bone, bone.quaternion.clone()])
            bone.rotation[axis] += far(since) * part
        }
    }
}

// ---- the bodies as they are painted and dressed ----

/** An attribute as plain numbers, however the kit's file packs it. */
const plainly = attribute =>
    Float32Array.from({length: attribute.count * attribute.itemSize}, (_, at) =>
        attribute.getComponent(Math.floor(at / attribute.itemSize), at % attribute.itemSize)
    )

/** A body with its colors, its hat and its cloak as one geometry on the kit's skeleton. */
function dressed(body, skeleton, look, theme = null) {
    const lists = Object.fromEntries(["position", "normal", "uv", "skinIndex", "skinWeight"].map(name => [name, [plainly(body.getAttribute(name))]])), // prettier-ignore
        indices = [...body.index.array]
    lists.uv = [repainted(lists.uv[0], look)]
    let first = body.getAttribute("position").count
    const wear = (draw, name) => {
        const {positions, normals, uvs, indices: own} = meshOf(draw),
            bone = skeleton.bones.findIndex(one => plainOf(one.name) === name),
            count = positions.length / 3,
            // all of it goes with one bone
            all = value => Float32Array.from({length: count * 4}, (_, at) => (at % 4 ? 0 : value))
        for (const [list, part] of [["position", positions], ["normal", normals], ["uv", uvs], ["skinIndex", all(bone)], ["skinWeight", all(1)]]) lists[list].push(part) // prettier-ignore
        for (const index of own) indices.push(first + index)
        first += count
    }
    // a pack may have another body or another hat for the same id: whoever wears it is told of the id alone
    const own = theme?.find("body", look.body.id)?.bones
    if (own) {
        for (const list of Object.values(lists)) list.length = 0
        indices.length = first = 0
        for (const [bone, draw] of Object.entries(own)) {
            if (!skeleton.bones.some(one => plainOf(one.name) === bone)) throw new Error(`the skeleton has no bone ${bone}`)
            wear(draw, bone)
        }
        lists.uv = lists.uv.map(uvs => repainted(uvs, look))
    }
    const hat = theme?.find("hat", look.hat.id) || HATS[look.hat.id]
    if (hat) wear(mesh => hat(mesh, false), "head")
    if (look.cloak.paint) wear(mesh => cloak(mesh, look.cloak.paint), "chest")
    const geometry = new THREE.BufferGeometry()
    for (const [name, parts] of Object.entries(lists)) {
        const List = name === "skinIndex" ? Uint8Array : Float32Array,
            whole = new List(parts.reduce((sum, {length}) => sum + length, 0))
        parts.reduce((at, part) => (whole.set(part, at), at + part.length), 0)
        geometry.setAttribute(name, new THREE.BufferAttribute(whole, whole.length / first))
    }
    geometry.setIndex(indices)
    return geometry
}

/** So many looks are kept as they were made, for whoever comes near again. */
const KEPT = 24

/** Makes figures of a look (lookOf), in full or as they are drawn a few metres off; says once why when it can only make pegs. What it answers
 *  theme: whose hats and bodies they have, by the ids of a look (pure/theme.mjs), or none. What it answers
 *  has lookOf(figure, visit), which is null where not even the choices are there, and dispose(). */
export async function figureMaker(world, theme = null) {
    const made = new Map()
    let make = () => new Figure(world, {theme}),
        all = null
    try {
        all = await figureChoices()
        const [people, {cloneSkinned}] = await Promise.all([kit("people"), models()]),
            clips = people.animations.flatMap(clip => {
                if (STANDS.includes(clip.name)) return [clip]
                const arm = clip.clone()
                arm.name = "arm-" + clip.name
                arm.tracks = arm.tracks.filter(({name}) => ARM.test(name))
                return [arm]
            })
        const bodyOf = (look, isFar) => people.scene.getObjectByName(look.body.figure + (isFar ? "-far" : ""))
        if (all.body.some(body => !bodyOf({body}))) throw new Error("The people kit has not every body")
        const clothed = ({geometry, skeleton}, look) => {
            try {
                return dressed(geometry, skeleton, look, theme)
            } catch (err) {
                if (!theme) throw err
                theme.report(`the figure ${keyOf(look)}`, err)
                return dressed(geometry, skeleton, look)
            }
        }
        make = (look, isFar = false) => {
            // the bodies stand beside the one skeleton they share: a figure is a copy of the skeleton and of one body
            const object = cloneSkinned(people.scene),
                source = bodyOf(look, isFar) || bodyOf(look),
                key = keyOf(look) + (isFar ? " far" : "")
            object.children
                .filter(child => child.isSkinnedMesh && child.name !== source.name)
                .forEach(child => object.remove(child))
            const mesh = object.children.find(child => child.isSkinnedMesh)
            const geometry = made.get(key) || clothed(source, look)
            made.delete(key)
            made.set(key, geometry)
            for (const [old, one] of made) {
                if (made.size <= KEPT) break
                made.delete(old)
                // one that is still worn goes to the card again with the next picture
                one.dispose()
            }
            Object.assign(mesh, {geometry, material: world.material, frustumCulled: false, castShadow: true, receiveShadow: true})
            return new Figure(world, {object, clips, theme})
        }
    } catch (err) {
        console.warn("The village's people are pegs: " + ((err && err.message) || err))
    }
    return Object.assign((look, isFar) => make(look, isFar), {
        lookOf: (figure, visit) => all && lookOf(all, figure, visit),
        dispose: () => made.forEach(geometry => geometry.dispose())
    })
}
