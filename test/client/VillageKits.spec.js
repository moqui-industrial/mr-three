// The converted kits (screen/threestatic/kits, made by build/kits) are what index.json says and keep their promises: CC0 packs,
// palette colors only, no image, within the limits of impl-initial 6.2. No server. One page reads every kit with the loader the
// engine uses, and what fails names each piece that breaks a rule. It is one feature, as the runner waits a tenth of a second for the page
// at the end of each.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body></body></html>")
        page.evaluate(readKits, "/files/component/mr-three/screen/threestatic/")
    }
})

let page
function holds(body) {
    const faults = page.evaluate(`(async () => {
        await (${body})(kits)
        return kits.faults.splice(0)
    })()`)
    assert.ok(!faults.length, faults.slice(0, 20).join("\n"))
}
const readJson = path => JSON.parse(files.read(path))

async function readKits(at) {
    const json = async path => (await fetch(at + path)).json()
    const [palette, {roles, columns, shades}, index, {models}] = await Promise.all([
        import(at + "js/pure/palette.mjs"),
        json("kits/palette.json"),
        json("kits/index.json"),
        json("libs/three.json")
    ])
    const {GLTFLoader, MeshoptDecoder} = await import(`${at}libs/${models}`)
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const list = await Promise.all(
        index.kits.map(async kit => {
            const answer = await fetch(at + "kits/" + kit.file)
            if (!answer.ok) throw new Error(`${kit.file} of index.json answers ${answer.status}`)
            const bytes = await answer.arrayBuffer()
            const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))
            const {scene, parser} = await loader.parseAsync(bytes, "")
            return {
                ...kit,
                read: {bytes: bytes.byteLength, sha256: [...hash].map(byte => byte.toString(16).padStart(2, "0")).join("")},
                json: parser.json,
                binary: new Uint8Array(parser.extensions.KHR_binary_glTF.body),
                // One mesh for each piece, by the name the engine asks for it.
                meshes: new Map(scene.children.filter(child => child.isMesh).map(mesh => [mesh.name, mesh])),
                others: scene.children.filter(child => !child.isMesh).map(child => child.name)
            }
        })
    )
    const faults = []
    const check = (ok, fault) => ok || faults.push(fault)
    window.kits = {faults, check, list, ...palette, roles, grid: [columns, shades]}
}

