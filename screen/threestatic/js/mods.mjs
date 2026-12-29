/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */
// What of a component's own runs in the page over the town: the modules that the server names as `mods` of the town (script/Mods.js). Each has one default
// export and gets its `api`, which is all that it has of the engine; a function that it answers is called as the mod goes. The village makes one ModHost
// with the town and tells it what happens; the page over the town (screen/village/Town.qvue) shows what is in `hud` and hears "mods" when that is another.
//
// All that a mod puts in is taken out with it. What it throws is caught, and named once; after three failures it is put away and the town goes on. It is
// no wall against a bad one: a module runs as the page does, which who turns a mod on is told (docs/Mods.md).
//
//   settings                           what the administrator set of it
//   THREE, node(space)                 three.js, and a group of its own in the street, "street", or in the room of a house; the one they are in without a name
//   decor.define(name, {kind, size, draw})     what a reading of that kind looks like whose `look` is "<mod>.<name>" (pure/looks.mjs)
//   build.define(what, name, draw)     a "fitting", "cast" or "motion" that the layout of a room calls "<mod>.<name>" (pure/theme.mjs)
//   build.mesh(draw)                   what draw(mesh) draws as the arrays that a "cast" and a "motion" answer
//   on(event, [of], run)               EVENTS below; answers what ends it
//   source(name)                       resolves to what a source of the mod answers, or to the reading of that key here, or to null
//   act(name, parameters, {title, confirm, house})    does an act of the mod's mod.json in its house, right after the person pressed something
//   open(path, parameters), travel(place)      a page of an app; to a house, a thing or a point of where they are
//   label(id, {title, at, space, run}), hud.marker(id, {at, space}), hud.slot(place, component, {id, props})   each answers what takes it away
//   panel({id, title, component, props, closed})   one at a time; null closes it
//   toast(text), ask(agentId, state)   a line to the person; Assist at somebody whom they can ask where they are
//   state, prefs                       {get(key), set(key, value)} with the server: for the mod's house, or everybody with {scope: "world"} after the rest, and
//                                      for the person
//   net.send(word, data, {to, at}), net.on(word, run)   the words of its mod.json, to and from those who are there: data is somebody else's, and not to be trusted
//   figure.emote(word, {seconds, like, bends})     what a figure does as its person says that word; without a second argument says it.
//                                      bends: [[bone, "x", "y" or "z", (seconds) => radians]]
//   audio.define(name, parts), audio.cue(name)     a sound of its own; it or one of the town's, where the person wants sounds
//   has(name)                          whether there is such a member
import {fileAddress, pagePath} from "./own-address.mjs"
import {isCue} from "./pure/cues.mjs"
import {meshOf} from "./pure/mesh.mjs"
import {nameOf as personName} from "./pure/people.mjs"

/** The interface a mod is written for (`api` of its mod.json). It may change until 0.1.0. */
export const API = 1
/** Where a mod may show a part of its own over the town: under the small map, above the person's day, above their satchel, and in Talk. */
export const SLOTS = ["map", "tracker", "satchel", "talk"]
/** What a mod can hear of, and what its `of` then is. */
export const EVENTS = {
    "world.enter": "",
    "space.enter": "a space",
    "space.leave": "a space",
    "place.near": "a station, a door or a house",
    "place.focus": "what the pointer is over",
    "place.select": "what they look at",
    reading: "its key, or the house of a door",
    route: "",
    "presence.join": "",
    "presence.leave": "",
    "call.state": "",
    tick: ""
}
/** What a mod may bring to be built, by the slot of the registry. */
const BUILDS = ["fitting", "cast", "motion"]
/** So long the town waits for their modules, in milliseconds. */
const PATIENCE = 1500
/** After so many failures a mod is put away. */
const MOST = 3
/** A handler that takes longer is named, in milliseconds: one that runs with every frame, and any other. */
const SLOW = {tick: 8, other: 60}
/** A mod whose start has not ended after so long is named, in milliseconds. */
const LONG = 10000
/** An answer of a source is good for so long, in milliseconds. */
const FRESH = 15000
const STREET = "street"
/** What is so where the person is: `told` looks at each of it. */
const HERE = ["space", "place", "people", "readings"]

