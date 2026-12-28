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
// People: several bodies on one skeleton with one set of clips, each body one skinned mesh. A body's parts are joined,
// its weapons left out, and the skeleton keeps only the joints that move something, or that hold something in a hand.

import {MeshoptSimplifier} from "meshoptimizer"
import {boundsOf, join, partsOf, pick, transform, placing, weld} from "./geometry.mjs"
import {paint} from "./roles.mjs"

const round = value => Math.round(value * 1000) / 1000

/**
 * Fewer triangles for a figure seen from afar, with the same skin. A line between two colors is a seam and stays one.
 */
async function simplified(part, triangles) {
    await MeshoptSimplifier.ready
    const plain = weld(part)
    const [index] = MeshoptSimplifier.simplify(plain.index, plain.position, 3, triangles * 3, 0.2, ["Prune"])
    const used = [...new Set(index)]
    const at = new Map(used.map((vertex, n) => [vertex, n]))
    return weld(
        pick(
            plain,
            used,
            index.map(vertex => at.get(vertex))
        )
    )
}

/** Presses the hair down to a height, in metres, and a little in, so that a hat fits over it: what is above the forehead. */
function pressed({position}, top) {
    const highest = position.reduce((most, value, at) => (at % 3 === 1 ? Math.max(most, value) : most), 0)
    for (let at = 0; at < position.length; at += 3) {
        const above = (position[at + 1] - FOREHEAD) / (highest - FOREHEAD)
        if (above <= 0) continue
        const inward = 1 - 0.07 * Math.min(1, above * 2)
        position[at] *= inward
        position[at + 1] = FOREHEAD + above * (top - FOREHEAD)
        position[at + 2] *= inward
    }
}
const FOREHEAD = 1.4

/**
 * The joints a set of colored bodies needs, by name: each with weight on it, those to keep, and every joint above one.
 */
function neededJoints(rig, bodies, keep) {
    const needed = new Set(keep)
    for (const {part, names} of bodies) {
        part.weights.forEach((weight, at) => {
            if (weight > 0) needed.add(names[part.joints[at]])
        })
    }
    for (const name of [...needed]) {
        const joint = rig.listJoints().find(node => node.getName() === name)
        if (!joint) throw new Error(`the skeleton has no joint ${name}`)
        for (let up = joint.getParentNode(); up && rig.listJoints().includes(up); up = up.getParentNode())
            needed.add(up.getName())
    }
    return needed
}

/** Copies the needed joints into the kit, scaled: their places move, their turns and sizes stay. */
function copySkeleton(rig, needed, scale, writer) {
    const {document} = writer
    const joints = rig.listJoints().filter(node => needed.has(node.getName()))
    const nodes = new Map(
        joints.map(joint => [
            joint.getName(),
            document
                .createNode(joint.getName())
                .setTranslation(joint.getTranslation().map(value => value * scale))
                .setRotation(joint.getRotation())
                .setScale(joint.getScale())
        ])
    )
    const inverse = new Float32Array(joints.length * 16)
    const all = rig.listJoints()
    joints.forEach((joint, at) => {
        const above = nodes.get(joint.getParentNode()?.getName())
        if (above) above.addChild(nodes.get(joint.getName()))
        const matrix = rig.getInverseBindMatrices().getElement(all.indexOf(joint), [])
        inverse.set(
            matrix.map((value, n) => (n >= 12 && n < 15 ? value * scale : value)),
            at * 16
        )
    })
    const roots = joints.filter(joint => !needed.has(joint.getParentNode()?.getName()))
    if (roots.length !== 1) throw new Error("the skeleton has more than one root")
    const skin = document
        .createSkin("rig")
        .setInverseBindMatrices(writer.accessor("MAT4", inverse))
        .setSkeleton(nodes.get(roots[0].getName()))
    for (const node of nodes.values()) skin.addJoint(node)
    writer.scene.addChild(document.createNode("rig").addChild(nodes.get(roots[0].getName())))
    return {skin, nodes, order: new Map(joints.map((joint, at) => [joint.getName(), at]))}
}

