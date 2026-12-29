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
// m-three-view: things from a record drawn to scale in a business screen, with the same facts as text.
//   <m-three-view view="(the view as JSON)" height="340px"></m-three-view>
//   <m-three-view url="(a read-only transition that answers the view)"></m-three-view>
// and m-three-figure, the picture of the person's own figure in the form of village/Settings.
// The view is docs/Viewers.md's, and its `preset` names two modules: js/panels/<preset>.mjs checks the view and has the controls
// and the text, js/views/<preset>.mjs draws. This file is on every page of the shell for a signed-in user
// (screen-extend/…/qapps.xml), and for one who may not enter the village it is all there is of THREE on a page without a viewer:
// the style, the modules and three.js come with the first one. The text stands from the start and stays when there is no picture.
// A render function, so it needs no template compiler.
// hemp: mr-three:outline/BoxTypeViewer
// hemp: mr-three:outline/ProductSizeViewer
;(function (root) {
    "use strict"
    const doc = root.document,
        moqui = root.moqui,
        qvt = moqui && moqui.qvt
    if (!doc || !qvt || typeof qvt.registerLate !== "function") return

    // The presets there are. With `listed` its things are listed in the viewer and nowhere else on the page, so the list stands
    // before the preset's module has come, and also when it does not.
    const PRESETS = {box: {listed: true}, product: {listed: true}, racks: {}, packing: {}, figure: {}}

    const L = (text, values) => moqui.t(text, values)
    const h = (...args) => root.Vue.h(...args)
    // each trouble is told once in a page, however many viewers have it
    const told = new Set()
    const tell = (what, err) => {
        const text = "m-three-view: " + what + ": " + ((err && err.message) || (err && err.status) || err)
        if (!told.has(text)) console.warn(text)
        told.add(text)
    }
    const textOf = value => (typeof value === "string" || typeof value === "number" ? String(value) : "")
    /** A path of this server, or "": a view's address or link leads nowhere else. */
    const pathOf = value => (/^\/(?![/\\])/.test(textOf(value)) ? textOf(value) : "")
    function parsed(given) {
        let view = given
        if (typeof given === "string") {
            try {
                view = JSON.parse(given)
            } catch (err) {
                tell("the view is not JSON", err)
            }
        }
        return view && typeof view === "object" && !Array.isArray(view) ? view : {}
    }
    const listOf = raw => (Array.isArray(raw.items) ? raw.items : []).filter(item => item && typeof item === "object")

    // ---- the engine's modules, each with the first viewer that needs it; a failure is not kept ----

    const loading = new Map()
    let failures = 0
    function engine(path) {
        if (!loading.has(path))
            loading.set(
                path,
                Promise.resolve()
                    .then(() => {
                        const config = moqui.config || JSON.parse(doc.getElementById("moqui-config").textContent)
                        if (!config.three || !config.three.base) throw new Error("the page has no setting for it")
                        // the browser keeps a module that failed as it ran, and all that import it, as failed: they are asked for
                        // again at another address
                        const again = failures ? "$&." + failures : "$&"
                        return import(config.three.base.replace(/~v=\w+/, again) + path)
                    })
                    .catch(err => {
                        loading.clear()
                        failures++
                        throw err
                    })
            )
        return loading.get(path)
    }

    // what a drag, a pinch and the wheel do, each as a button too: [text, icon, what it does]
    const BUTTONS = [
        ["Turn left", "sym_o_rotate_left", picture => picture.turn(1)],
        ["Turn right", "sym_o_rotate_right", picture => picture.turn(-1)],
        ["Look from higher", "sym_o_arrow_upward", picture => picture.tilt(1)],
        ["Look from lower", "sym_o_arrow_downward", picture => picture.tilt(-1)],
        ["Zoom in", "sym_o_zoom_in", picture => picture.zoom(1.35)],
        ["Zoom out", "sym_o_zoom_out", picture => picture.zoom(1 / 1.35)]
    ]

    const component = {
        name: "mThreeView",
        props: {view: [String, Object], url: String, height: String},
        data() {
            return {
                // the view `url` answered, which stands in for the one given
                answer: null,
                asking: false,
                // the last time it was asked there was no view in the answer
                refused: false,
                // the preset's module (js/panels)
                panel: null,
                // of the picture: text (none is asked for), loading, drawn or failed
                phase: "text",
                selected: "",
                // the preset's own state: a color, a step, 2D or 3D
                own: {},
                full: false,
                said: ""
            }
        },
        computed: {
            raw() {
                return parsed(this.answer || this.view)
            },
            preset() {
                const name = textOf(this.raw.preset) || "box"
                return Object.hasOwn(PRESETS, name) ? name : ""
            },
            /** The view as the preset's module checked it, or null when there is nothing to show. */
            shown() {
                return this.ask("read", null, this.raw)
            },
            state() {
                return Object.assign({}, this.own, {selected: this.selected, phase: this.phase, full: this.full})
            },
            pictured() {
                return !!this.shown && !!this.ask("pictured", true, this.shown, this.state)
            },
            // a picture's place is kept while the preset's module is on its way, so the page does not jump
            awaited() {
                const {listed} = PRESETS[this.preset] || {}
                return (
                    !!listed && !this.panel && this.phase !== "failed" && listOf(this.raw).some(item => Array.isArray(item.size))
                )
            }
        },
        watch: {
            view() {
                this.answer = null
                this.refused = false
            },
            url() {
                if (!this.view) this.load()
            },
            preset() {
                this.panel = null
                this.summon()
            },
            shown() {
                this.begin()
                if (this.pictured && this.picture) this.draws(picture => picture.show(this.shown, this.state))
            },
            pictured(is) {
                if (is) this.start()
                else this.stop("text")
            }
        },
        created() {
            const viewer = this
            // what a preset's panel works with (js/panels/box.mjs)
            this.api = {
                L,
                get view() {
                    return viewer.shown
                },
                get state() {
                    return viewer.state
                },
                set: changes => this.set(changes),
                select: id => this.select(id),
                say: text => (this.said = textOf(text)),
                link: (href, text) => this.link(href, text),
                button: (text, icon, onClick, more) => this.button(text, icon, onClick, more),
                list: (items, more) => this.list(items, more)
            }
        },
        mounted() {
            moqui.loadStylesheet("/threestatic/css/three-view.css")
            this.onFull = () => (this.full = !!doc.fullscreenElement && doc.fullscreenElement === this.$refs.stage)
            doc.addEventListener("fullscreenchange", this.onFull)
            if (this.url && !this.view) this.load()
            else this.summon()
        },
        beforeUnmount() {
            doc.removeEventListener("fullscreenchange", this.onFull)
            this.gone = true
            this.stop("text")
        },
        methods: {
            // ---- the preset's module ----

            summon() {
                const {preset} = this
                const loads = preset
                    ? engine("js/panels/" + preset + ".mjs")
                    : Promise.reject(new Error("there is no such preset"))
                loads.then(
                    panel => {
                        if (this.gone || preset !== this.preset) return
                        this.panel = panel
                    },
                    err => !this.gone && preset === this.preset && this.failed(err)
                )
            },
            // What the preset's module answers, or `without` when it has no such part. A fault in it must not break the page.
            ask(part, without, ...args) {
                const {panel} = this
                if (!panel || !panel[part]) return without
                try {
                    return panel[part](...args)
                } catch (err) {
                    tell("the " + this.preset + " preset's " + part, err)
                    return null
                }
            },
            begin() {
                if (!this.shown) return
                this.own = this.ask("begin", this.own, this.shown, this.own) || {}
                if (this.selected && this.sayingOf(this.selected) === null) this.selected = ""
            },
            // what is read out for a thing, or null when there is none of that id to choose
            sayingOf(id) {
                return this.ask("said", null, this.shown, id)
            },
            set(changes) {
                this.own = Object.assign({}, this.own, changes)
                this.draws(picture => picture.set(this.state))
            },
            /** Ask `url` for the view and show it. The one that is shown stays until then. */
            load() {
                const url = pathOf(this.url)
                const turn = (this.turnAsked = (this.turnAsked || 0) + 1)
                this.asking = true
                const asked = url ? moqui.request(url) : Promise.reject(new Error("no address to ask"))
                return asked
                    .then(({json}) => {
                        if (turn !== this.turnAsked || this.gone) return
                        if (!json) throw new Error("the answer is no view")
                        // as it came, which for thousands of things is much faster than watched
                        this.answer = root.Vue.markRaw(json)
                        this.refused = false
                        if (!this.panel) this.summon()
                    })
                    .catch(err => {
                        if (turn !== this.turnAsked || this.gone) return
                        tell("the view was not loaded", err)
                        this.refused = true
                    })
                    .then(() => {
                        if (turn === this.turnAsked) this.asking = false
                    })
            },

            // ---- the picture ----

            start() {
                const turn = (this.turn = (this.turn || 0) + 1)
                this.phase = "loading"
                let view = null
                Promise.all([engine("js/viewer.mjs"), this.$nextTick()])
                    .then(([module]) => {
                        if (turn !== this.turn) return null
                        view = this.shown
                        return module.open(this.$refs.canvas, this.preset, view, this.state, {
                            onSelect: id => this.select(id, true),
                            onOpen: this.panel.open ? (id, event) => this.ask("open", null, this.api, id, event) : null,
                            onFail: err => this.failed(err)
                        })
                    })
                    .then(picture => {
                        if (!picture) return
                        if (turn !== this.turn) {
                            picture.close()
                            return
                        }
                        this.picture = picture
                        this.phase = "drawn"
                        this.draws(() => {
                            // the view may have changed while the first one loaded, and so may what was asked of it
                            if (this.shown !== view) picture.show(this.shown, this.state)
                            else picture.set(this.state)
                            picture.select(this.selected, true)
                        })
                    })
                    .catch(err => turn === this.turn && this.failed(err))
            },
            stop(phase) {
                this.turn = (this.turn || 0) + 1
                const {picture} = this
                this.picture = null
                this.phase = phase
                if (picture) picture.close()
            },
            failed(err) {
                tell("no picture", err)
                // the text is beside what fills the screen
                if (this.full) this.screen()
                this.stop("failed")
            },
            // what the picture is asked to do must not break the page around it
            draws(does) {
                if (!this.picture) return
                try {
                    does(this.picture)
                } catch (err) {
                    this.failed(err)
                }
            },
            // byPicture: chosen in the picture, where a reader of the screen hears nothing by itself
            select(id, byPicture) {
                const saying = id ? this.sayingOf(id) : L("All are shown")
                if (saying === null) return
                this.selected = id
                this.said = byPicture ? saying : ""
                this.draws(picture => picture.select(id))
            },
            screen() {
                const done = this.full ? doc.exitFullscreen() : this.$refs.stage.requestFullscreen()
                if (done && done.catch) done.catch(err => tell("no full screen", err))
            },

            // ---- render ----

            link(href, text) {
                const path = pathOf(href)
                return path ? h(root.Vue.resolveComponent("m-link"), {href: path}, () => text) : text
            },
            button(text, icon, onClick, more) {
                const label = L(text)
                return h(
                    root.Vue.resolveComponent("q-btn"),
                    Object.assign(
                        {
                            key: text,
                            flat: true,
                            round: true,
                            dense: true,
                            size: "12px",
                            icon,
                            title: label,
                            "aria-label": label,
                            onClick
                        },
                        more
                    )
                )
            },
            // it stays, and with it the focus, while the view is asked for again
            again() {
                return h(root.Vue.resolveComponent("q-btn"), {
                    flat: true,
                    dense: true,
                    noCaps: true,
                    color: "primary",
                    label: L("Try again"),
                    loading: this.asking,
                    onClick: () => this.load()
                })
            },
            bar(pictured) {
                const off = {disable: this.phase !== "drawn"}
                const buttons = pictured
                    ? BUTTONS.map(([text, icon, does]) => this.button(text, icon, () => this.draws(does), off))
                    : []
                if (pictured) buttons.push(this.button("Whole view", "sym_o_fit_screen", () => this.select(""), off))
                if (doc.fullscreenEnabled)
                    buttons.push(
                        this.full
                            ? this.button("Leave full screen", "sym_o_fullscreen_exit", () => this.screen())
                            : this.button("Full screen", "sym_o_fullscreen", () => this.screen(), pictured ? off : {})
                    )
                return h("div", {class: "m-three-view-buttons", role: "group", "aria-label": L("Picture")}, buttons)
            },
            facts(item) {
                const more = [item.metricText, item.volumeText].filter(Boolean)
                return [
                    h("span", {class: "m-three-view-name"}, item.label),
                    item.sizeText ? h("span", {class: "m-three-view-size"}, item.sizeText) : null,
                    more.length ? h("span", {class: "m-three-view-more"}, more.join(" · ")) : null,
                    item.hint ? h("span", {class: "m-three-view-more"}, item.hint) : null,
                    item.note ? h("span", {class: "m-three-view-note"}, item.note) : null
                ]
            },
            // the things as a list: a button for each that is in the picture to be chosen
            list(items, more) {
                const itemOf = item => {
                    const picked = item.id === this.selected
                    if (!this.panel || this.phase === "failed" || this.sayingOf(item.id) === null)
                        return h("div", {class: "m-three-view-item"}, this.facts(item))
                    return h(
                        "button",
                        {
                            type: "button",
                            class: "m-three-view-item",
                            "aria-pressed": picked ? "true" : "false",
                            onClick: () => this.select(picked ? "" : item.id)
                        },
                        this.facts(item)
                    )
                }
                return [
                    items.length
                        ? h(
                              "ul",
                              {key: "items", class: "m-three-view-items"},
                              items.map(item => h("li", {key: item.id}, [itemOf(item)]))
                          )
                        : null,
                    more > 0
                        ? h("div", {key: "more", class: "m-three-view-rest"}, L("{count} more not shown", {count: more}))
                        : null
                ]
            },
            // the list as the view has it, for as long as no module of the preset's has checked it
            unread() {
                const {listed} = PRESETS[this.preset] || {listed: true}
                if (!listed) return null
                return this.list(
                    listOf(this.raw).map((item, at) => ({
                        id: at,
                        label: textOf(item.label) || textOf(item.id) || String(at + 1),
                        sizeText: textOf(item.sizeText),
                        metricText: textOf(item.metricText),
                        volumeText: textOf(item.volumeText),
                        note: textOf(item.note)
                    })),
                    this.raw.more
                )
            },
            // what stands where there is nothing else to see
            plain() {
                if (this.refused) return L(this.asking ? "Loading" : "This could not be loaded.")
                if (this.phase === "failed") {
                    const {listed} = PRESETS[this.preset] || {listed: true}
                    return L(
                        listed ? "The picture cannot be drawn here. The sizes are below." : "The picture cannot be drawn here."
                    )
                }
                if (this.asking && !this.shown) return L("Loading")
                return this.panel && !this.shown && !this.asking ? L("There is nothing to show here.") : ""
            }
        },
        render() {
            const title = textOf(this.raw.title)
            const pictured = (this.pictured || this.awaited) && this.phase !== "failed"
            const [controls, flat, text] = !this.shown
                ? [null, null, this.unread()]
                : [
                      this.ask("controls", null, h, this.api),
                      pictured ? null : this.ask("flat", null, h, this.api),
                      this.ask("panel", null, h, this.api)
                  ]
            const plain = this.plain()
            return h("div", {class: "m-three-view", role: "group", "aria-label": title || L("Sizes to scale")}, [
                h("div", {ref: "stage", key: "stage", class: "m-three-view-stage"}, [
                    title || pictured || flat
                        ? h("div", {key: "bar", class: "m-three-view-bar"}, [
                              h("div", {class: "m-three-view-title"}, title),
                              pictured || flat ? this.bar(pictured) : null
                          ])
                        : null,
                    controls ? h("div", {key: "controls", class: "m-three-view-controls"}, controls) : null,
                    pictured
                        ? h("div", {key: "frame", class: "m-three-view-frame", style: {height: this.height || "340px"}}, [
                              h("canvas", {
                                  ref: "canvas",
                                  class: "m-three-view-canvas",
                                  tabindex: 0,
                                  role: "application",
                                  "aria-label": L("Picture: the arrow keys turn it, + and - zoom, 0 shows all")
                              }),
                              this.phase === "drawn" ? null : h("div", {class: "m-three-view-wait"}, L("Drawing the picture"))
                          ])
                        : flat
                          ? h("div", {key: "flat", class: "m-three-view-flat"}, flat)
                          : null
                ]),
                plain
                    ? h("div", {key: "plain", class: "m-three-view-plain"}, [
                          h("span", {role: "status"}, plain),
                          this.refused ? this.again() : null
                      ])
                    : null,
                text,
                h("div", {key: "said", class: "m-three-view-said", "aria-live": "polite"}, this.said)
            ])
        }
    }

    /** The figure in the form where a person chooses how they look (village/Settings), beside the fields of its parts, `look` with the part's
     *  name; form is what an m-form gives its slot. Who chooses one of them wants to look so and not by chance; and by chance there is no
     *  one look to show. */
    const figure = {
        name: "mThreeFigure",
        props: {form: {type: Object, required: true}, height: String},
        computed: {
            fields() {
                return this.form.fields
            },
            look() {
                return Object.fromEntries(
                    ["Body", "Coat", "Skin", "Hair", "Hat", "Cloak"].map(part => [part.toLowerCase(), this.fields["look" + part]])
                )
            }
        },
        watch: {
            look: {
                // once the form knows whether it was they who changed it, and not the answer to what was saved
                flush: "post",
                handler(look, before) {
                    if (this.form.hasFieldsChanged && JSON.stringify(look) !== JSON.stringify(before)) this.fields.lookHow = "own"
                }
            }
        },
        render() {
            return this.fields.lookHow === "own"
                ? h(component, {view: {preset: "figure", title: L("Your figure"), look: this.look}, height: this.height})
                : h(
                      "p",
                      {class: "text-caption m-muted"},
                      L("You look another way on another day. Choose any of these to look so always.")
                  )
        }
    }

    // "Join in 3D" at a call (screen-extend/…/Calls/Call.xml) is offered where its chat room meets in 3D and the call is the user's, and not on the page
    // of that meeting: the venue's screen answers for the rooms asked about that are both. A room is asked about again after a minute
    const meets = root.Vue && root.Vue.reactive({}),
        askedAt = {}
    const ask = chatRoomId => {
        if (Date.now() - (askedAt[chatRoomId] || 0) < 60000) return
        askedAt[chatRoomId] = Date.now()
        moqui
            .request("/apps/venue/roomCalls?" + new URLSearchParams({chatRoomIdList: chatRoomId}))
            .then(
                ({json}) => (meets[chatRoomId] = ((json && json.roomCallList) || []).some(one => one.chatRoomId === chatRoomId))
            )
            .catch(err => tell("whether a call has a room in 3D is not known", err))
    }
    if (moqui.ext && moqui.ext.offer && meets)
        moqui.ext.offer("three.joinMeeting", ({chatRoomId, status}) => {
            if (!chatRoomId || status === "ended") return false
            ask(chatRoomId)
            const {threeVenue} = moqui
            return !!meets[chatRoomId] && !(threeVenue && threeVenue.isOn && threeVenue.meeting.place.chatRoomId === chatRoomId)
        })

    // a knock at a meeting door is heard on any page, by whoever is in that meeting (knocks.mjs)
    // hemp: mr-three:outline/MeetingRooms#eknoc
    const config = doc.getElementById("moqui-config"),
        started = Date.now()
    const listen = client =>
        client.registerListener("ThreeKnock", ({message}) => {
            const {base} = JSON.parse(config.textContent).three
            import(base + "js/knocks.mjs")
                .then(({heard}) => heard(typeof message === "string" ? JSON.parse(message) : message))
                .catch(err => tell("a knock was not shown", err))
        })
    ;(function wait() {
        const client = moqui.webrootVue && moqui.webrootVue.notificationClient
        if (client && config) listen(client)
        else if (config && Date.now() - started < 30000) root.setTimeout(wait, 500)
    })()

    qvt.registerLate("m-three-view", component)
    qvt.registerLate("m-three-figure", figure)
})(globalThis)
