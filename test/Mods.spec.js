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
// What the village is given in files, by itself and by a mod: what cannot be read is left out by its name, and all else is there. A mod is on once an
// administrator turned it on; whoever has its app hidden from them gets the same answers as without it, and nobody loses more than the mod by what is wrong
// with it. The mods are made here, in a folder of the run, and looked for there; one feature has those of the components.
const three = path => ec.resource.script(`component://mr-three/script/${path}.js`)
const service = name => ec.resource.script(`component://mr-three/service/ironstone/three/${name}.js`)
const FOLDER = "runtime://tmp/VillageModsSpec",
    WORLD = "millrace",
    STAFF = "warehouse.receive",
    STAFF_ID = "BOSS_WH_RECEIVE",
    SETTING = "ironstone.three.WorldModSetting",
    STATE = "ironstone.three.WorldModState",
    ROOM = "ironstone.three.WorldRoom"
const at = path => ec.resource.getLocationReference(`${FOLDER}/${path}`)
const made = []
function put(path, text) {
    at(path).putText(typeof text === "string" ? text : JSON.stringify(text))
    if (!made.includes(path)) made.push(path)
}

// ----- The mods -----

/** A manifest as good as it can be, with what is given over it; a house by its id. */
const manifest = (mod, more = {}) => ({mod, title: `The ${mod}`, api: 1, world: WORLD, ...more})
const house = (id, more = {}) => ({id, title: `House ${id}`, meeting: `Table ${id}`, district: "guild", emblem: `e-${id}`, build: {walls: "plank"}, ...more}) // prettier-ignore
/** Puts mods into the folder of a component, {mod: {file: content}}, and has the village look there alone. */
function give(component, mods) {
    for (const [mod, files] of Object.entries(mods))
        for (const [file, content] of Object.entries(files)) put(`${component}/mod/${mod}/${file}`, content)
    return {component, root: `${FOLDER}/${component}`}
}
const look = (...roots) => three("Mods").look(roots)
const call = (name, parameters = {}) => {
    const out = ec.service
            .sync()
            .name("ironstone.three." + name)
            .parameters({worldId: WORLD, ...parameters})
            .disableAuthz()
            .call(),
        said = ec.message.getErrorsString().trim()
    ec.message.clearErrors()
    return said || out || {}
}
const turn = (modId, isOn = true) => call("ModServices.store#Mod", {modId, isOn})
const lots = () => Object.fromEntries(Array.from(ec.entity.find(SETTING).condition({worldId: WORLD}).orderBy("modId").list(), ({modId, lotId}) => [modId, lotId])) // prettier-ignore
const forgetAll = () => [SETTING, STATE].forEach(entity => ec.entity.find(entity).condition({worldId: WORLD}).deleteAll())

const ask = (path, parameters = {}, method = null) =>
    screenTest("apps/village").renderMode("tui").render(path, parameters, method)
/** A request of a user, under their own grants. */
function as(username, run) {
    const artifacts = ec.artifactExecution
    if (!ec.user.internalLoginUser(username)) throw new Error("Unable to sign in as " + username)
    artifacts.enableAuthz()
    try {
        return run()
    } finally {
        artifacts.disableAuthz()
        ec.message.clearErrors()
        ec.user.internalLoginUser("john.doe")
    }
}
/** An app that has no house, is open to the administrator and not to the staff. */
const HALL = {
        slots: [{id: "east", zone: "back", area: [12, 2, 3, 3], takes: ["station", "character"], most: 2}],
        stations: [{id: "desk", title: "Desk"}]
    },
    BENCH = {id: "bench", title: "Bench", at: [1, 1], size: [2, 1], face: "south", screens: ["Work"]}
