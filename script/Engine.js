// The version of the engine's modules, one for all of them: they import each other by relative path under
// /threestatic/~v=<version>/, so a change of any of them is a new address for every one, and none is ever stale beside another.
// Every page of the shell works it out: under a millisecond in a release build, nearly all of it to ask the file system what is
// there, which a cache would have to ask as well to never give an old version.
const MODULES = "component://mr-three/screen/threestatic/js"

function versions(ec, sri, location, path, out) {
    const entries = Array.from(ec.resource.getLocationReference(location).directoryEntries || [])
    for (const entry of entries) {
        const name = String(entry.fileName)
        if (entry.isDirectory()) versions(ec, sri, location + "/" + name, path + "/" + name, out)
        else if (name.endsWith(".mjs")) out.push(name + "=" + (sri.assetVersion(path + "/" + name) || ""))
    }
    return out
}

function version(ec, sri) {
    // FNV-1a, twice over, of the files' own content versions
    const text = versions(ec, sri, MODULES, "/threestatic/js", []).sort().join("|")
    const hash = seed => {
        let value = seed
        for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 16777619) >>> 0
        return value.toString(16).padStart(8, "0")
    }
    return hash(2166136261) + hash(3339675911)
}

;({version: version})