const emptyHud = () => ({slots: Object.fromEntries(SLOTS.map(name => [name, []])), labels: [], markers: [], panel: null})
/** A copy that nobody else has, and none of what cannot be copied. */
const copyOf = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)))
const frozen = value => {
    if (value && typeof value === "object") Object.values(value).forEach(frozen)
    return Object.freeze(value)
}
const isPoint = at => Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)
/** Text of a mod, as text and no longer than there is room for. */
const textOf = (value, most, what) => {
    const text = typeof value === "string" ? value.trim() : ""
    if (!text) throw new Error(`${what} has no text`)
    return text.slice(0, most)
}
/** What a mod is told that somebody is called: a visitor from outside never without the word for it, as their name is what they say. */
const calledOf = person => (person?.isOutside ? personName(person, (text, values) => window.moqui.t(text, values)) : person?.name || "") // prettier-ignore
const nameOf = (value, what) => {
    if (!/^[A-Za-z][\w-]{0,39}$/.test(value)) throw new Error(`${what} is called by letters, digits and dashes, and not ${value}`)
    return value
}
const isRun = (run, what) => {
    if (typeof run !== "function") throw new Error(`${what} needs a function`)
    return run
}

export class ModHost {
    /**
     * host is the world they are in, so that another one can have mods too: {world, theme, village}: its id, who builds each thing of it
     * (pure/theme.mjs), and what goes about in it. mods are those of the person, as the server has them (`mods` of the town). ask(address): the module
     * there; isPressed(): whether the person has just pressed something.
     */
    constructor(
        host,
        mods = [],
        {ask = address => import(address), isPressed = () => navigator.userActivation?.isActive ?? true} = {}
    ) {
        if (!host.world) throw new Error("A mod is of a world")
        Object.assign(this, {host, mods, ask, isPressed, hud: emptyHud(), closed: false, isReady: false})
        /** Those there are, by id: {id, words, offs, heard, told, fails, as, api, isBegun: whether its start has ended, isOut}. */
        this.all = new Map()
        this.shows = []
        this.nodes = []
        this.trial = {left: [], now: null, faults: 0}
        this.known = {space: "", near: "", pointed: "", looking: "", people: new Map(), readings: new Map()}
        this.answers = new Map()
        this.THREE = null
    }
    /** Asks for their modules, beside the town's. Resolves when the town may be built: with all of them, or after a while without those that are late. */
    async load() {
        if (!this.mods.length) return
        const all = Promise.all(this.mods.map(mod => this.begin(mod)))
        await Promise.race([all, new Promise(done => setTimeout(done, PATIENCE))])
    }
    async begin({id, client = [], words = [], settings = {}}) {
        const mod = {id, words: new Set(words), offs: new Set(), heard: [], told: new Set(), fails: 0, isOut: false, as: JSON.stringify([client, words, settings])} // prettier-ignore
        this.all.set(id, mod)
        // it may wait for what comes only after it
        const slow = setTimeout(() => mod.isOut || console.warn(`Village: the start of the mod ${id} has not ended, and until then it hears nothing`), LONG) // prettier-ignore
        try {
            const [kit, ...modules] = await Promise.all([
                this.THREE || (client.length ? this.kit() : null),
                ...client.map(address => this.ask(fileAddress(address)))
            ])
            if (kit) this.THREE = kit
            if (this.closed || mod.isOut) return
            mod.api = this.apiOf(mod, settings)
            for (const {default: start} of modules) {
                if (typeof start !== "function") throw new Error("its module has no default export that takes the api")
                const end = await start(mod.api),
                    isOver = this.closed || mod.isOut
                // what it did beside its api it ends itself, also where it was gone before it had begun
                if (typeof end === "function") isOver ? this.end(mod, end) : mod.offs.add(() => end())
                if (isOver) return
            }
            this.begun(mod)
        } catch (err) {
            // half of a mod is none
            if (!this.closed && !mod.isOut) this.putAway(mod, err)
        } finally {
            clearTimeout(slow)
        }
    }
    async kit() {
        return (await import("./kit.mjs")).THREE
    }

    // ---- what a mod has ----

