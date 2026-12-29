// Who else is in the village, without a server and with nothing drawn: how somebody looks (js/pure/figures.mjs), who is known by what the
// server says and what is said and offered of them, where those in one spot stand and where their names go in the window (js/pure/people.mjs), and
// the arrays of a crowd (js/pure/crowd.mjs). That they are drawn within the limits is TownPictures' and RoomPictures', the page with them
// VillageRooms'.
const AT = "/files/component/mr-three/screen/threestatic/"
let page
spec({
    server: false,
    timeout: 30,
    setupSpec() {
        page = browser.newPage({settleAfterAction: false})
        page.setContent("<!doctype html><html><body></body></html>")
        page.evaluate(async at => {
            const [figures, people, {uvAt, COLUMNS, ROLES}, choices] = await Promise.all([
                import(at + "js/pure/figures.mjs"),
                import(at + "js/pure/people.mjs"),
                import(at + "js/pure/palette.mjs"),
                fetch(at + "kits/figures.json").then(answer => answer.json())
            ])
            const idsOf = look => Object.fromEntries(Object.entries(look).map(([part, {id}]) => [part, id]))
            Object.assign(window, {figures, people, uvAt, COLUMNS, ROLES, choices, idsOf})
            // a word of the language as it is written, with its values
            window.t = (text, values) => text.replace(/##\w+$/, "").replace(/\{(\w+)\}/g, (_, name) => values[name])
            window.known = () => {
                const all = new people.People()
                all.hear({type: "joined", place: "three/counting", me: "ME", shown: true, people: [
                    {id: "a", name: "Ann Baker", figure: {hat: "cap"}, status: "busy", userId: "ANN"},
                    {id: "b", name: null, figure: null, status: "available"},
                    {id: "ME", name: "Myself"}
                ]}, 0) // prettier-ignore
                all.hear({type: "snap", place: "three/counting", at: [["a", 0, 0, 0, 0], ["b", 0, 0, 0, 0], ["ME", 0, 0, 0, 0], ["x", 0, 0, 0, 0]], veiled: [["v", 0, 0, 0]], more: 3}, 0) // prettier-ignore
                return all
            }
        }, AT)
    }
})

feature(
    "how somebody looks, what they are called and where, what is told of them; and nobody behind the glass is a person: no name, no look, nothing to choose",
    {
        when() {
            return {looks: page.evaluate(looks), seen: page.evaluate(others), reckoned: page.evaluate(reckon, AT)}
        },
        // a look is what was chosen, else it comes of the id of the visit alone, and a name is over the nearest, never over a door, a stop or another
        then({
            looks: {names, faults, first, chosen, same, chance, kinds, bare, painted, hands, seated, waves},
            seen,
            reckoned: {spots, bodies, heard, crowd}
        }) {
            const {over, shown, clash, inside, few, kept, moved, before} = names
            over == 100
            assert.deepEqual(shown, ["far", "near", "door", "edge"])
            // beside the head and clear of the door, on a line over it where there is no room for that, and over the door for who is asked for
            assert.deepEqual(before, [
                [265, 123, 0],
                [200, 53, 57],
                [200, 110, 0]
            ])
            !clash
            inside
            assert.deepEqual(few, ["p1", "p4"])
            assert.deepEqual(kept, ["a"])
            assert.deepEqual(moved, [[200, 172.5], null])
            assert.deepEqual(faults, [])
            assert.deepEqual(first, {body: "tunic", coat: "blue", skin: "tone1", hair: "dark", hat: "none", cloak: "none"})
            assert.deepEqual(chosen, {body: "coat", coat: "red", skin: "tone1", hair: "dark", hat: "none", cloak: "none"})
            same
            assert.deepEqual(chance, [true, true])
            kinds > 150
            bare > 80 && bare < 150
            assert.deepEqual(painted, [true, true, true])
            assert.deepEqual(hands, [[9.8, 0.36, 20], [9.8, 0.86, 20.5], [9.3, 0.86, 20]]) // prettier-ignore
            assert.deepEqual([seated, waves], [[true, true], [false, true]]) // prettier-ignore
            // who may not be written to or called is not offered so; and who stands in another's spot is drawn beside them
            assert.deepEqual(spots, {apartBy: true, free: true, moved: "p0 p1 p10 p11 p2 p3 p4 p5 p6 p7 p8 p9", first: "b", again: true, full: {}}) // prettier-ignore
            assert.deepEqual(bodies, ["2,1", "2,1", "5,2", "0,0", "0,0"])
            assert.deepEqual(heard, [
                "0 aside Ann waves",
                "1 first Bo waves to you",
                "4 aside Cy points at the mill",
                "6 first Ed points at 6000",
                "16 aside Di waves",
                "17 first The bell rings",
                "22 first Bo waves to you",
                "27 first The bell rings"
            ])
            assert.deepEqual(crowd, {cost: [true, true], reach: [true, true, true, true], ends: true, lit: true})
            assert.deepEqual(seen, {
                people: [
                    ["a", "Ann Baker", {hat: "cap"}, "busy", "ANN"],
                    ["b", "", {}, "available", ""]
                ],
                veiled: ["v"],
                count: "5 other people are here. Somebody is behind the glass",
                behind: [null, []],
                offers: [
                    ["wave", "follow", "chat", "call"],
                    ["wave", "follow"]
                ],
                named: "Someone",
                says: [
                    ["said", "Ann Baker waves to you"],
                    ["said", "Ann Baker points at Payables desk"],
                    ["said", "The bell rings at the counter"],
                    ["said", "Somebody knocks"],
                    ["", ""],
                    ["", ""]
                ],
                signs: [
                    ["point", "a"],
                    ["bell", ""]
                ],
                later: [0, ["bell"]],
                elsewhere: ["", 2],
                changed: [["Bo", "away"]],
                gone: [0, 0, ""],
                // who is there in two tabs is told apart, and the person's own other tab is none of the other people
                tabs: {
                    names: ["Ann Baker · 9b7e", "Your tab a3f2", "Bo"],
                    count: "2 other people are here. You are here in another tab too, and this one is c0de",
                    offers: ["wave", "follow"],
                    says: "Your tab a3f2 waves to you"
                }
            })
        }
    }
)

/** How somebody looks and moves, and where the names go in the window. */
function looks() {
    const {lookOf, keyOf, repainted, poseOf, putPart, PARTS, CROWD, PLAINER, WORN} = figures,
        first = lookOf(choices, {}),
        chosen = lookOf(choices, {body: "coat", coat: "red", hat: "crown", name: "Ann Baker"}, "visit-1"),
        visits = Array.from({length: 200}, (_, at) => lookOf(choices, {}, "visit-" + at))
    const faults = []
    // each color stands for a role there is, and each body is painted with roles of its own for these
    for (const part of PARTS)
        for (const {id, paint, takes} of choices[part]) {
            if (!/^[a-z][a-z0-9]{0,15}$/.test(id)) faults.push(part + " " + id)
            if ((paint && !ROLES.includes(paint[0])) || Object.values(takes || {}).some(role => !ROLES.includes(role))) faults.push(`${part} ${id}: no such role`) // prettier-ignore
        }
    // what each body has on its head is there far off and farther, and no hat goes over a hood
    for (const {id, hair} of choices.body) {
        const {hat} = lookOf(choices, {body: id, hat: "cap"})
        if (!Object.keys(WORN[hair] || {none: ""}).every(part => CROWD[part] && PLAINER[part]))
            faults.push(`body ${id}: no ${hair}`)
        if ((hat.id === "none") !== (hair === "hood")) faults.push(`body ${id} with a cap wears ${hat.id}`)
    }
    const [blue, brass] = [uvAt("clothBlue", 5), uvAt("brass", 2)],
        painted = repainted([...blue, ...brass], {...first, coat: choices.coat.find(({id}) => id === "red")})
    // a hand that hangs from the shoulder goes forward with a turn to the front, at their right, who look south
    const hand = (tip, side) => {
        const m = putPart([], 0, {x: 10, z: 20, heading: 0}, [-0.2, 0.86, 0], tip, side)
        return [0, 1, 2].map(axis => +(m[12 + axis] - 0.5 * m[4 + axis]).toFixed(2))
    }
    // their names in the window
    const {arrangePeople} = people,
        size = {width: 400, height: 300},
        item = (id, x, y, far, more) => ({id, x, y, width: 80, height: 22, far, isBefore: true, ...more}),
        door = {x: 180, y: 60, width: 40, height: 60},
        items = [
            item("far", 105, 150, 30),
            item("near", 100, 150, 9),
            // before a door, which is wider than the head
            item("door", 200, 110, 12, {metre: 33}),
            item("hidden", 300, 200, 5, {isBefore: false}),
            item("edge", 379, 200, 8)
        ],
        taken = [door, {x: 0, y: 250, width: 400, height: 50}],
        now = arrangePeople(items, size, {taken}),
        roomOf = ({x, y}) => ({x: x - 40, y: y - 22, width: 80, height: 22}),
        meets = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height,
        rooms = Object.values(now).filter(Boolean).map(roomOf)
    // four in a row at the same spot, of whom two may have a name: the nearest, and the one that is asked for
    const crowd = [1, 2, 3, 4].map(far => item("p" + far, 200, 200, far, {isAsked: far === 4})),
        few = arrangePeople(crowd, size, {most: 2})
    // moved from over its head a name would be nearer to the head of one who has none: it is left out
    const shut = [{x: 160, y: 177, width: 80, height: 23}],
        beside = heads => arrangePeople([item("a", 200, 200, 5)], size, {taken: shut, heads}).a
    const atDoor = (more, others = []) => arrangePeople([item("door", 200, 110, 12, {metre: 33, ...more})], size, {taken: [{...door, isDoor: true}, ...others]}).door // prettier-ignore
    const names = {
                before: [atDoor(), atDoor({}, [{x: 0, y: 110, width: 180, height: 80}, {x: 220, y: 110, width: 180, height: 80}]), atDoor({isAsked: true})].map(spot => spot && [spot.x, spot.y, spot.stem].map(Math.round)),
                moved: [beside(undefined), beside([{id: "a", x: 200, y: 200}, {id: "b", x: 204, y: 176}])].map(spot => spot && [spot.x, spot.y]),
                over: now.near.x,
                shown: Object.keys(now).filter(id => now[id]),
                clash: rooms.some((room, at) => [...taken, ...rooms.slice(at + 1)].some(other => meets(room, other))),
                inside: rooms.every(({x, y, width, height}) => x >= 0 && y >= 0 && x + width <= 400 && y + height <= 300),
                few: Object.keys(few).filter(id => few[id]),
                // who has a name keeps it while another comes a little nearer
                kept: Object.entries(arrangePeople([item("a", 200, 200, 10), item("b", 200, 202, 9)], size, {most: 1, was: {a: {at: 0}}})).filter(([, spot]) => spot).map(([id]) => id)
            } // prettier-ignore
    return {
                names,
                faults,
                first: idsOf(first),
                chosen: idsOf(chosen),
                // one who is known by nothing but the visit: the same twice, and what else is given of them says nothing
                same: keyOf(lookOf(choices, {name: "Ann Baker", userId: "ANN"}, "visit-7")) === keyOf(visits[7]),
                // what the server drew for them stays through the next door, where they have another id
                chance: [7, 8].map(at => keyOf(lookOf(choices, {chance: "visit-7"}, "visit-" + at)) === keyOf(visits[7])),
                kinds: new Set(visits.map(keyOf)).size,
                bare: visits.filter(({hat}) => hat.id === "none").length,
                painted: [Math.floor(painted[0] * COLUMNS) === ROLES.indexOf("clothRed"), painted[1] === Math.fround(blue[1]), painted[2] === Math.fround(brass[0])],
                hands: [hand(0, 0), hand(-Math.PI / 2, 0), hand(0, -Math.PI / 2)],
                seated: poseOf({gait: 3}).legs.map(({swing}) => swing > 1.2),
                waves: poseOf({gait: 1, phase: 0.2, act: "wave", since: 0.3}).arms.map(({out}) => out > 2)
            } // prettier-ignore
}

/** What the page knows, offers and says of those the server tells of. */
function others() {
    const all = known(),
        has = {hasChat: true, hasCall: true},
        offers = person => people.offersFor(person, has).map(({what}) => what),
        say = (what, more = {}) => {
            const act = {type: "say", place: "three/counting", what, from: "a", to: null, at: null, ...more}
            return [all.hear(act, 100), people.saidOf(act, all, t, () => "Payables desk")]
        }
    const seen = {
        people: all.all.map(({id, name, figure, status, userId}) => [id, name, figure, status, userId]),
        veiled: [...all.veiled],
        count: people.countText(all, t),
        behind: [all.roster.get("v") || null, offers(all.roster.get("v"))],
        offers: [offers(all.roster.get("a")), offers(all.roster.get("b"))],
        named: people.nameOf(all.roster.get("b"), t),
        says: [
            say("wave", {to: "ME"}),
            say("point", {at: [1, 2]}),
            say("bell", {from: null, at: [3, 4]}),
            say("knock", {from: null}),
            // of one who is not known here nothing is taken, whoever it says it is; nor a word there is not
            say("wave", {from: "v", to: "ME"}),
            say("shout")
        ],
        signs: all.signs.map(({what, from}) => [what, from])
    }
    all.pass(9000)
    seen.later = [all.acts.size, all.signs.map(({what}) => what)]
    // what is said of another place is not for this one, and joined again they are who they were
    seen.elsewhere = [all.hear({type: "left", place: "three/street", why: "elsewhere"}, 0), all.count]
    all.hear({type: "people", place: "three/counting", in: [{id: "b", name: "Bo", status: "away"}], out: ["a"]}, 0)
    seen.changed = all.all.map(({name, status}) => [name, status])
    all.hear({type: "left", place: "three/counting", why: "refused"}, 0)
    seen.gone = [all.count, all.veiled.size, all.place]
    const mine = new people.People(),
        three = [
            {id: "a", name: "Ann Baker", tab: "9b7e", userId: "ANN"},
            {id: "m", name: null, tab: "a3f2", own: true},
            {id: "b", name: "Bo"}
        ]
    mine.hear({type: "joined", place: "three/street", me: "ME", tab: "c0de", shown: true, people: three}, 0)
    mine.hear({type: "snap", place: "three/street", at: three.map(({id}) => [id])}, 0)
    seen.tabs = {
        names: mine.all.map(person => people.nameOf(person, t)),
        count: people.countText(mine, t),
        offers: offers(mine.roster.get("m")),
        says: people.saidOf({what: "wave", from: "m", to: "ME"}, mine, t)
    }
    return seen
}

/** Those in one spot, how many have a body, what is told of others, and the arrays of a crowd. */
async function reckon(at) {
    const {apart, bodiesIn, Hearsay} = people,
                    // a counter to the north of them, and a wall two metres to the east
                    isFree = ([x, z]) => z > -0.3 && x < 2,
                    spot = (id, x = 0, z = 0) => ({id, at: [x, z], heading: Math.PI}),
                    all = [...Array.from({length: 12}, (_, at) => spot("p" + at)), spot("q", 0.9), spot("r", 1.5, 5)],
                    aside = apart(all, {person: [0, 0], isFree}),
                    drawn = [[0, 0], ...all.map(({id, at}) => aside[id] || at)],
                    apartBy = Math.min(...drawn.flatMap(([x, z], at) => drawn.slice(at + 1).map(other => Math.hypot(x - other[0], z - other[1])))) // prettier-ignore
    const spots = {
        apartBy: apartBy >= 0.6,
        free: drawn.every(isFree),
        moved: Object.keys(aside).join(" "),
        first: Object.keys(apart([spot("b"), spot("a")])).join(),
        again: JSON.stringify(apart([...all].reverse(), {person: [0, 0], isFree})) === JSON.stringify(aside),
        // no room at all
        full: apart([spot("a"), spot("b")], {isFree: () => false})
    }
    const most = {bodies: 5, shadows: 2},
                    bodies = [[3, 1e5], [100, 6000], [100, 1e5], [0, 1e5], [-4, -9]].map(([calls, triangles]) => Object.values(bodiesIn({calls, triangles}, most)).join()) // prettier-ignore
    // what is told in half a minute, of somebody who waves to all every three seconds and of one who waves to the person as often
    const told = new Hearsay(),
        heard = []
    for (let now = 0; now < 30000; now += 1000) {
        const hear = (from, what, to, text) => {
            const how = told.of({from, what, to}, text, "ME", now)
            if (how) heard.push([now / 1000, how, text].join(" "))
        }
        if (now % 3000 === 0) hear("a", "wave", "", "Ann waves")
        if (now % 3000 === 1000) hear("b", "wave", "ME", "Bo waves to you")
        if (now === 4000) hear("c", "point", "", "Cy points at the mill")
        if (now === 5000) hear("d", "wave", "", "Di waves")
        if (now > 5000 && now < 12000) hear("e", "point", "ME", "Ed points at " + now)
        if (now === 16000) hear("d", "wave", "", "Di waves")
        if ([17000, 20000, 27000].includes(now)) hear("", "bell", "", "The bell rings")
    }
    // fifty of the distance, in the arrays they are drawn from
    const {Throng} = await import(at + "js/pure/crowd.mjs"),
        throng = new Throng(),
        fill = isPlain => {
            throng.begin()
            for (let one = 0; one < 50; one++) throng.person({x: one * 3, z: 7, heading: 1, gait: 1, phase: 0.2, look: figures.lookOf(choices, {}, "visit-" + one)}, isPlain) // prettier-ignore
            return throng.count / 3
        },
        [full, plain] = [fill(false), fill(true)],
        of = (list, axis) => Array.from({length: throng.vertices}, (_, at) => list[at * 3 + axis]),
        xs = of(throng.positions, 0),
        ys = of(throng.positions, 1)
    const crowd = {
        cost: [full < 18000, plain < 7500],
        reach: [
            Math.min(...xs) > -0.9,
            Math.max(...xs) < 147.9 && Math.max(...xs) > 146.9,
            Math.min(...ys) > -0.05,
            Math.max(...ys) < 1.9
        ],
        ends: Math.max(...throng.indices.subarray(0, throng.count)) === throng.vertices - 1,
        lit: of(throng.normals, 0).every((x, at) => Math.abs(Math.hypot(x, throng.normals[at * 3 + 1], throng.normals[at * 3 + 2]) - 1) < 1e-3) // prettier-ignore
    }
    return {spots, bodies, heard, crowd}
}