/** Copies one clip. A joint that never leaves its rest pose gets no channel, and one that holds a pose a single key. */
function copyClip(clip, name, nodes, scale, writer) {
    const {document} = writer
    const out = document.createAnimation(name)
    const times = new Map()
    let end = 0
    for (const channel of clip.listChannels()) {
        const [node, target, sampler] = [
            nodes.get(channel.getTargetNode()?.getName()),
            channel.getTargetPath(),
            channel.getSampler()
        ]
        if (!node) continue
        if (sampler.getInterpolation() === "CUBICSPLINE") throw new Error(`${name}: cubic keys are not read here`)
        const [input, output] = [Array.from(sampler.getInput().getArray()), sampler.getOutput()]
        end = Math.max(end, input.at(-1))
        const width = output.getElementSize()
        const keys = input.map((_, at) =>
            output.getElement(at, []).map(value => (target === "translation" ? value * scale : value))
        )
        const same = (a, b) =>
            a.every((value, n) => Math.abs(value - b[n]) < 1e-4) ||
            (target === "rotation" && a.every((value, n) => Math.abs(value + b[n]) < 1e-4))
        const rest = {translation: node.getTranslation(), rotation: node.getRotation(), scale: node.getScale()}[target]
        const still = keys.every(key => same(key, keys[0]))
        if (still && same(keys[0], rest)) continue
        const [when, what] = still ? [[0], [keys[0]]] : [input, keys]
        const timesKey = when.join()
        if (!times.has(timesKey)) times.set(timesKey, writer.accessor("SCALAR", Float32Array.from(when)))
        const values = new Float32Array(what.length * width)
        what.forEach((key, at) => values.set(key, at * width))
        const copied = document
            .createAnimationSampler()
            .setInterpolation(sampler.getInterpolation())
            .setInput(times.get(timesKey))
            .setOutput(writer.accessor(width === 4 ? "VEC4" : "VEC3", values))
        out.addSampler(copied).addChannel(
            document.createAnimationChannel().setTargetNode(node).setTargetPath(target).setSampler(copied)
        )
    }
    return {name, seconds: round(end)}
}

/**
 * How fast a clip's figure goes, in metres a second, or 0 when it stays in place: the speed of a foot backward while it
 * is on the ground. The engine moves the figure so fast that its feet do not slide.
 */
function groundSpeed(clip, scale) {
    const joints = [...new Set(clip.listChannels().map(channel => channel.getTargetNode()))]
    const rest = joints.map(node => [node.getTranslation(), node.getRotation(), node.getScale()])
    const foot = joints.find(node => node.getName() === "toes.l")
    const end = Math.max(...clip.listSamplers().map(sampler => sampler.getInput().getMax([])[0]))
    const places = []
    for (let at = 0; at <= 60; at++) {
        pose(clip, (end * at) / 60)
        places.push(foot.getWorldTranslation())
    }
    // The document is shared: the next kit copies its skeleton from it, at rest.
    joints.forEach((node, at) => node.setTranslation(rest[at][0]).setRotation(rest[at][1]).setScale(rest[at][2]))
    const low = Math.min(...places.map(([, y]) => y))
    const steps = places
        .slice(1)
        .map(([, y, z], at) => ({y: Math.max(y, places[at][1]), speed: (((places[at][2] - z) * 60) / end) * scale}))
        .filter(({y, speed}) => y < low + 0.03 && speed > 0)
        .map(({speed}) => speed)
        .sort((a, b) => a - b)
    const median = steps[Math.floor(steps.length / 2)] ?? 0
    return median < 0.2 ? 0 : Math.round(median * 100) / 100
}

/**
 * Builds a kit of people from { source, rig: { file, keep }, clips: { name: clip }, figures: [...] }. A clip is the
 * name of one in the rig's file, or { source, file, clip } for a pack of animations on the same joints. A figure is {
 * name, class, file, nodes, roles, recolor, top }, or { of, to } for another figure with at most `to` triangles.
 */