    apiOf(mod, settings) {
        const {id} = mod,
            {world, theme, village} = this.host,
            own = name => `${id}.${name}`,
            // what is asked for by a mod that is gone does nothing
            live =
                run =>
                (...args) =>
                    mod.isOut || this.closed ? undefined : run(...args),
            all = members => Object.freeze(Object.fromEntries(Object.entries(members).map(([name, run]) => [name, live(run)]))),
            undo = off => {
                const once = () => mod.offs.delete(once) && off()
                mod.offs.add(once)
                return once
            },
            define = (slot, key, made) => {
                const off = theme.add("mod", {[slot]: {[key]: made}}, id),
                    names = key.split("/").pop()
                this.redrawn(names)
                return undo(() => {
                    off()
                    this.redrawn(names)
                })
            },
            show = (kind, one) => {
                // one of the same name takes its place
                this.shows = [
                    ...this.shows.filter(({kind: is, mod: of, id: was}) => is !== kind || of !== id || was !== one.id),
                    {...one, kind, mod: id}
                ]
                const there = this.shows[this.shows.length - 1]
                this.refresh()
                return undo(() => {
                    this.shows = this.shows.filter(other => other !== there)
                    this.refresh()
                })
            },
            space = where => (where === undefined ? this.space : where),
            wordOf = word => {
                if (!mod.words.has(word)) throw new Error(`${word} is no word of its mod.json`)
                return `mod.${id}.${word}`
            },
            pressed = what => {
                if (!this.isPressed()) throw new Error(`${what} only right after the person pressed something`)
            },
            kept = scopeOf => ({
                get: async (key, how = {}) => (await this.keep({mod: id, key, ...scopeOf(how)}))?.values?.[key] ?? null,
                set: async (key, value, how = {}) => !!(await this.keep({mod: id, key, ...scopeOf(how)}, value))
            })
        const members = {
            node: live((where = this.space) => this.nodeOf(mod, where, undo)),
            on: live((event, ...rest) => {
                const run = isRun(rest.pop(), `on ${event}`)
                if (!Object.hasOwn(EVENTS, event)) throw new Error(`there is no event ${event}`)
                const one = {event, of: rest[0] ?? "", run}
                mod.heard.push(one)
                if (event === "call.state") this.watchCall()
                return undo(() => {
                    mod.heard = mod.heard.filter(other => other !== one)
                })
            }),
            source: live(name => this.sourceOf(name)),
            act: live(
                (
                    name,
                    parameters = {},
                    {title = "", confirm, house = this.space === STREET ? village.state.house : this.space} = {}
                ) => {
                    if (!/^[a-z][\w-]*\.act\.\w+$/.test(name)) throw new Error(`${name} is no act`)
                    pressed("an act is done")
                    const said = textOf(title || name, 60, "the act"),
                        asks =
                            confirm === false
                                ? null
                                : confirm
                                  ? textOf(confirm, 300, "the question")
                                  : t("{title}: do this now?", {title: said})
                    return village.run({act: name, parameters: copyOf(parameters), title: said, confirm: asks}, house)
                }
            ),
            open: live((path, parameters = {}) => {
                const page = pagePath(path)
                pressed("a page is opened")
                village.openPage(page, copyOf(parameters))
            }),
            travel: live(place => {
                const isThere = isPoint(place) || (typeof place === "string" && !!(village.inside || village).placeOf(place))
                if (isThere) village.goTo(isPoint(place) ? [...place] : place)
                return isThere
            }),
            label: live((name, {title, at, space: where, run} = {}) => {
                if (!isPoint(at)) throw new Error(`the label ${name} is nowhere`)
                return show("label", {
                    id: own(nameOf(name, "a label")),
                    title: textOf(title, 60, "a label"),
                    at: [...at],
                    space: space(where),
                    run
                })
            }),
            panel: live(one => {
                const {panel} = this.hud
                if (!one) {
                    if (panel?.mod === id) this.closePanel()
                    return undefined
                }
                const {id: name, title, component, props = {}, closed} = one
                if (panel) this.closePanel()
                return show("panel", {id: nameOf(name, "a panel"), title: textOf(title, 80, "a panel"), component, props, closed})
            }),
            toast: live(text => {
                const {acts} = village,
                    said = textOf(text, 200, "a toast")
                // the way back of what they did last is worth more
                if (acts.notice?.undo || acts.busy) return false
                acts.tell({text: said})
                return true
            }),
            ask: live((agentId, state = {}) => {
                if (!this.asked().includes(agentId)) return false
                import("./ask.mjs").then(({openAsk}) => openAsk(agentId, copyOf(state)))
                return true
            }),
            has: name => name !== "has" && String(name).split(".").reduce((at, part) => (at && Object.hasOwn(at, part) ? at[part] : null), api) != null // prettier-ignore
        }
        const api = Object.freeze({
            ...members,
            THREE: this.THREE,
            settings: frozen(copyOf(settings)),
            decor: all({
                define: (name, {kind, size, draw, ...how} = {}) => {
                    if (!Array.isArray(size) || size.length !== 3 || !size.every(value => value > 0 && value <= 3))
                        throw new Error(`the look ${name} has no size of up to 3 m each way`)
                    return define("look", `${nameOf(kind, "a kind")}/${own(nameOf(name, "a look"))}`, {...how, size: [...size], draw: isRun(draw, name)}) // prettier-ignore
                }
            }),
            build: all({
                // what stands by itself is answered as arrays, which only the engine's own mesh gives
                mesh: draw => meshOf(isRun(draw, "a mesh")),
                define: (what, name, draw) => {
                    if (!BUILDS.includes(what)) throw new Error(`a mod builds no ${what}`)
                    return define(what, own(nameOf(name, what)), isRun(draw, name))
                }
            }),
            hud: all({
                slot: (place, component, {id: name = place, props = {}} = {}) => {
                    if (!SLOTS.includes(place)) throw new Error(`there is no place ${place}`)
                    return show("slot", {place, id: nameOf(name, "a part"), component, props})
                },
                marker: (name, {at, space: where} = {}) => {
                    if (!isPoint(at)) throw new Error(`the marker ${name} is nowhere`)
                    return show("marker", {id: own(nameOf(name, "a marker")), at: [...at], space: space(where)})
                }
            }),
            state: all(kept(({scope = "space", space: where = ""} = {}) => ({scope: scope === "world" ? "world" : "space", space: where}))), // prettier-ignore
            prefs: all(kept(() => ({scope: "user"}))),
            net: all({
                send: (word, data, {to, at} = {}) => {
                    const what = wordOf(word),
                        text = data === undefined ? undefined : JSON.stringify(data)
                    if (text !== undefined && (text === null || text.length > 80)) throw new Error(`what is sent with ${word} is longer than 80 characters`) // prettier-ignore
                    return !!village.others?.mean(what, {to, at: isPoint(at) ? [...at] : undefined, text})
                },
                on: (word, run) => {
                    const one = {event: wordOf(word), of: "", run: isRun(run, word)}
                    mod.heard.push(one)
                    return undo(() => {
                        mod.heard = mod.heard.filter(other => other !== one)
                    })
                }
            }),
            figure: all({
                emote: (word, how) => {
                    const what = wordOf(word)
                    if (!how) return !!village.others?.mean(what, {})
                    const {seconds, like = "", bends} = how
                    if (!(seconds >= 0.3 && seconds <= 8)) throw new Error(`${word} takes from 0.3 to 8 seconds`)
                    return undo(theme.add("mod", {emote: {[what]: {seconds, like: String(like), bends: this.bendsOf(mod, word, bends)}}}, id)) // prettier-ignore
                }
            }),
            audio: all({
                define: (name, parts) => {
                    if (!isCue(parts)) throw new Error(`the sound ${name} cannot be played`)
                    return undo(theme.add("mod", {cue: {[own(nameOf(name, "a sound"))]: copyOf(parts)}}, id))
                },
                cue: name => village.sounds.play(theme.find("cue", own(name)) ? own(name) : name)
            })
        })
        return api
    }
    /** How a figure bends for a mod, [[bone, "x", "y" or "z", (seconds since it began) => radians]]: it is asked with every picture that the figure is
     *  in, so what throws there is caught here, and what is no number bends nothing. */
    bendsOf(mod, word, bends) {
        if (bends === undefined) return undefined
        const isBend = one => Array.isArray(one) && typeof one[0] === "string" && ["x", "y", "z"].includes(one[1]) && typeof one[2] === "function" // prettier-ignore
        if (!Array.isArray(bends) || !bends.every(isBend)) throw new Error(`a bend of ${word} is a bone, "x", "y" or "z", and a function of the seconds`) // prettier-ignore
        return bends.map(([bone, axis, far]) => [
            bone,
            axis,
            since => {
                const by = this.run(mod, "an emote", () => far(since))
                return Number.isFinite(by) ? by : 0
            }
        ])
    }
    /** The space the person is in, "street" or a house. */
    get space() {
        const {inside} = this.host.village
        return inside ? inside.house : STREET
    }
    /** Those the person can ask where they are; the town's own are not a mod's to send them to. */
    asked() {
        const {inside, view} = this.host.village,
            here = inside ? (inside.view?.characters || []).map(({ask}) => ask) : Object.values(view?.asks || {})
        return here.map(one => one?.agentId).filter(agentId => agentId && !agentId.startsWith("three-"))
    }
    /** What a source answers: the reading of that key where it is one of this place, else the server is asked by its name. */
    async sourceOf(name) {
        const here = this.readings().get(name)
        if (here) return copyOf(here)
        if (!/^[a-z][\w-]*\.hud\.[\w.-]+$/.test(name)) return null
        const was = this.answers.get(name)
        if (was && performance.now() - was.at < FRESH) return copyOf(await was.answer)
        const answer = this.request("reading", {source: name}).then(json => json?.reading ?? null)
        this.answers.set(name, {at: performance.now(), answer})
        // a failure is not kept
        answer.catch(() => this.answers.delete(name))
        return copyOf(await answer)
    }
    async request(transition, parameters, isPost = false) {
        const {three, shell} = this.host.village,
            // what is sent goes to the apps' own address: under the shell's a post answers a page and keeps nothing
            url = `${isPost ? (shell?.basePath || "/apps") + "/village/Town" : three.townUrl()}/${transition}`,
            {json} = await window.moqui.request(isPost ? url : `${url}?${new URLSearchParams(parameters)}`, isPost ? {method: "POST", params: parameters} : {}) // prettier-ignore
        return json || {}
    }
    /** What the server keeps for a mod; with a value it is written. Without a space it is that of the mod's own house. */
    keep({mod, key, scope, space = ""}, ...value) {
        const parameters = {mod, scope, space: scope === "space" ? space : "", key: String(key)}
        return value.length
            ? this.request("modState", {...parameters, value: JSON.stringify(value[0] ?? null)}, true)
            : this.request("modState", parameters)
    }

