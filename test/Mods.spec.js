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
                walks: written(`${FOLDER}/walks`).map(({id}) => id),
                venues: venues(`${FOLDER}/venues`).map(({worldId, seats}) => [worldId, seats]),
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
