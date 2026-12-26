// The browser libraries of mr-three: three.js as two entries that share one copy (split by esbuild), each named by the
// hash of its content, and three.json, which names them. Run by ./moq build-js, verify-js and update-js.
import {cpSync, readFileSync} from "node:fs"
import {dirname, join, relative, sep} from "node:path"
import {fileURLToPath} from "node:url"
import {
    esbuildBinary,
    finish,
    installProject,
    mode,
    outputDir,
    run,
    sha256,
    status,
    withWork
} from "../../../base/webroot/build/js-kit.mjs"
import {licenseAllowed} from "../../../base/webroot/build/component-libs.mjs"

const source = dirname(fileURLToPath(import.meta.url))
const projects = process.env.JS_PROJECTS || source
const here = outputDir(join(source, "../screen/threestatic/libs"))
const {write, build, work: workArg} = mode()
const ENTRIES = {"main-entry.mjs": "main", "models-entry.mjs": "models"}
// three's addons carry copies of these inside three's own package, each with its license in the file's first lines
const PACKAGES = ["three"]

withWork(workArg, work => {
    const installed = installProject(join(projects, "three"), join(work, "three"))
    for (const entry of Object.keys(ENTRIES)) cpSync(join(source, "three", entry), join(installed, entry))
    const pkg = JSON.parse(readFileSync(join(installed, "node_modules/three/package.json")))
    const locked = JSON.parse(readFileSync(join(installed, "package-lock.json"))).packages["node_modules/three"]
    if (!licenseAllowed(pkg.license)) throw new Error("three: license needs review: " + pkg.license)
    status(build ? "Bundling" : "Checking", `three v${pkg.version}`)
    const outdir = join(work, "out")
    run(
        esbuildBinary(join(installed, "node_modules")),
        [
            "three-main=main-entry.mjs",
            "three-models=models-entry.mjs",
            "--bundle",
            "--minify",
            "--splitting",
            "--format=esm",
            "--platform=browser",
            "--target=es2020",
            "--legal-comments=none",
            "--entry-names=[name]-[hash].min",
            "--chunk-names=chunks/[name]-[hash].min",
            `--outdir=${outdir}`,
            "--metafile=inputs.json",
            "--log-level=error"
        ],
        {cwd: installed}
    )
    const built = JSON.parse(readFileSync(join(installed, "inputs.json"))).outputs
    const outputs = new Map(),
        names = {},
        files = []
    for (const [path, output] of Object.entries(built)) {
        for (const [input, use] of Object.entries(output.inputs)) {
            const name = /^node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(input)
            if (use.bytesInOutput && !ENTRIES[input] && !(name && PACKAGES.includes(name[1])))
                throw new Error(`the bundle holds ${input}: review its license`)
        }
        const name = relative(outdir, join(installed, path)).split(sep).join("/")
        const bytes = readFileSync(join(installed, path))
        outputs.set(name, bytes)
        files.push({path: name, size: bytes.length, sha256: sha256(bytes)})
        if (ENTRIES[output.entryPoint]) names[ENTRIES[output.entryPoint]] = name
    }
    if (!names.main || !names.models) throw new Error("the three.js build lacks an entry")
    const map = Buffer.from(JSON.stringify({revision: pkg.version, ...names}) + "\n")
    outputs.set("three.json", map)
    files.push({path: "three.json", size: map.length, sha256: sha256(map)})
    files.sort((a, b) => a.path.localeCompare(b.path))
    const notices = Buffer.from(
        `# Third-party notices\n\nThe files under \`libs/\` are third-party browser libraries, rebuilt from the pinned version below by \`build/build.mjs\`.\nThe license applies to these files only.\n\n## three.js ${pkg.version}\n\nLicense: ${pkg.license}. Source: npm \`three@${pkg.version}\`. It holds meshoptimizer's decoder (MIT, Copyright (C) 2016-2026 Arseny\nKapoulkine) in \`examples/jsm/libs/\`.\n\n\`\`\`text\n${readFileSync(join(installed, "node_modules/three/LICENSE"), "utf8").trim()}\n\`\`\`\n`
    )
    outputs.set("NOTICES.md", notices)
    finish({
        here,
        outputs,
        write,
        build,
        manifest: {
            generatedBy: "build/build.mjs",
            notices: {path: "NOTICES.md", sha256: sha256(notices)},
            libraries: [
                {
                    id: "three",
                    name: "three.js",
                    version: pkg.version,
                    license: pkg.license,
                    source: locked.resolved,
                    npm: `three@${pkg.version}`,
                    tarballIntegrity: locked.integrity,
                    files
                }
            ]
        }
    })
})
