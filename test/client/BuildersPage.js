// What VillageBuilders.spec and acceptance/client/TownBuilt.spec have in their page: the builders of the scenery (screen/threestatic/js/pure) and the
// checks of what they build, as `village`, whose `faults` name what breaks a rule.
window.openVillage = async () => {
    const at = "/files/component/mr-three/"

    const names = [
        "palette",
        "layout",
        "mesh",
        "house",
        "landmarks",
        "nature",
        "street",
        "scenery",
        "planting",
        "paths",
        "ribbon"
    ]
    const modules = names.map(name => import(`${at}screen/threestatic/js/pure/${name}.mjs`))
    const [palette, layout, ...builders] = await Promise.all(modules)
    const town = layout.readLayout(await (await fetch(at + "mod/millrace/world/exterior.json")).json())
    const {COLUMNS, ROLES, SHADES} = palette
    const faults = []
    const check = (ok, fault) => ok || faults.push(fault)
    /** Runs a check for each [name, value]. One that cannot be built is a fault of its own, and the rest go on. */
    const each = (entries, run) => {
        for (const [name, value] of entries) {
            try {
                run(name, value)
            } catch (err) {
                faults.push(`${name}: ${err.stack.split("\n").slice(0, 3).join("\n")}`)
            }
        }
    }
    const near = (value, wanted, within, what) => check(Math.abs(value - wanted) <= within, `${what}: ${value}, not ${wanted}`)
    const pointAt = (list, at) => [list[at * 3], list[at * 3 + 1], list[at * 3 + 2]]
    const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const roleOf = (mesh, vertex) => ROLES[Math.floor(mesh.uvs[vertex * 2] * COLUMNS)]
    /** Equal all the way down: what a builder returns is numbers, texts, arrays and plain objects. */
    const same = (a, b) => {
        if (Object.is(a, b)) return true
        if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
        const keys = Object.keys(a)
        return keys.length === Object.keys(b).length && keys.every(key => same(a[key], b[key]))
    }
    const refuses = (run, pattern, what) => {
        try {
            run()
        } catch (err) {
            return check(pattern.test(err.message), `${what} is refused with "${err.message}", not ${pattern}`)
        }
        check(false, `${what} is not refused`)
    }

    /** The first rule broken of those that hold for any arrays a builder returns, or "". */
    function unsound({positions, normals, uvs, indices, triangles, bounds}, limit) {
        const lists = [positions, normals, uvs]
        if (!lists.every(list => list instanceof Float32Array) || !(indices instanceof Uint32Array)) return "array types"
        const count = positions.length / 3
        if (!(triangles > 0) || indices.length !== triangles * 3) return `${triangles} triangles of ${indices.length} corners`
        if (normals.length !== positions.length || uvs.length !== count * 2) return "not as many normals and uvs as points"
        if (triangles > limit) return `${triangles} triangles of ${limit}`
        if (!lists.every(list => list.every(Number.isFinite))) return "a number is not finite"
        for (let at = 0; at < count; at++) {
            const long = Math.hypot(...pointAt(normals, at))
            if (Math.abs(long - 1) > 1e-5) return `normal ${at} is ${long} long`
            const [column, row] = [uvs[at * 2] * COLUMNS - 0.5, uvs[at * 2 + 1] * SHADES - 0.5]
            // a shade may lie between two rows, a role never between two columns
            if (Math.abs(column - Math.round(column)) > 1e-5) return `uv ${at} is between two roles`
            if (column >= ROLES.length || row < -1e-5 || row > SHADES - 1 + 1e-5) return `uv ${at} is outside the palette`
        }
        for (let at = 0; at < indices.length; at += 3) {
            const corners = indices.subarray(at, at + 3)
            if (corners.some(corner => corner >= count)) return `triangle ${at / 3} names a point that is not there`
            const [a, b, c] = [...corners].map(corner => pointAt(positions, corner))
            const across = cross(less(b, a), less(c, a))
            const area = Math.hypot(...across) / 2
            if (!(area > 1e-7)) return `triangle ${at / 3} has an area of ${area}`
            if (!(dot(across, pointAt(normals, corners[0])) / area / 2 > 0.9)) return `triangle ${at / 3} turns from its normal`
        }
        for (const axis of [0, 1, 2]) {
            let [low, high] = [Infinity, -Infinity]
            for (let at = axis; at < positions.length; at += 3)
                [low, high] = [Math.min(low, positions[at]), Math.max(high, positions[at])]
            if (Math.abs(bounds.min[axis] - low) > 1e-5 || Math.abs(bounds.max[axis] - high) > 1e-5)
                return `bounds of ${bounds.min[axis]} to ${bounds.max[axis]}, not ${low} to ${high}`
        }
        return ""
    }
    const sound = (mesh, name, limit) => {
        const fault = unsound(mesh, limit)
        check(!fault, `${name}: ${fault}`)
    }

    /**
     * Looks at a mesh from several sides above the ground, as three.js draws it, and measures what must not be seen, in
     * pixels of one view: `back`, the most of one face's backside, which is a hole or a face the wrong way round, and
     * `flicker`, where two faces of different paint lie within 2 mm, which a depth buffer cannot tell apart from afar.
     */
    function look({positions, normals, uvs, indices, bounds: {min, max}}, headings, heights, size = 96) {
        const middle = min.map((value, axis) => (value + max[axis]) / 2)
        const reach = Math.hypot(...less(max, min)) / 2
        const worst = {back: 0, flicker: 0}
        for (const [pitch, heading] of heights.flatMap(up => headings.map(turn => [up, turn]))) {
            const [a, b] = [(pitch * Math.PI) / 180, (heading * Math.PI) / 180]
            const toward = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]
            const right = [Math.cos(b), 0, -Math.sin(b)]
            const up = cross(toward, right)
            const flat = []
            for (let at = 0; at < positions.length; at += 3) {
                const from = [positions[at] - middle[0], positions[at + 1] - middle[1], positions[at + 2] - middle[2]]
                flat.push([
                    ((dot(from, right) / reach + 1) * size) / 2,
                    ((dot(from, up) / reach + 1) * size) / 2,
                    dot(from, toward)
                ])
            }
            // Of every pixel: the nearest front, the next front behind it and the nearest back, each with its triangle.
            const [first, second, behind] = [0, 1, 2].map(() => ({
                depth: new Float64Array(size * size).fill(-Infinity),
                face: new Int32Array(size * size)
            }))
            const keep = (layer, pixel, depth, face) => {
                layer.depth[pixel] = depth
                layer.face[pixel] = face
            }
            for (let at = 0; at < indices.length; at += 3) {
                const [p, q, r] = [flat[indices[at]], flat[indices[at + 1]], flat[indices[at + 2]]]
                const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])
                if (Math.abs(area) < 1e-9) continue
                const [top, end] = [Math.min(size, Math.max(p[1], q[1], r[1])), Math.min(size, Math.max(p[0], q[0], r[0]))]
                for (let y = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]) - 0.5)); y + 0.5 <= top; y++) {
                    for (let x = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]) - 0.5)); x + 0.5 <= end; x++) {
                        const one = ((q[0] - x - 0.5) * (r[1] - y - 0.5) - (r[0] - x - 0.5) * (q[1] - y - 0.5)) / area
                        const two = ((r[0] - x - 0.5) * (p[1] - y - 0.5) - (p[0] - x - 0.5) * (r[1] - y - 0.5)) / area
                        if (one < 0 || two < 0 || one + two > 1) continue
                        const depth = one * p[2] + two * q[2] + (1 - one - two) * r[2]
                        const pixel = y * size + x
                        if (area < 0) {
                            if (depth > behind.depth[pixel]) keep(behind, pixel, depth, at)
                        } else if (depth > first.depth[pixel]) {
                            keep(second, pixel, first.depth[pixel], first.face[pixel])
                            keep(first, pixel, depth, at)
                        } else if (depth > second.depth[pixel]) keep(second, pixel, depth, at)
                    }
                }
            }
            const [backs, pairs] = [new Map(), new Map()]
            const count = (map, key) => map.set(key, (map.get(key) || 0) + 1)
            for (let pixel = 0; pixel < size * size; pixel++) {
                const front = first.depth[pixel]
                if (behind.depth[pixel] > front + 0.002) count(backs, behind.face[pixel])
                // most points have nothing close behind them
                if (!(front - second.depth[pixel] < 0.05)) continue
                const [one, two] = [indices[first.face[pixel]], indices[second.face[pixel]]]
                const apart = (front - second.depth[pixel]) * dot(pointAt(normals, one), toward)
                const level = dot(pointAt(normals, one), pointAt(normals, two)) > 0.999
                const samePaint = uvs[one * 2] === uvs[two * 2] && uvs[one * 2 + 1] === uvs[two * 2 + 1]
                if (apart < 0.002 && level && !samePaint) count(pairs, `${one} ${two}`)
            }
            worst.back = Math.max(worst.back, ...backs.values())
            worst.flicker = Math.max(worst.flicker, ...pairs.values())
        }
        return worst
    }
    /** Sound, and right to look at. A few points on the very edge of a face may go either way. */
    const looksRight = (mesh, name, headings = [20, 200], heights = [10, 50]) => {
        const {back, flicker} = look(mesh, headings, heights)
        check(back <= 4, `${name}: the back of one face covers ${back} pixels`)
        check(flicker <= 4, `${name}: two faces of different paint share ${flicker} pixels`)
    }

    const houses = {
        ordinary: {},
        hip: {roof: "hip", walls: "stone", width: 8, depth: 6},
        halfHip: {roof: "halfHip", porch: true, chimneys: 2, width: 8, depth: 6},
        double: {roof: "double", door: "double", width: 10, depth: 7},
        sawtooth: {roof: "sawtooth", walls: "plank", chimneys: 0, width: 8, depth: 7},
        timber: {walls: "timber", storeys: 2, ridge: "across", width: 8, depth: 6},
        counter: {door: "counter", walls: "timber"},
        shut: {door: "counter", doorState: "shuttered"},
        arched: {door: "arched", doorState: "shuttered", storeys: 2, width: 9},
        least: {width: 3, depth: 3}
    }
    window.village = Object.assign(
        {
            faults,
            check,
            each,
            near,
            pointAt,
            roleOf,
            same,
            refuses,
            sound,
            looksRight,
            town,
            walkGrid: layout.walkGrid,
            houses: Object.entries(houses)
        },
        ...builders
    )
}
