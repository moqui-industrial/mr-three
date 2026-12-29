// The files the village is written in (layouts, rooms, venues, walks, stations of the cast, manifests of mods), parsed once and kept until they change.
// hemp: mr-three:outline/TownDirectory
const cacheOf = () => ec.cache.getCache("mr-three.world")

/** A JSON file, {json, hash}, parsed once and kept until the file changes. One that cannot be read is an error that names it. */
function kept(location) {
    const file = ec.resource.getLocationReference(location),
        stamp = `${file.lastModified} ${file.size}`,
        cache = cacheOf(),
        found = cache.get(location)
    if (found?.stamp === stamp) return found
    const text = file.getText()
    let json = null
    try {
        json = JSON.parse(text)
    } catch (error) {
        throw new Error(`${location} cannot be read: ${error.message}`)
    }
    const made = {stamp, hash: ec.resource.digestText(text), json}
    cache.put(location, made)
    return made
}

/** Says by its name that a file was left out, once for each fault of it and not with every request. */
function leaveOut(location, fault) {
    const cache = cacheOf(),
        key = `fault ${location}`
    if (cache.get(key) === fault) return null
    cache.put(key, fault)
    ec.logger.error(`Village: ${location} was left out: ${fault}`)
    return null
}

/** A file that is one of several, as kept has it, or null for one that is not what it has to be: that is logged by its name, and the others are
 *  there all the same. faultOf(json) answers what is wrong with it, or nothing. */
function oneOf(location, faultOf = () => null) {
    try {
        const made = kept(location),
            isMap = !!made.json && typeof made.json === "object" && !Array.isArray(made.json),
            fault = isMap ? faultOf(made.json) : "it is no map"
        return fault ? leaveOut(location, fault) : made
    } catch (error) {
        return leaveOut(location, error.message.replace(`${location} `, ""))
    }
}

;({kept, oneOf, leaveOut})
