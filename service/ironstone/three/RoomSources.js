/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// What the stations of a room read, for the person in it (mod/millrace/world/<house>.json). A source reads for one screen of the
// room's app, runs as that app in the frame of that screen, and is a service of rooms/<app>.xml. A number is counted by the
// find of the list it opens, with the parameters the list is opened with, so it is the rows the person then sees; where the app
// works it out another way, the reading says what it counts and `open` names the page beside it.
//
// What is an app's own is in rooms/<app>.js: the app is the one of its house, in lower case, and the first word of its sources' names.
// A room has its own two files and nothing here. What such a file answers, all but `sources` and `words` left out where there is none:
//   sources     by name, <app>.room.<what>, what a source has:
//     readings    each its key (the layout's decorations name it), its kind, its unit when it is no count (a flag that says only that there
//                 is something has "change"), `needs`, lists of permissions of each of which the user has to have one, `open`, the name of
//                 the page it opens where that is not a list of what is counted, which then is no number on a station's name, and `find`
//     find        answers the scope and for each reading what it found: value, late, of, parameters, screen where it opens another
//                 than the source's, or "" for none, and `open` for its name, rows, of which one that the sentence has already is `isSaid`, note,
//                 `isToSet` of one that is missing until something is set up, which its note says and its screen is for, and `about`, the
//                 words of its sentence. A balance has `other` beside its value, a
//                 trend `before`, null where it is not known, and pegs `of`, or rows without one. No answer is a reading that
//                 failed, a value of null one there is nothing to count for, which the note explains
//     screen      the one that guards it (screen-extend/<component>/screen)
//     part        the secured bay it is read in, only as someone goes in
//     isFor       who has it besides who may open its screen
//     seconds, ofFacility and ofOrganization as in DoorSources.js; and chosenBy, the preference that has the facility where that is
//                 not Warehouse's
//   words       by key, what a reading says (script/Room.js): its label and
//                 the sentence for none, for one and for many, and that for those late where they are not "overdue";
//                 or for a figure that is nothing, or a bell that is still, and that for another, with its ${amount}, ${of},
//                 ${other}, ${before} and ${currency}, each as its unit is written; a trend has one more, for where the time before
//                 is not known;
//                 or a function of the reading
//   sections    the section a form for something new belongs to, by its kind, where its page stands outside it
//   sitePages   the pages of the public site that its counters open, by their app there and their path
//   counters    what the card of a counter says where the installation has a site for it, by its station's id
//   characters  what the card of a character says, `text`, and the pages of the app it knows, `pages`, by its id
// A key is the reading's own in its app: that of another may be the same. RoomMakers.js has what they are made of.