feature("the kits are CC0 and credited, and are what index.json says: their bytes, pieces, sizes, colors and clips", {
    expect() {
        // index.json names every kit there is by its bytes, 4 MB in all, and each pack is CC0, credited and used
        const {kits} = readJson("screen/threestatic/kits/index.json")
        const there = files.list("screen/threestatic/kits", "\\.glb$").map(path => path.split("/").at(-1))
        assert.deepEqual(kits.map(kit => kit.file).sort(), there.sort())
        assert.ok(kits.reduce((sum, kit) => sum + kit.bytes, 0) < 4 * 1024 * 1024, "the kits are over 4 MB")
        holds(({check, list}) => {
            for (const {file, bytes, sha256, read} of list) {
                check(read.bytes === bytes, `${file} has ${read.bytes} bytes, index.json says ${bytes}`)
                check(read.sha256 === sha256, `${file} has SHA-256 ${read.sha256}, index.json says ${sha256}`)
            }
        })

        const {sources} = readJson("build/kits/sources.json")
        const packs = new Set(sources.map(source => source.id))
        for (const {name, source} of kits.flatMap(kit => kit.pieces))
            for (const id of source.split(" ")) assert.ok(packs.has(id), `${name} comes from ${id}, which sources.json lacks`)
        const [notices, pieces] = [files.read("screen/threestatic/kits/NOTICES.md"), files.read("build/kits/pieces.json")]
        for (const {id, page, license} of sources) {
            assert.equal(license.id, "CC0-1.0", id)
            assert.ok(notices.includes(`(${page})`), `NOTICES.md does not credit ${id} by its page`)
            assert.ok(pieces.includes(`"${id}"`), `no piece or clip comes from ${id}`)
        }
        const credits = notices.match(/^\|.*\]\(https:.*$/gm)
        assert.equal(credits.length, sources.length, "NOTICES.md credits a pack that sources.json lacks")

        // a kit holds the pieces of index.json, each at its size in metres, on the ground, within its triangle limit
        holds(({check, list}) => {
            // Most triangles a class may have, unless its entry says why.
            const LIMITS = {figure: 6000, "figure-far": 1500, prop: 500}
            for (const {file, json, pieces, meshes, others, clips} of list) {
                const [there, listed] = [[...meshes.keys()], pieces.map(piece => piece.name)]
                check(there.join() === listed.join(), `${file} holds ${there}, index.json says ${listed}`)
                check(others.join() === (clips ? "rig" : ""), `${file} also holds ${others}`)
                const drawn = json.nodes.filter(node => node.mesh !== undefined).length
                check(drawn === pieces.length, `${file} draws ${drawn} meshes for ${pieces.length} pieces`)
                for (const {name, class: kind, triangles, size, source, why} of pieces) {
                    const what = `${file} ${name}`
                    const mesh = meshes.get(name)
                    if (!mesh) continue
                    const {geometry} = mesh
                    const count = geometry.index.count / 3
                    check(count === triangles, `${what}: ${count} triangles, index.json says ${triangles}`)
                    check(LIMITS[kind], `${what}: no class ${kind}`)
                    check(count <= LIMITS[kind] || why, `${what}: ${count} triangles of ${LIMITS[kind]}, and no why`)
                    check(source, `${what}: no source`)
                    geometry.computeBoundingBox()
                    mesh.updateMatrix()
                    const {min, max} = geometry.boundingBox.clone().applyMatrix4(mesh.matrix)
                    const [low, high] = [min.toArray(), max.toArray()]
                    size.forEach((metres, axis) => {
                        const real = high[axis] - low[axis]
                        check(
                            Math.abs(real - metres) < 0.002,
                            `${what}: ${real} m along ${"xyz"[axis]}, index.json says ${metres}`
                        )
                        check(metres > 0 && metres < 20, `${what}: ${metres} m along ${"xyz"[axis]}`)
                    })
                    // A figure stands where its skeleton does.
                    check(Math.abs(low[1]) < (clips ? 0.02 : 0.002), `${what}: its foot is at ${low[1]}`)
                    const middle = [0, 2].map(axis => (low[axis] + high[axis]) / 2)
                    check(clips || middle.every(metres => Math.abs(metres) < 0.002), `${what}: its middle is at ${middle}`)
                }
            }
        })

        // it is one material of palette colors, with no image and nothing from outside its file
        holds(({check, list, roles, grid, ROLES, COLUMNS, SHADES}) => {
            check(grid.join() === [COLUMNS, SHADES].join(), `palette.json has a grid of ${grid}, the engine ${[COLUMNS, SHADES]}`)
            for (const role of ROLES)
                check(/^#[0-9a-f]{6}$/i.test(roles[role]), `palette.json gives ${role} the color ${roles[role]}`)
            const middle = (value, cells) => Math.abs(((value * cells) % 1) - 0.5) < 0.001
            for (const {file, json, binary, meshes} of list) {
                check(!json.images && !json.textures, `${file} holds an image`)
                check(
                    json.buffers.every(buffer => buffer.uri === undefined),
                    `${file} names a file outside itself`
                )
                const materials = json.materials.map(material => material.name)
                check(materials.join() === "palette", `${file} has the materials ${materials}`)
                const needs = json.extensionsRequired.toSorted().join()
                check(needs === "EXT_meshopt_compression,KHR_mesh_quantization", `${file} needs ${needs}`)
                // The extension allows version 0 of the vertex codec only. three.js reads version 1 as well and says nothing.
                const packed = json.bufferViews.map(view => view.extensions.EXT_meshopt_compression)
                const codecs = packed.filter(({mode}) => mode === "ATTRIBUTES").map(({byteOffset = 0}) => binary[byteOffset])
                check(
                    codecs.every(first => first === 0xa0),
                    `${file} has vertices in a codec that EXT_meshopt_compression does not allow`
                )
                for (const mesh of json.meshes) check(mesh.primitives.length === 1, `${file} ${mesh.name} is not one draw call`)
                for (const [name, {geometry, material}] of meshes) {
                    const {uv} = geometry.attributes
                    check(material.name === "palette", `${file} ${name} is drawn with ${material.name}`)
                    const off = Array.from({length: uv.count}, (_, n) => [uv.getX(n), uv.getY(n)]).find(
                        ([u, v]) => !middle(u, COLUMNS) || !middle(v, SHADES)
                    )
                    check(!off, `${file} ${name}: ${off} is not at the middle of a palette cell`)
                }
            }
        })

        // and people are 1.7 m tall on one skeleton, with only the clips of index.json
        holds(({check, list}) => {
            const people = list.filter(kit => kit.clips)
            check(people.length === 1, `${people.length} kits have clips`)
            for (const {file, json, clips, pieces, meshes} of people) {
                check(json.skins.length === 1, `${file} has ${json.skins.length} skeletons`)
                const [there, listed] = [json.animations, clips].map(all => all.map(clip => clip.name).join())
                check(there === listed, `${file} has the clips ${there}, index.json says ${listed}`)
                for (const {name, class: kind, size} of pieces) {
                    check(meshes.get(name)?.isSkinnedMesh, `${file} ${name} has no skeleton`)
                    check(kind.startsWith("figure"), `${file} ${name} is a ${kind}`)
                    check(Math.abs(size[1] - 1.7) < 0.05, `${file} ${name} stands ${size[1]} m`)
                }
            }
        })
    }
})