let APP = null
/** The yard: a mod of that app with all that a mod may have. */
const yard = () => ({
    "zorb-mod": {
        "mod.json": manifest("zorb-mod", {
            app: APP,
            optional: "user",
            houses: [house("zorbhouse", {title: "Zorbhouse", meeting: "Zorbtable"})],
            sources: [`${APP.toLowerCase()}.hud.open`],
            acts: {[`${APP.toLowerCase()}.act.saw`]: {title: "Saw it", takes: ["pieceId", "x"], needs: ["pieceId"]}},
            words: {cheer: {spaces: ["zorbhouse"], text: true, seconds: 5}},
            state: {space: "app"}
        }),
        "world/zorbhouse.json": {
            ...{space: "zorbhouse", title: "Zorbhouse", trade: "shed", size: [10, 8]},
            zones: [{id: "back", title: "Zorbfloor", access: "back", area: [0, 0, 10, 8]}, {id: "front", title: "Zorbfront", access: "front", area: [0, 7, 10, 1]}], // prettier-ignore
            slots: [{id: "corner", zone: "back", area: [6, 5, 3, 2], takes: ["station", "character"], most: 1}],
            stations: [{id: "bench", zone: "back", title: "Zorbbench", kind: "index", at: [2, 2], size: [2, 1], face: "south"}],
            characters: [{id: "rule", zone: "back", title: "Zorbrule", station: "bench", at: [2, 0, 3]}]
        },
        "walks/yard.json": {id: "zorbwalk", sequence: 90, title: "Round the yard", about: "Zorbwork", stops: [{at: "gate", title: "Gate", say: "Here."}, {at: "zorbhouse", station: "bench", say: "Zorbsaying."}]}, // prettier-ignore
        "patch/wheelmill.json": {slot: "floor", app: APP, stations: [{...BENCH, title: "Zorbplank"}]},
        "patch/barn.json": {slot: "east", app: APP, stations: [{...BENCH, title: "Zorbplank"}]},
        "cast/rule/station.json": {agentId: "three-tallystick", at: {space: "zorbhouse", character: "rule"}},
        "cast/thief/station.json": {agentId: "three-tallystick", at: {space: "barn", character: "tallystick"}},
        "theme/zorblook/theme.json": {
            theme: "zorblook",
            title: "Zorblook",
            api: 1,
            words: {Zorbhouse: "Zorbhall", "Receiving barn": "Zorbbarn"}
        }
    },
    // without an app of its own, and never without the yard
    "leans-mod": {
        "mod.json": manifest("leans-mod", {
            requires: {mods: ["zorb-mod"]},
            houses: [house("leanshouse")],
            words: {hey: {spaces: ["street"], seconds: 2}}
        }),
        "venues/leanshall/world.json": {title: "Leans hall", seats: 5}
    },
    // with an app that is open to who may not know of the yard, which it needs
    "annex-mod": {
        "mod.json": manifest("annex-mod", {
            app: "annexApp",
            requires: {mods: ["zorb-mod"]},
            houses: [house("annexhouse")]
        }),
        "world/annexhouse.json": {
            ...{space: "annexhouse", title: "Annex", trade: "shed", size: [10, 8], stations: []},
            zones: [{id: "back", title: "Floor", access: "back", area: [0, 0, 10, 8]}]
        }
    }
})
/** Mods without an app: a look which names the house of the yard as well, a walk that goes there, and something for the slot in its room. */
const plain = () => ({
    // its room cannot be read
    "torn-mod": {
        "mod.json": manifest("torn-mod", {app: "tornApp", houses: [house("tornhouse")]}),
        "world/tornhouse.json": '{"space": "tornhouse",,'
    },
    "beside-mod": {"mod.json": manifest("beside-mod", {optional: "user", requires: {mods: ["office-mod"]}})},
    "office-mod": {
        "mod.json": manifest("office-mod", {optional: "user", words: {hello: {spaces: ["street", "barn"], seconds: 2}}}),
        "walks/tour.json": {id: "office-tour", sequence: 91, title: "Tour", about: "Offices", stops: [{at: "barn", say: "One."}, {at: "zorbhouse", say: "Zorbstop."}, {at: "nowhere", say: "None."}]}, // prettier-ignore
        "patch/wheelmill.json": {slot: "floor", stations: [{id: "shelf", title: "Shelf", at: [1, 1], size: [1, 1], face: "south"}], characters: [{id: "joe", title: "Joe", station: "shelf", at: [1, 1, 1]}]}, // prettier-ignore
        "cast/joe/station.json": {agentId: "three-tallystick", at: {space: "wheelmill", character: "joe"}},
        "patch/zorbhouse.json": {slot: "corner", stations: [{id: "plant", title: "Plant", at: [1, 1], size: [1, 1], face: "south"}]}, // prettier-ignore
        "theme/office/theme.json": {
            ...{theme: "office", title: "Office", api: 1, extends: "millrace", fits: [WORLD]},
            roles: {limewash: "#EEEEEE"},
            buildings: {repair: {roof: "hip"}},
            words: {
                "Receiving barn": "Goods entry",
                Zorbhouse: "Zorboffice",
                Zorbbench: "Zorbdesk",
                Gate: "Zorbgate",
                "and ${count} more": "plus ${count}"
            },
            settings: {
                accent: {type: "color", role: "doorBlue", default: "#112233"},
                floors: {type: "number", min: 1, max: 9, default: 2}
            },
            // the town has a stand of this name too
            mods: {
                "zorb-mod": {
                    words: {Zorbtable: "Zorbdesk", "Receiving stand": "Zorbstand"},
                    buildings: {zorbhouse: {roof: "flat"}}
                }
            }
        },
        "theme/broken/theme.json": {theme: "broken", title: "Broken", api: 1, roles: {velvet: "#000000"}},
        "theme/twins/theme.json": {
            theme: "twins",
            title: "Twins",
            api: 1,
            words: {"Receiving barn": "Shed", "Wheel mill": "Shed"}
        },
        // on the look of a mod with an app
        "theme/night/theme.json": {theme: "night", title: "Night", api: 1, extends: "zorblook", roles: {oak: "#111111"}},
        "theme/later/theme.json": {theme: "later", title: "Later", api: 1, extends: "office", roles: {limewash: "#DDDDDD"}},
        "theme/clash/theme.json": {
            theme: "clash",
            title: "Clash",
            api: 1,
            extends: "office",
            words: {"Wheel mill": "Goods entry"}
        },
        "theme/runs/theme.json": {theme: "runs", title: "Runs", api: 1, words: {"Others: ${count}": "${count} ${ec.user.logoutUser()}"}}, // prettier-ignore
        "theme/astray/theme.json": {theme: "astray", title: "Astray", api: 1, buildings: {zorbhouse: {roof: "flat"}}},
        "theme/dyed/theme.json": {theme: "dyed", title: "Dyed", api: 1, buildings: {"*": {roofRole: "velvet"}}},
        "theme/lost/theme.json": {theme: "lost", title: "Lost", api: 1, extends: "gone"}
    }
})

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        const taken = three("Town").layout().houses.map(({app}) => app), // prettier-ignore
            listed = () => Array.from(screenTest().render("menuData/apps/AppList").jsonObject[0].subscreens, ({name}) => name)
        const staff = as(STAFF, listed)
        APP = listed().find(name => /^[a-z]+$/i.test(name) && ![...taken, ...staff, "maps", "village", "venue", "AppList"].includes(name)) // prettier-ignore
        ec.entity.makeValue("moqui.security.UserGroupMember").setAll({userGroupId: "THREE_WORLD_USERS", userId: STAFF_ID, fromDate: ec.user.nowTimestamp}).create() // prettier-ignore
    },
    cleanupSpec() {
        ec.artifactExecution.disableAuthz()
        forgetAll()
        ec.entity.find("moqui.security.UserGroupMember").condition({userGroupId: "THREE_WORLD_USERS", userId: STAFF_ID}).deleteAll() // prettier-ignore
        ec.cache.getCache("mr-three.mods").clear()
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

const FAULTS = [
    [{mod: "Yard"}, "mod: Yard is no id (small letters, digits and -)"],
    [{mod: "other"}, "mod: it is other, and its directory is one"],
    [{api: 2}, "api: it is written for 2, and here is 1"],
    [{world: undefined}, "world: a mod names the world it is for"],
    [{sourses: []}, "sourses: there is no such field"],
    [{static: "/elsewhere"}, "static: /elsewhere is not the name of files that its component mounts"],
    [{static: "/onestatic", client: ["../../secret.mjs"]}, "client: it is a list of four modules at the most, each a path below static that ends in .mjs"], // prettier-ignore
    [{static: "/onestatic", client: ["js/none.mjs"]}, "client: there is no js/none.mjs below static"],
    [{houses: [house("../barn")]}, "houses.id: ../barn is no id (small letters, digits and -)"],
    [{houses: [house("one"), house("two")]}, "houses: a mod has one house at the most, in a list"],
    [{sources: ["warehouse.door.picks"]}, "sources: it is a list of names, app.hud.what"],
    [{app: "yardApp", sources: ["warehouse.hud.scope"]}, "sources: a mod with an app reads those of its own app"],
    [{app: "yardApp", acts: {"projects.act.stopTimer": {title: "Stop"}}}, "acts.projects.act.stopTimer: an act of this mod is called yardapp.act.what"], // prettier-ignore
    [{app: "yardApp", acts: {"yardapp.act.saw": {title: "Saw", confirm: true}}}, "acts.yardapp.act.saw.confirm: there is no such field"], // prettier-ignore
    [
        {houses: [house("one", {build: {walls: "plank", roofRole: "velvet"}})]},
        "houses.build.roofRole: the palette has no role velvet"
    ],
    [{app: "yardApp", words: {cheer: {spaces: ["street"], seconds: 5}}}, "words.cheer.spaces: a mod with an app speaks in its own house alone"], // prettier-ignore
    [{words: {cheer: {spaces: ["street"], seconds: 1}}}, "words.cheer.seconds: it is a number from 2 to 3600"],
    [{words: {cheer: {spaces: ["street"], seconds: 5, crosses: true}}}, "words.cheer.crosses: there is no such field"],
    [{words: Object.fromEntries("abcdefghi".split("").map(word => [word, {spaces: ["street"], seconds: 5}]))}, "words: a mod has 8 at the most"], // prettier-ignore
    [{app: "yardApp", venues: true}, "venues: a mod with an app has none, as anybody may be called to a meeting there"],
    // what is somebody's already
    [{houses: [house("barn")]}, "houses.id: barn is the town's already"],
    [{houses: [house("fountain")]}, "houses.id: fountain is the town's already"],
    [{houses: [house("one", {title: "Wheel Mill"})]}, "houses.title: wheel mill is the town's already"],
    [{houses: [house("one", {emblem: "clock"})]}, "houses.emblem: clock is the town's already"],
    [{app: "Warehouse"}, "app: warehouse is the town's already"]
]
feature(
    "what is wrong with a mod is said of it alone, by the member of its file; the later of two of one name is left out, and the others are there",
    {
        when() {
            const {faultOf, clashOf} = three("ModCheck"),
                taken = {}
            for (const {id, title, emblem, app} of [...three("Town").layout().houses, {id: "fountain"}])
                for (const [kind, value] of Object.entries({id, title: title?.toLowerCase(), emblem, app: app?.toLowerCase()}))
                    if (value) (taken[`${WORLD} ${kind}`] ||= new Map()).set(value, "the town")
            const there = venues => ({hasMount: name => name === "onestatic", hasModule: (_, path) => path === "js/a.mjs", has: () => !!venues, roles: ["ironstone"]}) // prettier-ignore
            const said = FAULTS.map(([{venues, ...more}]) => {
                const mod = manifest("one", more)
                return faultOf(mod, "one", there(venues)) || clashOf(mod, taken)
            })
            forgetAll()
            const found = look(
                give("first", {"good-mod": {"mod.json": manifest("good-mod")}, "bad-mod": {"mod.json": '{"mod": "bad-mod",'}, "far-mod": {"mod.json": manifest("far-mod", {world: "elsewhere"})}, notes: {"README.md": "None"}}), // prettier-ignore
                give("second", {"good-mod": {"mod.json": manifest("good-mod")}, "last-mod": {"mod.json": manifest("last-mod")}})
            )
            const on = three("Mods").enabled(WORLD).length,
                {houses} = three("Town").layout()
            // what an app says in a room comes with its mod; this one is a file, as a script is read from no other place
            look({component: "mr-three", root: "component://mr-three/test/mods"})
            const sources = service("RoomSources"),
                wordsOf = () => Object.keys(sources.ofApp("wordsApp").words),
                readings = [wordsOf()]
            turn("words-mod")
            readings.push(wordsOf(), three("Room").sentenceOf("wordsApp", {key: "open", kind: "stack", state: "ok", value: 2}))
            turn("words-mod", false)
            readings.push(wordsOf())
            // a script that cannot be run is one of its mod alone: the settings of the town, which read every house, are there, and it is named
            const broken = [turn("broken-mod"), sources.ofApp("brokenApp").words, sources.keysOf(["brokenapp.room.open"])],
                {normals, piles} = call("StreetServices.get#Normals")
            broken.push(!!normals && piles.length > 5, Array.from(call("ModServices.get#Mods").problems, ({modId, fault}) => `${modId} ${fault}`).filter(text => /broken/.test(text)).join()) // prettier-ignore
            // one that fails only as it says what it read costs its own reading in a room of the town, and is named by the source
            const alone = Array.from(call("SpaceServices.get#SpaceState", {room: "postloft"}).readings, ({key}) => key)
            turn("guest-mod")
            const beside = call("SpaceServices.get#SpaceState", {room: "postloft"}),
                guest = {
                    listed: three("Room").fileOf(menusOf(["Comms", "exampleYard"]), "postloft").json.guests,
                    alone,
                    beside: beside.readings ? Array.from(beside.readings, ({key}) => key) : beside,
                    faults: Array.from(call("ModServices.get#Mods").problems, ({modId, fault}) => `${modId} ${fault}`).filter(text => /guest/.test(text)), // prettier-ignore
                    strange: [{words: {open: "Open"}}, {words: {open: ["Open", 5]}}, {characters: {joe: {pages: "Home"}}}, {characters: {joe: {pages: null}}}, {characters: {joe: {pages: ["Home"], text: "I am Joe."}}, words: {open: ["Open", () => ""]}}].map(sources.faultIn) // prettier-ignore
                }
            return {
                said,
                readings,
                broken,
                guest,
                good: faultOf(manifest("one", {static: "/onestatic", client: ["js/a.mjs"]}), "one", there()),
                found: found.mods.map(({id, component}) => `${component}/${id}`),
                left: found.problems.map(({id, component, fault}) => [`${component}/${id}`, fault.slice(0, 40)]),
                on,
                houses: houses.length
            }
        },
        then({said, readings, broken, guest, good, found, left, on, houses}) {
            assert.deepEqual(said, FAULTS.map(([, fault]) => fault)) // prettier-ignore
            assert.deepEqual(readings, [[], ["open"], "2 pieces are open", []])
            assert.deepEqual(broken.slice(0, 4), [{}, {}, [], true])
            assert.deepEqual(guest.listed, ["exampleYard"])
            assert.ok(guest.alone.length)
            assert.deepEqual(guest.beside, guest.alone)
            assert.deepEqual(guest.faults, ["guest-mod rooms/exampleyard.js#exampleyard.room.open: nothing is said here"])
            const strange = ["words.open: it is no list of a name and sentences", "characters.joe: it is {text, pages: [name]}"]
            assert.deepEqual(guest.strange, [strange[0], strange[0], strange[1], strange[1], null])
            assert.match(broken[4], /^broken-mod rooms\/brokenapp\.js: .*nothing here runs/)
            good == null
            assert.deepEqual(found, ["first/far-mod", "first/good-mod", "second/last-mod"])
            assert.deepEqual(left, [["first/bad-mod", "mod.json cannot be read: " + left[0][1].slice(25)], ["second/good-mod", "mod: good-mod is good-mod's already"]]) // prettier-ignore
            // none is on by itself
            on == 0
            houses == 23
        }
    }
)

feature(
    "only an administrator turns a mod on; its house keeps its lot whatever comes and goes, and where none is left that is said",
    {
        given() {
            forgetAll()
            const word = {spaces: ["street"], seconds: 5},
                words = Object.fromEntries("abcdefgh".split("").map(name => [name, word]))
            look(
                give("lots", {
                    ...Object.fromEntries("abcdefg".split("").map(name => [`lot-${name}`, {"mod.json": manifest(`lot-${name}`, {houses: [house(`h-${name}`)], ...(name < "f" ? {words} : {})})}])), // prettier-ignore
                    // its look calls a house as that of another mod is called
                    "lot-b": {"mod.json": manifest("lot-b", {houses: [house("h-b")], words}), "theme/same/theme.json": {theme: "same", title: "Same", api: 1, words: {"Repair shed": "House h-c"}}}, // prettier-ignore
                    "needs-a": {"mod.json": manifest("needs-a", {requires: {mods: ["lot-a"]}, words: {}})},
                    "needs-more": {"mod.json": manifest("needs-more", {requires: {components: ["mr-nothing"]}, app: "BasicComms", houses: [house("h-more")]})}, // prettier-ignore
                    "says-more": {"mod.json": manifest("says-more", {words: {hello: word}})}
                })
            )
        },
        when() {
            const {merge, enabled} = three("Mods"),
                {layout} = three("Town"),
                onLots = () =>
                    Object.fromEntries(
                        layout()
                            .houses.slice(23)
                            .map(({id, number, at}) => [id, `${number} ${at}`])
                    ),
                refused = as(STAFF, () => {
                    try {
                        return turn("lot-a")
                    } catch (error) {
                        return error.message
                    }
                })
            const without = [turn("needs-a"), turn("needs-more"), turn("lot-a"), turn("needs-a"), turn("lot-b"), turn("lot-c")],
                first = onLots()
            turn("lot-a", false)
            const less = {houses: onLots(), on: enabled(WORLD).map(({id}) => id)}
            for (const name of "def") turn(`lot-${name}`)
            // six lots, one of them kept for the first though it is off
            const full = turn("lot-g"),
                tooMany = [turn("lot-a"), turn("says-more")]
            const again = onLots()
            turn("lot-a", false)
            const standing = call("ModServices.store#ModLot", {modId: "lot-b"})
            call("ModServices.store#ModLot", {modId: "lot-a"})
            turn("lot-g")
            const last = lots(),
                listOfMods = () => {
                    const {mods, problems} = call("ModServices.get#Mods")
                    return {gone: Array.from(mods).filter(({isGone}) => isGone).map(({modId, isAsked, lotId}) => [modId, isAsked, lotId]), faults: Array.from(problems, ({modId, fault}) => `${modId}: ${fault}`)} // prettier-ignore
                },
                row = (modId, values) => ec.entity.makeValue(SETTING).setAll({worldId: WORLD, modId, ...values}).createOrUpdate() // prettier-ignore
            const before = listOfMods().faults
            // two that got one lot, as two administrators could: one does not stand, which is said, and has another once it is turned on again
            row("lot-c", {lotId: last["lot-b"]})
            const faults = [before, listOfMods().faults]
            turn("lot-c", false)
            turn("lot-c")
            const apart = lots()["lot-c"]
            // of one that is not there any more there is what was said of it, to be taken back
            row("gone-mod", {enabled: "Y", lotId: last["lot-d"]})
            const gone = [listOfMods().gone],
                page = ask("SettingsMods").output
            gone.push(turn("gone-mod", false), call("ModServices.store#ModLot", {modId: "gone-mod"}), listOfMods().gone)
            // on without the page having been asked, as after a mod got more words: the forty-first is not there
            for (const modId of ["lot-a", "says-more"]) row(modId, {enabled: "Y"})
            return {
                refused,
                without,
                first,
                less,
                full,
                tooMany,
                again,
                standing,
                last,
                faults,
                apart,
                gone,
                page,
                words: Object.keys(three("Mods").words(WORLD, "street")).length,
                audited: Array.from(ec.entity.find("moqui.entity.EntityAuditLog").condition({changedEntityName: SETTING, pkPrimaryValue: WORLD}).list(), one => `${one.changedFieldName} ${one.changedByUserId}`), // prettier-ignore
                same: merge({json: {houses: []}, hash: "a"}, "elsewhere").hash
            }
        },
        then({
            refused,
            without,
            first,
            less,
            full,
            tooMany,
            again,
            standing,
            last,
            faults,
            apart,
            gone,
            page,
            words,
            audited,
            same
        }) {
            assert.match(refused, /is not authorized for the mods of the town/)
            assert.deepEqual(without, ["It needs other mods to be on: The lot-a", "It needs components that are not installed: mr-nothing", {}, {}, {}, {}]) // prettier-ignore
            // the first is in the district it asked for, and has the number of its lot
            assert.deepEqual(Object.keys(first), ["h-c", "h-a", "h-b"])
            assert.match(first["h-a"], /^28 /)
            const {"h-a": _, ...others} = first
            assert.deepEqual(less, {houses: others, on: ["lot-b", "lot-c"]})
            assert.match(full, /^No lot is left for its house\. They are kept for The lot-/)
            assert.deepEqual(tooMany, [
                {},
                "The mods that are on have 40 signals between them at the most: turn another one off first"
            ])
            for (const [id, place] of Object.entries(first)) assert.equal(again[id], place)
            standing == "Turn the mod off first: its house stands there"
            last["lot-g"] == "E"
            last["lot-a"] == null
            apart == last["lot-c"]
            assert.deepEqual(faults, [
                ["lot-b: theme/same/theme.json: words: Repair shed and House h-c are both called House h-c"],
                ["lot-c: Its house does not stand, as its lot is not there or another has it: turn the mod off and on again"]
            ])
            assert.deepEqual(gone, [[["gone-mod", true, last["lot-d"]]], {}, {}, []])
            assert.ok(page.includes("gone-mod") && page.includes("Not there, or something is wrong with it"))
            // what one that is off would need is said before it is turned on
            assert.ok(page.includes("It needs components that are not installed: mr-nothing"))
            assert.match(page, /for the app Comms, on a lot of the town/)
            words == 40
            audited.some(line => line.startsWith("enabled "))
            audited.some(line => line.startsWith("lotId "))
            same == "a"
        }
    }
)

/** The directory for who has these apps, without what waits, which takes long to read: the menus are all it asks of a page. */
const menusOf = apps => ({
    getMenuItems: () => apps.map(name => ({name, title: name})),
    getShellProviders: () => null,
    assetVersion: () => ""
})
/** The town as the page of who has these apps gets it. */
const townOf = apps => JSON.parse(JSON.stringify(three("Town").view(menusOf(apps))))
const listOf = (apps, find) => three("Directory").rows(menusOf(apps), [], find)
/** All that the village answers somebody of which a mod could be a part; more is for those whose answers are compared. */
function answers(apps, isWhole = true) {
    const get = (path, parameters, method) => {
            const {output, errorMessages} = ask(path, parameters, method)
            return output ?? Array.from(errorMessages).join()
        },
        house = "zorbhouse",
        state = {modId: "zorb-mod", scope: "user", key: "a"}
    return {
        town: isWhole ? get("Map/town") : JSON.stringify(townOf(apps)),
        directory: JSON.stringify(listOf(apps, {walk: "zorbwalk"})),
        // a house of the mod, and one of the town by what a look of the mod calls it
        search: listOf(apps, {text: "zorb"}).houses.map(({houseId}) => houseId),
        walks: JSON.stringify(three("Walks").view(menusOf(apps))),
        // for its books the page would load every screen of the app, and what stands there is held below
        room: isWhole ? get("Town/room", {house}) : JSON.stringify(three("Room").zonesOf(menusOf(apps), house)),
        act: get("act", {act: `${APP.toLowerCase()}.act.saw`, house, parameters: '{"pieceId": "1"}'}, "post"),
        looks: ["zorblook", "night"].map(themeId => call("ModServices.store#Look", {themeId})),
        street: JSON.stringify(call("PresenceServices.admit#Person", {place: "three/street"})),
        // what stands in the slot of a room of the town
        mill: three("Room").fileOf(menusOf(apps), "wheelmill").json.stations.map(({id}) => id).slice(-1), // prettier-ignore
        // and the specialist that a mod has there
        joe: three("Cast")
            .all(three("Town").told(menusOf(apps)))
            .filter(({at}) => at.character === "joe").length,
        // of a house whose own app is open to them
        east: JSON.stringify(three("Room").zonesOf(menusOf([...apps, "annexApp"]), "annexhouse")),
        place: JSON.stringify(call("PresenceServices.admit#Person", {place: "three/zorbhouse"})),
        ...(isWhole && {
            zones: get("Town/zones", {house}),
            state: get("Town/state", {house}),
            reading: get("Town/reading", {source: `${APP.toLowerCase()}.hud.open`}),
            settings: get("Settings"),
            mods: get("Town/mods"),
            meetings: get("Town/meetings"),
            knocks: [get("Town/knock", {house}, "post"), get("Town/knock", {house}, "post")],
            kept: [call("ModServices.get#ModState", state), call("ModServices.store#ModState", {...state, value: "1"})]
        })
    }
}
feature(
    "whoever has the app of a mod hidden from them gets of everything the same answer as without it, and no word of it; who has the app has it all",
    {
        given() {
            forgetAll()
            const roomId = "THREE_TEST_WEEKLY"
            ec.entity.makeValue("moqui.chat.ChatRoom").setAll({chatRoomId: roomId, roomTypeEnumId: "CrtPrivate", visibilityEnumId: "CrvMembers", roomName: "Weekly", lastEventSeq: 0}).create() // prettier-ignore
            ec.entity.makeValue("moqui.chat.ChatRoomMember").setAll({chatRoomId: roomId, userId: STAFF_ID, chatActorId: ec.service.sync().name("org.moqui.chat.ChatServices.get#LocalActors").parameters({userIdList: [STAFF_ID]}).disableAuthz().call().actorMap[STAFF_ID], roleEnumId: "CmrMember", joinedDate: ec.user.nowTimestamp}).create() // prettier-ignore
            // and one behind the door of a house that needs the yard
            ec.entity.makeValue("moqui.chat.ChatRoom").setAll({chatRoomId: "THREE_TEST_LEANS", roomTypeEnumId: "CrtPrivate", visibilityEnumId: "CrvMembers", roomName: "Others", lastEventSeq: 0}).create() // prettier-ignore
            ec.entity.makeValue(ROOM).setAll({worldRoomId: "THREE_TEST_LEANS", chatRoomId: "THREE_TEST_LEANS", placeId: "leanshouse"}).create() // prettier-ignore
            look(give("whole", yard()), give("whole2", plain()))
        },
        when() {
            turn("office-mod")
            // the town and a text of it in the look that calls the house otherwise, and on the look that stands on that of the yard
            const wearing = () =>
                    ["office", "night"].map(id => {
                        ec.user.setPreference("THREE_THEME", id)
                        three("Words").forget()
                        try {
                            return [JSON.stringify(townOf(["Warehouse"])), three("Words").say("Receiving stand", WORLD)]
                        } finally {
                            ec.user.setPreference("THREE_THEME", null)
                        }
                    }),
                asStaff = run => as(STAFF, run)
            // all with the shut doors hidden, by one change of the conf, as the menus are read again after each
            const hidden = withConf("three@locked-doors", "hide", () => {
                const plainly = asStaff(wearing),
                    before = asStaff(() => answers(["Warehouse"]))
                const wrong = [turn("zorb-mod"), turn("leans-mod"), turn("annex-mod")]
                // the door of its house leads to a meeting of theirs
                ec.entity
                    .makeValue(ROOM)
                    .setAll({worldRoomId: "THREE_TEST_WEEKLY", chatRoomId: "THREE_TEST_WEEKLY", placeId: "zorbhouse"})
                    .create()
                const own = JSON.stringify(asStaff(() => three("Meetings").mine()))
                ec.entity.find(ROOM).condition({worldRoomId: "THREE_TEST_WEEKLY"}).deleteAll()
                // with the look that calls the house otherwise, and with the choice of the look of the yard
                const worn = asStaff(wearing)
                const styled = asStaff(() => {
                    const data = worn[0][0]
                    ec.user.setPreference("THREE_THEME", "zorblook")
                    const other = townOf(["Warehouse"]).theme
                    ec.user.setPreference("THREE_THEME", null)
                    return {data, other}
                })
                return {before, wrong, after: asStaff(() => answers(["Warehouse"])), own, plainly, worn, styled}
            })
            const {told} = three("Town"),
            shut = as(STAFF, () => townOf(["Warehouse"]).houses.find(({id}) => id === "zorbhouse")),
            admin = as("john.doe", () => answers(["Warehouse", APP], false)),
            all = as("john.doe", () => ({doors: three("Meetings").doors(() => true).map(({house}) => house), cast: three("Cast").all().filter(({app}) => app === APP).length, there: told().isThere("zorbhouse"), venues: three("Town").venues().filter(({worldId}) => worldId === "leanshall").length})) // prettier-ignore
            return {...hidden, shut, admin, all}
        },
        then({before, wrong, after, own, plainly, worn, styled, shut, admin, all}) {
            assert.deepEqual(wrong, [{}, {}, {}])
            assert.deepEqual(worn, plainly)
            // a text of the town that the look has for the house of the yard as well stays the town's
            assert.deepEqual(worn.map(([, text]) => text), ["Receiving stand", "Receiving stand"]) // prettier-ignore
            const differ = Object.keys(before).filter(name => JSON.stringify(after[name]) !== JSON.stringify(before[name]))
            assert.deepEqual(differ, [])
            // but for the house that was asked for
            const said = JSON.stringify([after, own, styled]).replace(
                /"(?:house|room)\\*" ?: ?\\*"zorbhouse|house=zorbhouse/g,
                ""
            )
            assert.equal(/.{0,60}(?:zorb|leans|annex).{0,40}/i.exec(said)?.[0], undefined)
            own.includes("Weekly")
            styled.data.includes("Goods entry")
            styled.other == null
            // where the installation shows what is shut, the house is one of these
            shut.door == "shuttered"
            const {houses, mods, layout, otherApps, theme} = JSON.parse(admin.town)
            houses.find(({id}) => id === "zorbhouse").path == APP
            assert.deepEqual(
                mods.map(({id, words}) => [id, words]),
                [
                    ["leans-mod", ["hey"]],
                    ["zorb-mod", ["cheer"]],
                    ["office-mod", ["hello"]]
                ]
            )
            layout.lots.length == 4
            assert.deepEqual([before.mill, admin.mill], [["shelf"], ["bench"]])
            !otherApps.some(({path}) => path === APP)
            theme == null
            admin.directory.includes("Zorbsaying")
            assert.deepEqual(admin.search.sort(), ["barn", "zorbhouse"])
            JSON.parse(admin.directory).guided.find(({id}) => id === "zorbwalk").stops[1].say == "Zorbsaying."
            // a stop at what is not there is none
            assert.deepEqual(
                JSON.parse(admin.walks)
                    .find(({id}) => id === "office-tour")
                    .stops.map(({say}) => say),
                ["One.", "Zorbstop."]
            )
            assert.deepEqual(
                JSON.parse(admin.room).zones.map(({id, enters}) => [id, enters]),
                [
                    ["back", true],
                    ["front", true]
                ]
            )
            assert.deepEqual([after.east, JSON.parse(admin.east).zones.length], ["null", 1])
            assert.deepEqual([after.joe, admin.joe], [1, 0])
            assert.ok(all.doors.includes("leanshouse"))
            admin.act != after.act
            const place = JSON.parse(admin.place)
            place.admitted == true
            assert.deepEqual(place.says["mod.zorb-mod.cheer"], {text: true, seconds: 5})
            !("mod.office-mod.hello" in place.says)
            assert.deepEqual(admin.looks, [{}, {}])
            assert.ok("mod.leans-mod.hey" in JSON.parse(admin.street).says)
            all.venues == 0
            // one of the two stands at a place of the village's own, and is left out
            assert.deepEqual([all.cast, all.there], [1, true])
        },
        cleanup() {
            for (const id of ["THREE_TEST_WEEKLY", "THREE_TEST_LEANS"]) {
                ec.entity.find(ROOM).condition({worldRoomId: id}).deleteAll()
                ec.entity.find("moqui.chat.ChatRoomMember").condition({chatRoomId: id}).deleteAll()
                ec.entity.find("moqui.chat.ChatRoom").condition({chatRoomId: id}).deleteAll()
            }
            for (const name of ["THREE_THEME", "THREE_MODS"]) ec.user.setPreference(name, null)
        }
    }
)

feature(
    "a person turns off what a mod says and shows, not where its house stands; an administrator turns off all of it, for the server too",
    {
        given() {
            forgetAll()
            // it is only looked for: no script can be read from here
            put(`whole/mod/zorb-mod/rooms/${APP.toLowerCase()}.js`, ";({})")
            look(give("whole", yard()), give("whole2", plain()))
            turn("zorb-mod")
            turn("office-mod")
        },
        when() {
            const of = () => {
                const mods = three("Mods"),
                    town = townOf([APP])
                return {
                    mods: Array.from(town.mods, ({id}) => id),
                    house: town.houses.some(({id}) => id === "zorbhouse"),
                    walks: three("Walks")
                        .view(menusOf([APP]))
                        .map(({id}) => id)
                        .filter(id => /zorb|office/.test(id)),
                    words: [...Object.keys(mods.words(WORLD, "zorbhouse")), ...Object.keys(mods.words(WORLD, "street"))],
                    sources: mods.sources(WORLD).length,
                    acts: Object.keys(mods.acts(WORLD)).length,
                    room: !!mods.locate("room", "zorbhouse", WORLD),
                    readings: !!mods.locate("app", APP.toLowerCase(), WORLD),
                    cast: three("Cast").all().length,
                    in: call("PresenceServices.admit#Person", {place: "three/zorbhouse"}).admitted,
                    // in a room that others may be in, for who may know of the mod and for who may not
                    guest: [false, true].map(isHidden => mods.patched("barn", {json: HALL}, WORLD, () => isHidden).json.stations.length), // prettier-ignore
                    patched: three("Town").room("zorbhouse")?.json.stations.length ?? 0
                }
            }
            const all = of()
            ask("Settings/saveLook", {townMods: ["office-mod", "no-mod"]}, "post")
            const own = of()
            ask("Settings/saveLook", {townMods: ["office-mod", "zorb-mod"]}, "post")
            turn("office-mod", false)
            const one = of()
            turn("zorb-mod", false)
            return {all, own, one, none: of()}
        },
        then({all, own, one, none}) {
            assert.deepEqual(all, {mods: ["zorb-mod", "office-mod"], house: true, walks: ["zorbwalk", "office-tour"], words: ["mod.zorb-mod.cheer", "mod.office-mod.hello"], sources: 1, acts: 1, room: true, readings: true, cast: 8, in: true, guest: [2, 1], patched: 2}) // prettier-ignore
            assert.deepEqual(own, {
                ...all,
                mods: ["office-mod"],
                walks: ["office-tour"],
                words: ["mod.office-mod.hello"],
                sources: 0
            })
            assert.deepEqual(one, {...all, mods: ["zorb-mod"], walks: ["zorbwalk"], words: ["mod.zorb-mod.cheer"], patched: 1})
            assert.deepEqual(none, {mods: [], house: false, walks: [], words: [], sources: 0, acts: 0, room: false, readings: false, cast: 7, in: false, guest: [1, 1], patched: 0}) // prettier-ignore
        },
        cleanup() {
            ec.user.setPreference("THREE_MODS", null)
        }
    }
)

feature("what a mod keeps is for its person, for who has the app or for all, as the server knows them, and is small", {
    given() {
        forgetAll()
        look(give("whole", yard()), give("whole2", plain()))
        turn("zorb-mod")
        turn("office-mod")
    },
    when() {
        const get = (modId, scope, space) => call("ModServices.get#ModState", {modId, scope, space}).values,
            set = (modId, scope, key, value, space) => call("ModServices.store#ModState", {modId, scope, space, key, value}),
            house = ["space", "zorbhouse"]
        const admin = [
            set("zorb-mod", "user", "a", '{"b": 1}'),
            set("zorb-mod", house[0], "a", "2", house[1]),
            set("zorb-mod", "space", "a", "2", "barn"),
            set("office-mod", "space", "a", "2", "zorbhouse"),
            // where a script names no house it is that of its mod, wherever the person is
            set("zorb-mod", "space", "a", "3"),
            set("office-mod", "space", "a", "3"),
            set("office-mod", "world", "a", '"all"'),
            set("office-mod", "user", "../a", "1"),
            set("office-mod", "user", "a", "{"),
            set("office-mod", "user", "a", JSON.stringify("x".repeat(4000)))
        ]
        const staff = as(STAFF, () => ({
            set: [set("office-mod", "user", "a", "3"), set("office-mod", "world", "a", '"mine"'), set("zorb-mod", "user", "a", "1"), set("zorb-mod", house[0], "a", "1", house[1]), set("zorb-mod", "space", "a", "1")], // prettier-ignore
            // the app is shuttered to them, so they know of the mod, and what is kept for who has the app is not theirs
            get: [get("office-mod", "user"), get("office-mod", "world"), get("zorb-mod", "user"), get("zorb-mod", ...house), get("zorb-mod", "space"), get("none-mod", "user")] // prettier-ignore
        }))
        const values = {worldId: WORLD, modId: "office-mod", scopeEnumId: "WmsUser", scopeId: ec.user.userId, stateValue: "1"}
        for (let at = 0; at < 50; at++)
            ec.entity
                .makeValue(STATE)
                .setAll({...values, stateKey: `k${at}`})
                .create()
        const full = [set("office-mod", "user", "more", "1"), set("office-mod", "user", "k1", "2"), set("office-mod", "user", "k2", null)] // prettier-ignore
        turn("office-mod", false)
        return {
            admin,
            staff,
            full,
            mine: [get("zorb-mod", "user"), get("zorb-mod", ...house), get("office-mod", "user")],
            off: set("office-mod", "user", "a", "1")
        }
    },
    then({admin, staff, full, mine, off}) {
        const no = "That cannot be kept"
        assert.deepEqual(admin, [{}, {}, no, no, {}, no, {}, "A key is letters, digits, points and dashes, 40 at the most", "A value is given as JSON", "That is longer than 4000 characters"]) // prettier-ignore
        assert.deepEqual(staff, {set: [{}, no, {}, no, no], get: [{a: 3}, {a: "all"}, {a: 1}, {}, {}, {}]})
        assert.deepEqual(full, ["The mod keeps 50 values there already, which is all it may", {}, {}])
        assert.deepEqual(mine, [{a: {b: 1}}, {a: 3}, {}])
        off == no
    }
})

feature(
    "each person has the town in their look, whose names the directory finds for everybody; what is wrong with a look is said of it",
    {
        given() {
            forgetAll()
            look(give("whole2", plain()))
            turn("office-mod")
        },
        when() {
            const barnOf = () => {
                    const {houses, theme} = townOf(["Warehouse"])
                    return {barn: houses.find(({id}) => id === "barn").title, theme}
                },
                set = (name, value) =>
                    call("ModServices.store#LookSetting", {modId: "office-mod", themeId: "office", name, value})
            const built = barnOf(),
                found = listOf(["Warehouse"], {text: "goods ENTRY"}).houses.map(({houseId}) => houseId),
                byConf = withConf("three@default-theme", "office", () => barnOf().barn),
                said = [set("accent", "red"), set("accent", "#445566"), set("floors", "12"), set("none", "1")],
                chosen = [
                    call("ModServices.store#Look", {themeId: "broken"}),
                    call("ModServices.store#Look", {themeId: "office"})
                ],
                mine = barnOf(),
                // what is kept of a look is kept for a request, and all of this is one
                forgotten = three("Words").forget(),
                room = three("Room").view(menusOf(["Warehouse"]), "barn").title,
                page = ask("SettingsMods").output,
                theirs = as(STAFF, () => ({...barnOf(), page: ask("SettingsMods").errorMessages.join()}))
            const torn = turn("torn-mod"),
                {problems} = call("ModServices.get#Mods"),
                // its own words for a sentence, with the number in its place
                filled = three("Words").fill("and ${count} more", {count: 3}, WORLD),
                // a key of the town's own is the word before its ##, for the look and for who reads it
                keyed = ["Gate##Town", "Square##Town", "Stop##TownPath"].map(text => three("Words").say(text, WORLD)),
                stands = three("Cast")
                    .all()
                    .some(({at}) => at.character === "joe")
            call("ModServices.store#Look", {themeId: "later"})
            const below = barnOf().theme.data
            // what is saved is what was chosen: nothing for a look that is not offered now, and the installation's for who takes that
            const preference = () => ec.user.getPreference("THREE_THEME") || "",
                save = townLook => (ask("Settings/saveLook", {townLook, townMods: ["office-mod"]}, "post"), preference()),
                kept = [save(""), save("_installation"), save("office")]
            // the form has what they chose, not what comes of it: a look that is gone is no other one, and a mod that waits for one which they do without
            // is not turned off
            const valueOf = (output, name) => JSON.parse(/"value":("(?:[^"\\]|\\.)*")\}\}/.exec(output.split(`"id":"TownLook.${name}"`)[1] || "")?.[1] || "null"), // prettier-ignore
                form = (look, off) => {
                    ec.user.setPreference("THREE_THEME", look)
                    ec.user.setPreference("THREE_MODS", off)
                    const {output} = ask("Settings")
                    return ["townLook", "townMods"].map(name => valueOf(output, name))
                },
                besides = turn("beside-mod"),
                forms = [form(null, null)[0], form("gone-look", null)[0], form("office", null)[0], form(null, "office-mod")[1]]
            ec.user.setPreference("THREE_MODS", null)
            turn("office-mod", false)
            return {torn, besides, forms, built, found, byConf, said, chosen, mine, theirs, room, page, problems: Array.from(problems, ({fault}) => fault), off: barnOf(), filled, keyed, stands, below, kept} // prettier-ignore
        },
        then({
            torn,
            besides,
            forms,
            built,
            found,
            byConf,
            said,
            chosen,
            mine,
            theirs,
            room,
            page,
            problems,
            off,
            filled,
            keyed,
            stands,
            below,
            kept
        }) {
            assert.deepEqual(built, {barn: "Receiving barn", theme: null})
            assert.deepEqual(found, ["barn"])
            byConf == "Goods entry"
            assert.deepEqual(said, ["Give a color as #RRGGBB", {}, "Give a number that it may be", "That is no setting of a look that is on"]) // prettier-ignore
            assert.deepEqual(chosen, ["Choose a look that is there", {}])
            mine.barn == "Goods entry"
            const {id, data, modules} = mine.theme
            id == "office"
            assert.deepEqual(data.roles, {limewash: "#EEEEEE", doorBlue: "#445566"})
            assert.deepEqual(data.settings, {accent: "#445566", floors: 2})
            // no page reads its words, which could tell what else is installed: the server says them
            assert.deepEqual([data.mods, data.words, data.buildings], [undefined, undefined, {repair: {roof: "hip"}}])
            assert.deepEqual(torn, {})
            assert.deepEqual(modules, {})
            theirs.barn == "Receiving barn"
            assert.match(theirs.page, /is not authorized for/)
            room == "Goods entry"
            // what it adds is said, and what is wrong with a file of it
            for (const text of [
                "A guided walk",
                "10 looks to choose from",
                "A signal between the pages of who is there",
                "Office: accent"
            ])
                assert.ok(page.includes(text), text)
            assert.deepEqual(problems.map(text => text.replace(/(tornhouse\.json: cannot be read): .*/, "$1")).sort(), [
                "patch/zorbhouse.json: there is no house zorbhouse",
                "theme/astray/theme.json: buildings.zorbhouse: it is no house of the town's own; of a mod's it stands in mods",
                "theme/broken/theme.json: roles.velvet: the palette has no such role",
                "theme/clash/theme.json: words: Receiving barn and Wheel mill are both called Goods entry",
                "theme/dyed/theme.json: buildings: the palette has no role velvet",
                "theme/lost/theme.json: extends: gone is not there, or stands on too many others",
                "theme/night/theme.json: extends: zorblook is not there, or stands on too many others",
                'theme/runs/theme.json: words: "Others: ${count}" has only the places of its own text, such as ${count}',
                "theme/twins/theme.json: words: Receiving barn and Wheel mill are both called Shed",
                "world/tornhouse.json: cannot be read"
            ])
            assert.deepEqual(off, built)
            assert.deepEqual(keyed, ["Zorbgate", "Square", "Stop"])
            filled == "plus 3"
            stands == true
            assert.deepEqual([below.settings, below.roles], [{accent: "#445566", floors: 2}, {limewash: "#DDDDDD", doorBlue: "#445566"}]) // prettier-ignore
            assert.deepEqual([besides, ...forms], [{}, "_installation", "", "office", '["beside-mod"]'])
            assert.deepEqual(kept, ["later", "", "office"])
        },
        cleanup() {
            ec.user.setPreference("THREE_THEME", null)
        }
    }
)

feature(
    "the mods of the components that are here stand, and a source of theirs is one that a screen guards: the framework takes no other",
    {
        when() {
            forgetAll()
            // a component of another suite may not be loaded, so what is said is of those that are
            const {mods, problems} = three("Mods").look(),
                taken = ec.service.sync().name("org.moqui.ui.ShellServices.get#Providers").parameters({hook: "world-source"}).call().providerList, // prettier-ignore
                sources = mods.flatMap(({manifest}) => manifest.sources || []),
                read = source => call("ModServices.get#Reading", {source}).reading
            const turned = mods.map(({id}) => turn(id)),
                {houses, mods: told} = ask("Map/town").jsonObject,
                homes = mods.flatMap(({manifest}) => (manifest.houses || []).map(({id}) => id))
            const stand = homes.map(house => [houses.find(({id}) => id === house)?.door, three("Room").zonesOf(menusOf(mods.map(({manifest}) => manifest.app)), house)?.zones.length > 0]), // prettier-ignore
                readings = sources.map(source => read(source)?.readings?.[0]?.state)
            // one that a mod names and no app has with a screen, as it was left out or never there
            look(give("whole", yard()))
            turn("zorb-mod")
            return {
                problems: Array.from(problems),
                turned,
                unguarded: sources.filter(source => !Array.from(taken).some(({sourceId}) => sourceId === source)),
                told: told.length === mods.length,
                stand,
                readings,
                lost: read(`${APP.toLowerCase()}.hud.open`)
            }
        },
        then({problems, turned, unguarded, told, stand, readings, lost}) {
            assert.deepEqual(problems, [])
            assert.deepEqual(turned, turned.map(() => ({}))) // prettier-ignore
            assert.deepEqual(unguarded, [])
            told == true
            assert.deepEqual(stand, stand.map(() => ["open", true])) // prettier-ignore
            assert.ok(
                readings.every(state => ["ok", "zero"].includes(state)),
                readings.join()
            )
            lost == null
        }
    }
)

feature("a patch stays in its slot, of the app of its mod, with its readings beside those of the room", {
    when() {
        const {patchFault, laid} = three("ModPatch"),
            patch = (more = {}) => ({slot: "east", app: "yardApp", stations: [BENCH], ...more}),
            of = (more, before) => patchFault(patch(more), HALL, {app: "yardApp", before})
        return {
            faults: [
                of(),
                of({slot: "west"}),
                of({app: "Warehouse"}),
                of({stations: [{...BENCH, id: "desk"}]}),
                of({stations: [{...BENCH, at: [2.5, 1]}]}),
                of({stations: [{...BENCH, acts: ["x"]}]}),
                of({stations: [{...BENCH, id: "other"}]}, [{patch: patch()}]),
                of({decorations: [{id: "sling", station: "desk"}]}),
                of({characters: [{id: "rule", title: "Rule", at: [1, 0, 9]}]})
            ],
            room: laid(HALL, [{app: "yardApp", patch: patch({decorations: [{id: "planks", station: "bench", reading: "open"}]})}])
        }
    },
    then({faults, room}) {
        assert.deepEqual(faults, [
            null,
            "slot: the room has none that is called west",
            "app: it is that of the mod, yardApp",
            "stations: desk is there already",
            "stations.bench: it stands outside the slot east",
            "stations.bench.acts: there is no such field",
            "stations.other: it stands in another",
            "decorations.sling: it lies on no station of the patch",
            "characters.rule: it stands outside the slot east"
        ])
        assert.deepEqual(room.stations[1], {...BENCH, at: [13, 3], zone: "back", app: "yardApp"})
        room.decorations[0].reading == "yardapp.open"
        assert.deepEqual(room.guests, ["yardApp"])
    }
})

feature("without a mod everything is the village's own, and nothing is asked of one without its world", {
    when() {
        forgetAll()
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
