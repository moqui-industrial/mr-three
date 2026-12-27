// Who else is in the village, without a server and with nothing drawn: how somebody looks (js/pure/figures.mjs), who is known by what the
// server says and what is said and offered of them, and where their names go in the window (js/pure/people.mjs). That they are drawn within the
// limits is TownPictures' and RoomPictures', the page with them VillageRooms'.
const AT = "/files/component/mr-three/screen/threestatic/"
let page
spec({
    server: false,
    timeout: 30,
    setupSpec() {
        page = browser.newPage()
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
            window.t = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name])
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
    "a look is what was chosen, else it comes of the id of the visit alone, and a name is over the nearest, never over a door, a stop or another",
    {
        when() {
            return page.evaluate(() => {
                const {lookOf, keyOf, repainted, poseOf, putPart, PARTS} = figures,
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
                        // before a door, which is too wide to stand beside: not at all
                        item("door", 200, 110, 12),
                        item("hidden", 300, 200, 5, {isBefore: false}),
                        item("edge", 395, 200, 8)
                    ],
                    taken = [door, {x: 0, y: 250, width: 400, height: 50}],
                    now = arrangePeople(items, size, {taken}),
                    roomOf = ({x, y}) => ({x: x - 40, y: y - 22, width: 80, height: 22}),
                    meets = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height,
                    rooms = Object.values(now).filter(Boolean).map(roomOf)
                // four in a row at the same spot, of whom two may have a name: the nearest, and the one that is asked for
                const crowd = [1, 2, 3, 4].map(far => item("p" + far, 200, 200, far, {isAsked: far === 4})),
                    few = arrangePeople(crowd, size, {most: 2})
                const names = {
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
                kinds: new Set(visits.map(keyOf)).size,
                bare: visits.filter(({hat}) => hat.id === "none").length,
                painted: [Math.floor(painted[0] * COLUMNS) === ROLES.indexOf("clothRed"), painted[1] === Math.fround(blue[1]), painted[2] === Math.fround(brass[0])],
                hands: [hand(0, 0), hand(-Math.PI / 2, 0), hand(0, -Math.PI / 2)],
                seated: poseOf({gait: 3}).legs.map(({swing}) => swing > 1.2),
                waves: poseOf({gait: 1, phase: 0.2, act: "wave", since: 0.3}).arms.map(({out}) => out > 2)
            } // prettier-ignore
            })
        },
        then({
            names: {over, shown, clash, inside, few, kept},
            faults,
            first,
            chosen,
            same,
            kinds,
            bare,
            painted,
            hands,
            seated,
            waves
        }) {
            over == 100
            assert.deepEqual(shown, ["far", "near", "edge"])
            !clash
            inside
            assert.deepEqual(few, ["p1", "p4"])
            assert.deepEqual(kept, ["a"])
            assert.deepEqual(faults, [])
            assert.deepEqual(first, {body: "tunic", coat: "blue", skin: "tone1", hair: "dark", hat: "none", cloak: "none"})
            assert.deepEqual(chosen, {body: "coat", coat: "red", skin: "tone1", hair: "dark", hat: "none", cloak: "none"})
            same
            kinds > 150
            bare > 80 && bare < 150
            assert.deepEqual(painted, [true, true, true])
            assert.deepEqual(hands, [[9.8, 0.36, 20], [9.8, 0.86, 20.5], [9.3, 0.86, 20]]) // prettier-ignore
            assert.deepEqual([seated, waves], [[true, true], [false, true]]) // prettier-ignore
        }
    }
)

feature(
    "nobody behind the glass is a person: no name, no look, nothing to choose; and who may not be written to or called is not offered so",
    {
        when() {
            return page.evaluate(() => {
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
                return seen
            })
        },
        then(seen) {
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
                gone: [0, 0, ""]
            })
        }
    }
)
