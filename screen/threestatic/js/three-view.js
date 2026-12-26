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
// m-three-view: things from a record drawn to scale in a business screen, with the same facts as text under the picture.
//   <m-three-view view="(the view as JSON)" height="340px"></m-three-view>
// The view is docs/Viewers.md's. This file is on every page of the shell for a signed-in user (screen-extend/…/qapps.xml), and
// for one who may not enter the village it is all there is of THREE on a page without a viewer: the style, the drawing module
// and three.js come with the first one. The text stands from the start and stays when there is no picture. A render function,
// so it needs no template compiler.
// hemp: mr-three:outline/BoxTypeViewer
;(function (root) {
    "use strict"
    const doc = root.document,
        moqui = root.moqui,
        qvt = moqui && moqui.qvt
    if (!doc || !qvt || typeof qvt.registerLate !== "function") return

    const L = (text, values) => moqui.t(text, values)
    const h = (...args) => root.Vue.h(...args)
    // each trouble is told once in a page, however many viewers have it
    const told = new Set()
    const tell = (what, err) => {
        const text = "m-three-view: " + what + ": " + ((err && err.message) || err)
        if (!told.has(text)) console.warn(text)
        told.add(text)
    }

    // ---- the view as given, made whole: what is missing or not as agreed is left out, and the rest is shown ----

    const textOf = value => (typeof value === "string" || typeof value === "number" ? String(value) : "")
    // metres a picture can be reckoned with: past these its numbers run out
    const SIDE = {least: 1e-12, most: 1e12}
    const sizeOf = size =>
        Array.isArray(size) &&
        size.length === 3 &&
        size.every(side => typeof side === "number" && side >= SIDE.least && side <= SIDE.most)
            ? size.slice()
            : null
    function read(given) {
        let view = given
        if (typeof given === "string") {
            try {
                view = JSON.parse(given)
            } catch (err) {
                tell("the view is not JSON", err)
            }
        }
        if (!view || typeof view !== "object") view = {}
        const ids = new Set()
        const items = (Array.isArray(view.items) ? view.items : [])
            .filter(item => item && typeof item === "object")
            .map((item, at) => {
                const size = sizeOf(item.size)
                let id = textOf(item.id) || "item " + (at + 1)
                while (ids.has(id)) id += "'"
                ids.add(id)
                return {
                    id,
                    label: textOf(item.label) || id,
                    size,
                    sizeText: textOf(item.sizeText),
                    metricText: textOf(item.metricText),
                    volumeText: textOf(item.volumeText),
                    note: textOf(item.note) || (size ? "" : L("No size that can be drawn"))
                }
            })
        const {reference} = view
        const height = reference && typeof reference === "object" ? reference.height : 0
        return {
            preset: textOf(view.preset) || "box",
            title: textOf(view.title),
            items,
            reference: height > 0 && height < Infinity ? {height: +height, label: textOf(reference.label)} : null,
            more: view.more > 0 ? Math.floor(view.more) : 0
        }
    }

    // ---- the drawing module, with the first picture; a failure is not kept ----

    let loading = null,
        failures = 0
    function drawing() {
        if (!loading)
            loading = Promise.resolve()
                .then(() => {
                    const config = moqui.config || JSON.parse(doc.getElementById("moqui-config").textContent)
                    if (!config.three || !config.three.base) throw new Error("the page has no setting for it")
                    // the browser keeps a module that failed as it ran, and all that import it, as failed: they are asked for
                    // again at another address
                    const again = failures ? "$&." + failures : "$&"
                    return import(config.three.base.replace(/~v=\w+/, again) + "js/viewer.mjs")
                })
                .catch(err => {
                    loading = null
                    failures++
                    throw err
                })
        return loading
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
        props: {view: [String, Object], height: String},
        data() {
            // state: text (nothing to draw), loading, drawn or failed
            return {state: "text", selected: "", full: false, said: ""}
        },
        computed: {
            shown() {
                return read(this.view)
            },
            drawable() {
                return this.shown.items.some(item => item.size)
            }
        },
        watch: {
            shown(view) {
                if (!view.items.some(item => item.id === this.selected && item.size)) this.selected = ""
                if (!this.drawable) this.stop("text")
                else if (this.picture) this.draws(picture => picture.show(view))
                else if (this.state === "text") this.start()
            }
        },
        mounted() {
            moqui.loadStylesheet("/threestatic/css/three-view.css")
            this.onFull = () => (this.full = !!doc.fullscreenElement && doc.fullscreenElement === this.$refs.stage)
            doc.addEventListener("fullscreenchange", this.onFull)
            if (this.drawable) this.start()
        },
        beforeUnmount() {
            doc.removeEventListener("fullscreenchange", this.onFull)
            this.stop("text")
        },
        methods: {
            start() {
                const turn = (this.turn = (this.turn || 0) + 1)
                this.state = "loading"
                let view = null
                Promise.all([drawing(), this.$nextTick()])
                    .then(([module]) => {
                        if (turn !== this.turn) return null
                        view = this.shown
                        return module.open(this.$refs.canvas, view, {
                            onSelect: id => this.select(id, true),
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
                        this.state = "drawn"
                        this.draws(() => {
                            // the view may have changed while the first one loaded
                            if (this.shown !== view) picture.show(this.shown)
                            picture.select(this.selected, true)
                        })
                    })
                    .catch(err => turn === this.turn && this.failed(err))
            },
            stop(state) {
                this.turn = (this.turn || 0) + 1
                const {picture} = this
                this.picture = null
                this.state = state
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
                this.selected = id
                const item = this.shown.items.find(one => one.id === id)
                this.said = !byPicture ? "" : item ? item.label + (item.sizeText ? ": " + item.sizeText : "") : L("All are shown")
                this.draws(picture => picture.select(id))
            },
            screen() {
                const done = this.full ? doc.exitFullscreen() : this.$refs.stage.requestFullscreen()
                if (done && done.catch) done.catch(err => tell("no full screen", err))
            },

            // ---- render ----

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
            bar() {
                const off = {disable: this.state !== "drawn"}
                const buttons = BUTTONS.map(([text, icon, does]) => this.button(text, icon, () => this.draws(does), off))
                buttons.push(this.button("Whole view", "sym_o_fit_screen", () => this.select(""), off))
                if (doc.fullscreenEnabled)
                    buttons.push(
                        this.full
                            ? this.button("Leave full screen", "sym_o_fullscreen_exit", () => this.screen())
                            : this.button("Full screen", "sym_o_fullscreen", () => this.screen(), off)
                    )
                return h("div", {class: "m-three-view-buttons", role: "group", "aria-label": L("Picture")}, buttons)
            },
            facts(item) {
                const more = [item.metricText, item.volumeText].filter(Boolean)
                return [
                    h("span", {class: "m-three-view-name"}, item.label),
                    item.sizeText ? h("span", {class: "m-three-view-size"}, item.sizeText) : null,
                    more.length ? h("span", {class: "m-three-view-more"}, more.join(" · ")) : null,
                    item.note ? h("span", {class: "m-three-view-note"}, item.note) : null
                ]
            },
            item(item) {
                const picked = item.id === this.selected
                const inPicture = item.size && this.state !== "failed"
                return h("li", {key: item.id}, [
                    inPicture
                        ? h(
                              "button",
                              {
                                  type: "button",
                                  class: "m-three-view-item",
                                  "aria-pressed": picked ? "true" : "false",
                                  onClick: () => this.select(picked ? "" : item.id)
                              },
                              this.facts(item)
                          )
                        : h("div", {class: "m-three-view-item"}, this.facts(item))
                ])
            }
        },
        render() {
            const {title, items, more} = this.shown
            const pictured = this.drawable && this.state !== "failed"
            const plain = !items.length
                ? L("There is nothing to show here.")
                : this.state === "failed"
                  ? L("The picture cannot be drawn here. The sizes are below.")
                  : ""
            return h("div", {class: "m-three-view", role: "group", "aria-label": title || L("Sizes to scale")}, [
                h("div", {ref: "stage", key: "stage", class: "m-three-view-stage"}, [
                    title || pictured
                        ? h("div", {class: "m-three-view-bar"}, [
                              h("div", {class: "m-three-view-title"}, title),
                              pictured ? this.bar() : null
                          ])
                        : null,
                    pictured
                        ? h("div", {class: "m-three-view-frame", style: {height: this.height || "340px"}}, [
                              h("canvas", {
                                  ref: "canvas",
                                  class: "m-three-view-canvas",
                                  tabindex: 0,
                                  role: "application",
                                  "aria-label": L("Picture to scale: the arrow keys turn it, + and - zoom, 0 shows all")
                              }),
                              this.state === "loading" ? h("div", {class: "m-three-view-wait"}, L("Drawing the picture")) : null
                          ])
                        : null
                ]),
                plain ? h("div", {key: "plain", class: "m-three-view-plain", role: "status"}, plain) : null,
                items.length
                    ? h(
                          "ul",
                          {key: "items", class: "m-three-view-items"},
                          items.map(item => this.item(item))
                      )
                    : null,
                more ? h("div", {key: "more", class: "m-three-view-rest"}, L("{count} more not shown", {count: more})) : null,
                h("div", {key: "said", class: "m-three-view-said", "aria-live": "polite"}, this.said)
            ])
        }
    }

    moqui.threeView = {read, component}
    qvt.registerLate("m-three-view", component)
})(globalThis)