    // ---- in the scene ----

    /** A group of a mod in a space. The stage of a space is built anew now and then, and the group then goes into the next one. */
    nodeOf(mod, space, undo) {
        const known = this.nodes.find(one => one.mod === mod && one.space === space)
        if (known) return known.group
        const {THREE} = this,
            one = {mod, space, group: new THREE.Group(), anchor: new THREE.Group(), isOff: false}
        // the group is in the scene and does not say where: what is above it is the engine's
        const above = new THREE.Object3D()
        one.anchor.children.push(one.group)
        Object.defineProperty(one.group, "parent", {get: () => above, set() {}})
        this.nodes.push(one)
        undo(() => {
            this.nodes = this.nodes.filter(other => other !== one)
            one.anchor.removeFromParent()
            given(one.group)
            this.wake()
        })
        this.place()
        return one.group
    }
    /** Puts the groups into the stages that there are by now. */
    place() {
        const {village} = this.host
        for (const {space, anchor, isOff} of this.nodes) {
            const {stage} = (space === STREET ? village.street : village.inside?.house === space && village.inside.space) || {},
                into = isOff ? null : stage?.group || null
            if (anchor.parent === into) continue
            anchor.removeFromParent()
            if (into) into.add(anchor)
        }
        this.wake()
    }
    wake() {
        this.host.village.world?.wake()
    }
    /** What a layout calls by this name is built by somebody else now. */
    redrawn(name) {
        const {village} = this.host
        if (!this.closed && village.uses?.(name)) village.redraw()
    }
    /** The town could not be drawn: takes out all that mods put into it, and answers whether there was any, so that it is worth another try. Whose it was
     *  is found by putting them back one after the other. */
    clearScene(err) {
        const there = this.nodes.filter(({anchor}) => anchor.parent),
            {trial} = this,
            blamed = trial.now ? [trial.now] : new Set(there.map(({mod}) => mod)).size === 1 || ++trial.faults >= MOST ? there.map(({mod}) => mod) : [] // prettier-ignore
        if (!there.length) return false
        for (const one of there) {
            one.isOff = true
            one.anchor.removeFromParent()
        }
        trial.now = null
        trial.left = [...new Set([...trial.left, ...there.map(({mod}) => mod)])].filter(mod => !blamed.includes(mod))
        for (const mod of new Set(blamed)) this.putAway(mod, err, "a picture with what it put into the scene")
        return true
    }
    /** After a picture that could be drawn: the next of those that were taken out may come back. */
    tryNext() {
        const {trial} = this
        if (!trial.now && !trial.left.length) return
        trial.now = trial.left.shift() || null
        for (const one of this.nodes) if (one.mod === trial.now) one.isOff = false
        this.place()
    }