export async function buildFigures(shop, kit, writer) {
    const {scale} = shop.source(kit.source).entry
    const rig = (await shop.document(kit.source, kit.rig.file)).getRoot().listSkins()[0]
    const bodies = new Map()
    for (const figure of kit.figures.filter(entry => entry.file)) {
        const id = figure.source ?? kit.source
        const parts = partsOf(await shop.document(id, figure.file), figure)
        const names = parts[0].skin.listJoints().map(joint => joint.getName())
        const part = join(
            parts.map(from => {
                if (!from.skin) throw new Error(`${figure.name}: ${from.name} has no skin`)
                return paint(from, shop.table(figure.roles ?? shop.source(id).entry.roles), figure)
            })
        )
        bodies.set(figure.name, {part, names})
    }
    const needed = neededJoints(rig, [...bodies.values()], kit.rig.keep ?? [])
    const {skin, nodes, order} = copySkeleton(rig, needed, scale, writer)
    for (const [name, {part, names}] of bodies) {
        // An unused corner of a skin points at joint 0, which is always kept: it is the root.
        part.joints = part.joints.map((joint, at) => (part.weights[at] > 0 ? order.get(names[joint]) : 0))
        transform(part, placing({scale}))
        const {top} = kit.figures.find(figure => figure.name === name)
        if (top) pressed(part, top)
    }
    const pieces = []
    for (const figure of kit.figures) {
        const part = figure.of ? await simplified(bodies.get(figure.of).part, figure.to) : weld(bodies.get(figure.name).part)
        const {min, max} = boundsOf([part])
        writer.scene.addChild(writer.document.createNode(figure.name).setMesh(writer.mesh(figure.name, part)).setSkin(skin))
        pieces.push({
            name: figure.name,
            class: figure.class,
            triangles: part.index.length / 3,
            size: max.map((value, axis) => round(value - min[axis])),
            source: figure.source ?? kit.source
        })
    }
    const clips = []
    for (const [name, from] of Object.entries(kit.clips)) {
        const wanted = from.clip ?? from
        const document = await shop.document(from.source ?? kit.source, from.file ?? kit.rig.file)
        const clip = document
            .getRoot()
            .listAnimations()
            .find(animation => animation.getName() === wanted)
        if (!clip) throw new Error(`no clip ${wanted} for ${name}`)
        const speed = groundSpeed(clip, scale)
        clips.push({...copyClip(clip, name, nodes, scale, writer), from: wanted, ...(speed && {speed})})
    }
    return {pieces, clips}
}

/** Puts a clip's joints where they are at a time. */
function pose(clip, seconds) {
    for (const channel of clip.listChannels()) {
        const [node, target, sampler] = [channel.getTargetNode(), channel.getTargetPath(), channel.getSampler()]
        const times = Array.from(sampler.getInput().getArray())
        const next = times.findIndex(time => time >= seconds)
        const [a, b] = next < 0 ? [times.length - 1, times.length - 1] : [Math.max(0, next - 1), next]
        const share = a === b ? 0 : (seconds - times[a]) / (times[b] - times[a])
        const [from, to] = [a, b].map(at => sampler.getOutput().getElement(at, []))
        const sign = target === "rotation" && from.reduce((sum, value, n) => sum + value * to[n], 0) < 0 ? -1 : 1
        let value = from.map((start, n) => start * (1 - share) + sign * to[n] * share)
        if (target === "rotation") value = value.map(part => part / Math.hypot(...value))
        ;({
            translation: () => node.setTranslation(value),
            rotation: () => node.setRotation(value),
            scale: () => node.setScale(value)
        })[target]()
    }
}

/** The parts of skinned meshes as a clip has them at a time, for a contact sheet. */
export function posed(clip, seconds, parts) {
    pose(clip, seconds)
    return parts.map(part => {
        const inverse = part.skin.getInverseBindMatrices()
        const matrices = part.skin.listJoints().map((joint, at) => multiply(joint.getWorldMatrix(), inverse.getElement(at, [])))
        const out = {...part, position: part.position.slice(), normal: part.normal.slice()}
        for (let vertex = 0; vertex < part.position.length / 3; vertex++) {
            const m = new Array(16).fill(0)
            for (let n = 0; n < 4; n++) {
                const weight = part.weights[vertex * 4 + n]
                if (weight)
                    matrices[part.joints[vertex * 4 + n]].forEach((value, i) => {
                        m[i] += value * weight
                    })
            }
            const moved = transform(
                {
                    position: part.position.slice(vertex * 3, vertex * 3 + 3),
                    normal: part.normal.slice(vertex * 3, vertex * 3 + 3),
                    index: []
                },
                m
            )
            out.position.set(moved.position, vertex * 3)
            out.normal.set(moved.normal, vertex * 3)
        }
        return out
    })
}

function multiply(a, b) {
    const out = new Array(16).fill(0)
    for (let column = 0; column < 4; column++) {
        for (let row = 0; row < 4; row++) {
            for (let n = 0; n < 4; n++) out[column * 4 + row] += a[n * 4 + row] * b[column * 4 + n]
        }
    }
    return out
}