// hemp: mr-three:outline/HouseRoom
// as Mantle and the apps read a permission: an administrator has each, but for one turned off for their agents
const {has} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const THREE = "component://mr-three/service/ironstone/three/"
const {kept, L, numberOf} = ec.resource.script(THREE + "RoomMakers.js"),
    {WORLD} = ec.resource.script("component://mr-three/script/Town.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    {leaveOut, isRight} = ec.resource.script("component://mr-three/script/Files.js")

const NOTHING = {sources: {}, words: {}, sections: {}, sitePages: {}, counters: {}, characters: {}},
    files = {}
/** Where that of an app is, in lower case, here or with a mod that is on, or null. */
function placeOf(name) {
    if (!/^[a-z]\w*$/.test(name)) return null
    const own = `${THREE}rooms/${name}.js`
    return ec.resource.getLocationReference(own).exists ? own : mods.locate("app", name, WORLD)
}
const isMap = value => !!value && typeof value === "object" && !Array.isArray(value)
const isTexts = value => Array.isArray(value) && value.every(one => typeof one === "string")
/** What is wrong with what the script of a mod answers, by its member, or null. */
function faultIn(made) {
    const wrong = Object.keys(NOTHING).find(name => made[name] !== undefined && !isMap(made[name]))
    if (wrong) return `${wrong}: it is no map`
    const {sources = {}, words = {}, characters = {}} = made,
        strange = (all, isRight) => Object.keys(all).find(name => !isRight(all[name])),
        source = strange(sources, one => isMap(one) && Array.isArray(one.readings) && one.readings.every(isMap)),
        word = strange(words, one => Array.isArray(one) && typeof one[0] === "string" && one.every(each => ["string", "function"].includes(typeof each))), // prettier-ignore
        character = strange(characters, one => isMap(one) && ["string", "undefined"].includes(typeof one.text) && (one.pages === undefined || isTexts(one.pages))) // prettier-ignore
    if (source) return `sources.${source}: it has no list of readings`
    if (word) return `words.${word}: it is no list of a name and sentences`
    return character ? `characters.${character}: it is {text, pages: [name]}` : null
}
/** What run() makes of a source of a mod that is a guest in a room, or null where that fails: it is said by its name, and the room is there without it. */
function guarded(name, run) {
    const location = placeOf(name.split(".")[0]),
        key = `${location}#${name}`
    try {
        const made = run()
        isRight(key)
        return made
    } catch (error) {
        return leaveOut(key, error.message)
    }
}
/** The script of a mod. One that cannot be run, or answers something else, is left out by its name: a room of the town in which the mod has a station and the
 *  settings go on without it. */
function ofMod(location) {
    try {
        const made = ec.resource.script(location) || {},
            fault = faultIn(made)
        if (fault) return leaveOut(location, fault)
        isRight(location)
        return made
    } catch (error) {
        return leaveOut(location, error.message)
    }
}
/** What is an app's own, by the app of its house or the first word of a source's name; nothing for one that has no room. */
function ofApp(app) {
    const name = String(app || "").toLowerCase()
    if (files[name]) return files[name]
    const location = placeOf(name),
        isOwn = !!location?.startsWith(THREE),
        made = {...NOTHING, ...(isOwn ? ec.resource.script(location) : location ? ofMod(location) : {})}
    // a mod may be turned off, and what is the village's own stays
    return isOwn ? (files[name] = made) : made
}
const sourceOf = name => ofApp(name.split(".")[0]).sources[name]

const mayHave = ({needs = []}) => needs.every(some => some.some(has))
/** Two amounts have to be there both; a trend without what was before is a figure alone, and nothing is only where all is. */
function stateOf({state, value, other, before}, kind) {
    if (state) return state
    if (value == null || (kind === "balance" && other == null)) return "missing"
    return [value, other, before].some(numberOf) ? "ok" : "zero"
}

/** What the value of a kind is, where its reading does not say: of any other it is how many there are. */
const UNITS = {amount: "money", balance: "money", trend: "money", bell: "change"}

/** A reading as get#SpaceState sends it, but for its words; found is what its source found, or null for one that was not read. */
function readingOf({key, kind, unit, open}, {screen}, found, asOf) {
    return {
        key,
        kind,
        state: found ? stateOf(found, kind) : "failed",
        // a bell says that something changed, and not how much
        value: kind === "bell" && found?.value != null ? (numberOf(found.value) ? 1 : 0) : numberOf(found?.value),
        other: numberOf(found?.other),
        before: numberOf(found?.before),
        late: numberOf(found?.late),
        unit: unit || UNITS[kind] || "count",
        currencyUomId: found?.currencyUomId || null,
        of: numberOf(found?.of),
        rows: Array.from(found?.rows || [], ({title, state, value, parameters, isSaid, screen: to}) => ({
            title,
            isSaid: !!isSaid,
            state: state || null,
            value: value ?? null,
            path: to || (parameters ? screen : null),
            parameters: parameters || {}
        })),
        note: found?.note || null,
        isToSet: !!found?.isToSet,
        about: found?.about || {},
        open: open ? L(found?.open || open) : null,
        asOf: found?.asOf || asOf,
        path: found?.screen ?? screen,
        parameters: found?.parameters || {}
    }
}

/** The readings of a source for the user, found or as they were kept, their scope, and after how many seconds to ask again. */
function read(name, p) {
    const source = sourceOf(name),
        isFor = !source.isFor || source.isFor(),
        readings = isFor ? source.readings.filter(mayHave) : []
    if (!readings.length) return {readings: [], refreshSeconds: source.seconds || 60}
    return kept.read(name, {...source, readings, lasts: true}, p, (answer, asOf) => {
        if (!answer) return {readings: []}
        const {scope, choose, found} = answer
        return {
            scope: {...scope, ...(choose ? {note: choose.note, screen: choose.screen} : {})},
            readings: readings.map(each =>
                readingOf(each, source, choose ? {value: null, ...choose} : found[each.key] || null, asOf)
            )
        }
    })
}

/** The readings of a source that failed; none for a name that is not a source of this file. */
const failed = name =>
    (sourceOf(name)?.readings || []).filter(mayHave).map(each => readingOf(each, sourceOf(name), null, kept.now()))

/** The bay a source is read in, or null for one of the room itself. */
const partOf = name => sourceOf(name)?.part || null

/** The keys of the readings that the user has of these sources, before any is read. */
const keysOf = names =>
    names.flatMap(name => {
        try {
            const source = sourceOf(name)
            return source && (!source.isFor || source.isFor()) ? source.readings.filter(mayHave).map(({key}) => key) : []
        } catch (error) {
            return leaveOut(`the source ${name}`, error.message) || []
        }
    })

/** What each reading of an app is, by its key: its kind, the screen that guards it, and in what it is counted, one facility, one organization
 *  or null, for what checks the layouts and for what is usual of it. */
const kinds = app =>
    Object.fromEntries(
        Object.values(ofApp(app).sources).flatMap(({screen, readings, ofFacility, ofOrganization}) => {
            const scope = ofFacility ? "facility" : ofOrganization ? "organization" : null
            return readings.map(({key, kind}) => [key, {kind, screen, scope}])
        })
    )

;({ofApp, faultIn, guarded, read, failed, partOf, keysOf, kinds})