    // ---- what happens ----

    /** The town stands and the person is in it. */
    ready() {
        this.isReady = true
        if (!this.all.size) return
        this.place()
        for (const mod of this.all.values()) this.tellTo(mod, "world.enter", "", {world: this.host.world})
        for (const what of HERE) this.told(what)
    }
    /** The start of a mod has ended: it hears what happens from now on, and where the town is open already what is so by now. */
    begun(mod) {
        // the others hear first what is new to them, so that nobody hears it twice
        for (const what of HERE) this.told(what)
        mod.isBegun = true
        if (!this.isReady) return
        const {space} = this,
            {near, people, readings} = this.known
        this.tellTo(mod, "world.enter", "", {world: this.host.world})
        this.tellTo(mod, "space.enter", space, {space})
        if (near) this.tellTo(mod, "place.near", near, {id: near, space})
        for (const [id, name] of people) this.tellTo(mod, "presence.join", id, {id, name})
        const now = this.readings()
        for (const key of readings.keys()) if (now.has(key)) this.tellTo(mod, "reading", key, {key, reading: now.get(key)})
    }
    /** Tells one mod, or all that hear it. of: what it is about. One whose start has not ended is told by `begun`. */
    tellTo(mod, event, of, told) {
        if (!mod.isBegun) return
        for (const one of [...mod.heard])
            if (one.event === event && (!one.of || one.of === of)) this.run(mod, event, () => one.run(frozen(copyOf(told))))
    }
    tellAll(event, of, told) {
        for (const mod of [...this.all.values()]) this.tellTo(mod, event, of, told)
    }
    hears(event) {
        for (const {heard} of this.all.values()) if (heard.some(one => one.event === event)) return true
        return false
    }
    /** What the village tells the page too: "space", "place", "look", "readings", "baskets", "street", "people", ... (Village.tell). */
    told(what) {
        if (!this.all.size || !this.isReady || this.closed || what === "mods") return
        const {known} = this,
            {state, others} = this.host.village,
            changed = (name, next) => {
                const was = known[name]
                known[name] = next
                return was !== next && [was, next]
            }
        if (what === "space") {
            const went = changed("space", this.space)
            this.place()
            if (went) {
                if (went[0]) this.tellAll("space.leave", went[0], {space: went[0]})
                this.tellAll("space.enter", went[1], {space: went[1]})
                this.refresh()
            }
        } else if (what === "place") {
            const near = changed("near", state.station || state.portal || state.house || "")
            if (near && near[1]) this.tellAll("place.near", near[1], {id: near[1], space: this.space})
        } else if (what === "pointed") {
            const {id = "", kind = ""} = state.pointed || {},
                pointed = changed("pointed", id)
            if (pointed && id) this.tellAll("place.focus", id, {id, kind, space: this.space})
        } else if (what === "look") {
            const looking = changed("looking", state.looking || "")
            if (looking && looking[1]) this.tellAll("place.select", looking[1], {id: looking[1], space: this.space})
        } else if (["readings", "baskets", "street"].includes(what) && this.hears("reading")) {
            const now = this.readings()
            for (const [key, reading] of now) {
                const text = JSON.stringify(reading)
                if (known.readings.get(key) === text) continue
                known.readings.set(key, text)
                this.tellAll("reading", key, {key, reading})
            }
        } else if (what === "people" && (this.hears("presence.join") || this.hears("presence.leave"))) {
            const now = new Map([...(others?.people?.roster || [])].map(([id, person]) => [id, calledOf(person)])),
                was = known.people
            known.people = now
            for (const [id, name] of now) if (!was.has(id)) this.tellAll("presence.join", id, {id, name})
            for (const [id, name] of was) if (!now.has(id)) this.tellAll("presence.leave", id, {id, name})
        }
    }
    /** What is read where the person is, by its key: of the room, or what waits at the doors by the house. */
    readings() {
        const {inside, baskets} = this.host.village
        return new Map(Object.entries((inside ? inside.readings : baskets) || {}))
    }
    /** A frame was drawn. */
    framed(now) {
        if (!this.all.size) return
        const {world} = this.host.village
        this.tryNext()
        if (!this.hears("tick") || world?.still || world?.held) {
            this.last = 0
            return
        }
        const seconds = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0
        this.last = now
        let goesOn = false
        for (const mod of [...this.all.values()].filter(({isBegun}) => isBegun))
            for (const {event, run} of [...mod.heard]) if (event === "tick" && this.run(mod, event, () => run({now, seconds})) === true) goesOn = true // prettier-ignore
        // a mod that moves something has the next frame too, as long as the scenery has it
        if (goesOn && world?.isAwake) world.wake()
        else if (!goesOn) this.last = 0
    }
    /** The page is at another path; isTown: at the town itself. */
    routed(path, isTown) {
        if (this.isReady) this.tellAll("route", "", {path: String(path).split(/[?#]/)[0], isTown})
    }
    /** Somebody there said a word (`say` of presence.mjs), which may be one of a mod: {what, from, to, at, text}. It is not to be trusted. */
    heard({what, from, to, at, text}) {
        const [, id, word] = /^mod\.([a-z][a-z0-9-]*)\.(.+)$/.exec(what) || [],
            mod = this.all.get(id),
            {people} = this.host.village.others || {}
        if (!mod || !mod.words.has(word) || (from && from === people?.me)) return
        let data = null
        try {
            if (typeof text === "string" && text) data = JSON.parse(text)
        } catch {
            // no mod's own module sent this
            return
        }
        this.tellTo(mod, what, "", {data, from: from || "", name: calledOf(people?.roster?.get(from)), toMe: !!to && to === people?.me, at: isPoint(at) ? at : null}) // prettier-ignore
    }
    /** How the call of the page stands, once a mod wants to know. */
    watchCall() {
        const {moqui: {call} = {}, Vue} = window
        if (this.unwatch || !call?.state || !Vue) return
        const stateOf = () => ({isIn: !!call.state.current, phase: String(call.state.phase || "idle")})
        this.unwatch = Vue.watch(
            () => JSON.stringify(stateOf()),
            text => this.tellAll("call.state", "", JSON.parse(text))
        )
    }
    /** The server says other mods than when the town was opened. */
    changed(mods = []) {
        if (this.closed) return
        const as = ({client = [], words = [], settings = {}}) => JSON.stringify([client, words, settings]),
            next = new Map(mods.map(mod => [mod.id, mod]))
        this.mods = mods
        for (const mod of [...this.all.values()]) {
            const one = next.get(mod.id)
            // one that was put away stays so until it is another
            if (one && as(one) === mod.as) next.delete(mod.id)
            else {
                this.takeOut(mod)
                this.all.delete(mod.id)
            }
        }
        for (const mod of next.values()) this.begin(mod)
    }

    // ---- what fails ----

    /** Runs something of a mod. What it throws, at once or later, is its own. */
    run(mod, what, run) {
        if (mod.isOut) return undefined
        const from = performance.now()
        let made
        try {
            made = run()
            if (typeof made?.then === "function") made.then(null, err => this.fail(mod, err, what))
        } catch (err) {
            this.fail(mod, err, what)
        }
        const took = performance.now() - from
        if (took > (SLOW[what] || SLOW.other)) this.name(mod, `slow ${what}`, () => console.warn(`Village: the mod ${mod.id} took ${Math.round(took)} ms for ${what}`)) // prettier-ignore
        return made
    }
    /** Says something of a mod the first time. */
    name(mod, what, say) {
        if (mod.told.has(what)) return
        mod.told.add(what)
        say()
    }
    fail(mod, err, what = "a part of the page") {
        if (mod.isOut) return
        this.name(mod, `${what} ${err?.message}`, () => console.error(`Village: the mod ${mod.id} failed in ${what}`, err))
        if (++mod.fails >= MOST) this.putAway(mod, null)
    }
    /** Something of a mod threw: id is the mod's. */
    failed(id, err) {
        const mod = this.all.get(id)
        if (mod) this.fail(mod, err)
    }
    putAway(mod, err, what = "its beginning") {
        if (err) console.error(`Village: the mod ${mod.id} failed in ${what}`, err)
        console.error(`Village: the mod ${mod.id} is put away`)
        this.takeOut(mod)
    }
    end(mod, off) {
        try {
            off()
        } catch (err) {
            console.error(`Village: the mod ${mod.id} was not taken out whole`, err)
        }
    }
    /** All that a mod put in, the last first. */
    takeOut(mod) {
        mod.isOut = true
        for (const off of [...mod.offs].reverse()) this.end(mod, off)
        mod.heard = []
        this.trial.left = this.trial.left.filter(one => one !== mod)
        if (this.trial.now === mod) this.trial.now = null
    }

    // ---- what the page shows ----

    /** Another `hud` with what mods show where the person is, and the page is told once of all that changed together. */
    refresh() {
        if (this.closed) return
        const hud = emptyHud(),
            {space} = this
        for (const {kind, place, mod, id, title, at, space: where, component, props} of this.shows) {
            if (kind === "slot") hud.slots[place].push({mod, id, component, props})
            else if (kind === "panel") hud.panel = {mod, id, title, component, props}
            else if (where === space) hud[kind + "s"].push(kind === "label" ? {id, mod, title, at} : {mod, id, at})
        }
        // the same panel stays the same thing
        const {panel} = this.hud
        if (panel && hud.panel && ["mod", "id", "title", "component", "props"].every(name => panel[name] === hud.panel[name])) hud.panel = panel // prettier-ignore
        this.hud = hud
        if (this.telling) return
        this.telling = true
        queueMicrotask(() => {
            this.telling = false
            if (!this.closed && this.isReady) this.host.village.tell?.("mods")
        })
    }
    /** The names that mods put up where the person is, for the page: {id, mod, title, at: [x, z]}. */
    labels() {
        return this.hud.labels
    }
    /** One of these was chosen. */
    choose(id) {
        const one = this.shows.find(({kind, id: of, space}) => kind === "label" && of === id && space === this.space),
            mod = one && this.all.get(one.mod)
        if (!mod) return
        if (typeof one.run === "function") this.run(mod, "a label", () => one.run())
        else this.host.village.goTo([...one.at])
    }
    /** The panel was closed. */
    closePanel() {
        const one = this.shows.find(({kind}) => kind === "panel"),
            mod = one && this.all.get(one.mod)
        if (!one) return
        this.shows = this.shows.filter(other => other !== one)
        this.refresh()
        if (mod && typeof one.closed === "function") this.run(mod, "a panel", () => one.closed())
    }

    close() {
        if (this.closed) return
        for (const mod of this.all.values()) this.takeOut(mod)
        if (this.unwatch) this.unwatch()
        this.closed = true
        this.all.clear()
        this.hud = emptyHud()
    }
}

const t = (text, values) => window.moqui.t(text, values)
/** Gives back what the card has of a group. */
function given(group) {
    group.traverse(({geometry, material, skeleton}) => {
        if (geometry) geometry.dispose()
        if (skeleton) skeleton.dispose()
        for (const one of [material].flat())
            if (one) {
                for (const value of Object.values(one)) if (value?.isTexture) value.dispose()
                one.dispose()
            }
    })
    group.clear()
}
