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
// What the village is given in files, by itself and by a mod: what cannot be read is left out by its name, and all else is there.
const three = path => ec.resource.script(`component://mr-three/script/${path}.js`)
const FOLDER = "runtime://tmp/VillageModsSpec"
const at = path => ec.resource.getLocationReference(`${FOLDER}/${path}`)
const made = []
function put(path, text) {
    at(path).putText(typeof text === "string" ? text : JSON.stringify(text))
    made.push(path)
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
    },
    cleanupSpec() {
        // a folder is deleted once it is empty: the files, and then the folders from the innermost out
        const folders = new Set(
            made.flatMap(path =>
                path
                    .split("/")
                    .slice(0, -1)
                    .map((_, to, all) => all.slice(0, to + 1).join("/"))
            )
        )
        for (const path of [...made, ...[...folders].sort((a, b) => b.length - a.length), ""]) at(path).delete()
    }
})

feature(
    "a walk or a venue that cannot be read is left out, and the others are there; the plan of the town itself has to be good",
    {
        given() {
            const walk = {title: "A walk", about: "Two stops", stops: [{at: "gate"}, {at: "square"}]}
            put("walks/a.json", {...walk, id: "a", sequence: 2})
            put("walks/b.json", '{"id": "b", "stops": [')
            put("walks/c.json", {...walk, id: "c", stops: "gate"})
            put("walks/d.json", {...walk, id: "d", sequence: 1})
            put("venues/barge/world.json", '{"world": "barge",')
            put("venues/lighthouse/world.json", {world: "lighthouse", title: "Lighthouse", seats: 6})
            put("venues/none/world.json", "null")
        },
        when() {
            const {written} = three("Walks"),
                {venues} = three("Town"),
                {kept} = three("Files")
            let plan = ""
            try {
                kept(`${FOLDER}/walks/b.json`)
            } catch (error) {
                plan = error.message
            }
            return {
                walks: written([`${FOLDER}/walks`]).map(({id}) => id),
                venues: venues([`${FOLDER}/venues`]).map(({worldId, seats}) => [worldId, seats]),
                own: [written().length, venues().length],
                plan
            }
        },
        then({walks, venues, own, plan}) {
            walks == ["d", "a"]
            venues == [["lighthouse", 6]]
            own == [7, 4]
            // one that everything rests on is named as it fails
            assert.match(plan, /walks\/b\.json cannot be read: /)
        }
    }
)

feature("without a mod everything is the village's own, and nothing is asked of one without its world", {
    when() {
        const mods = three("Mods"),
            town = {json: {houses: []}, hash: "a"},
            // of each, what it answers for a world, and whether it does without one
            asks = {
                enabled: world => mods.enabled(world),
                merge: world => mods.merge(town, world) === town,
                shownTo: world => mods.shownTo(town, () => true, world) === town,
                patched: world => mods.patched("barn", town, world) === town,
                locate: world => mods.locate("room", "barn", world),
                places: world => mods.places("walks", world),
                forUser: world => mods.forUser(null, world),
                acts: world => mods.acts(world),
                words: world => mods.words(world, "street"),
                sources: world => mods.sources(world),
                theme: world => three("Themes").forUser(null, world)
            }
        const refuses = ask => {
            try {
                ask()
                return false
            } catch (error) {
                return /world/.test(error.message)
            }
        }
        return {
            told: Object.fromEntries(Object.entries(asks).map(([name, ask]) => [name, ask("millrace")])),
            careless: Object.entries(asks).filter(([, ask]) => !refuses(ask)).map(([name]) => name), // prettier-ignore
            read: ec.service.sync().name("ironstone.three.ModServices.get#Reading").parameters({worldId: "millrace", source: "warehouse.door.receipts"}).call() // prettier-ignore
        }
    },
    then({told, careless, read}) {
        careless == []
        ;["merge", "shownTo", "patched"].every(name => told[name] === true)
        ;["enabled", "places", "forUser", "sources"].every(name => told[name].length === 0)
        ;["acts", "words"].every(name => Object.keys(told[name]).length === 0)
        told.locate == null
        told.theme == null
        // a source of an app is not read by its name alone
        read.reading == null
    }
})
