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
// On every page of the shell for a user who may enter the village (screen-extend/…/qapps.xml): keeps the town behind the page
// once it is entered, and joins the two. A screen opened anywhere (a link, the palette, Back, a pasted address) opens framed
// over the town with the person at that app's building, and choosing a building opens its app. The engine loads when the village
// is first entered, never before.
;(function (root) {
    "use strict"
    const doc = root.document,
        moqui = root.moqui
    const node = doc && doc.getElementById("moqui-config")
    let settings = null
    try {
        settings = node && JSON.parse(node.textContent).three
    } catch (err) {
        console.error("The village's settings were not read", err)
    }
    if (!moqui || !settings || !settings.world) return

    // the town's own page; any other screen under /village, the map among them, is framed over it, as an app's is. The village's own
    // address says nothing: it opens the map or the town, and each of the two then says so (their pages call sync)
    const TOWN = /^\/q?apps\/village\/Town\/?$/,
        UNDECIDED = /^\/q?apps\/village\/?$/,
        // the village as text, which is read again in place by what is pressed in it
        TEXT = /^\/q?apps\/village\/(Directory|Room)\/?$/,
        PAGE = ".m-layout-page",
        FIELD = "input, textarea, select, [contenteditable]"
    // what the town's address names: the house whose room it is, or the guided walk to begin; or ""
    const askedIn = (url, name) => {
        const asked =
            new URLSearchParams(
                String(url || "")
                    .split("#")[0]
                    .split("?")[1] || ""
            ).get(name) || ""
        return /^[a-z][\w-]*$/.test(asked) ? asked : ""
    }
    const keyOf = name => (typeof moqui.scopedKey === "function" ? moqui.scopedKey(name) : name)
    const KEY = keyOf("three.village"),
        LEVEL = keyOf("three.level"),
        MEASURED = keyOf("three.measured")
    const t = text => moqui.t(text)
    const vm = () => moqui.webrootVue
    const linkBase = () => (vm() ? vm().linkBasePath : "/qapps")
    const page = () => doc.querySelector(PAGE)
    const here = () => (vm() && vm().currentLinkUrl) || root.location.pathname + root.location.search
    const phone = root.matchMedia("(max-width: 599.98px)")
    // the place in the town, for this tab and its user: who signs in next in the tab begins as in any other
    const userId = () => (vm() && vm().userId) || ""
    let isSignedOut = false
    const store = {
        read() {
            try {
                const kept = JSON.parse(root.sessionStorage.getItem(KEY)) || {}
                return kept.user === userId() ? kept : {}
            } catch (err) {
                return {}
            }
        },
        write(values) {
            if (isSignedOut) return
            try {
                root.sessionStorage.setItem(KEY, JSON.stringify(Object.assign(store.read(), values, {user: userId()})))
            } catch (err) {
                /* a full or refused store: the place is not kept */
            }
        },
        forget() {
            isSignedOut = true
            root.sessionStorage.removeItem(KEY)
        }
    }
    // the level of detail is the device's
    const device = {
        read(name) {
            try {
                return root.localStorage.getItem(name) || ""
            } catch (err) {
                return ""
            }
        },
        write(name, value) {
            try {
                if (value) root.localStorage.setItem(name, value)
                else root.localStorage.removeItem(name)
            } catch (err) {
                /* chosen or measured again next time */
            }
        }
    }
    const classes = names =>
        ["m-three-on", "m-three-town", "m-page-framed"].forEach(name => doc.body.classList.toggle(name, names.includes(name)))

    // what was typed or chosen in the page since it opened, by its fields and forms: Esc does not throw it away. What is kept at once
    // ([data-three-kept]) is not lost
    let typed = new Set()
    const edited = field => {
        if (!three.framed || !field || !field.closest || !field.closest(PAGE) || field.closest("[data-three-kept]")) return
        typed.add(field.closest("form") || field)
    }
    // a box, a switch or a list of the shell's is no field of the browser's and says nothing of a change
    const CHOICES = "[role=checkbox], [role=radio], [role=switch]"
    const onChosen = event => {
        const {target, type, key} = event
        if (!target || !target.closest || (type === "keyup" && key !== " " && key !== "Enter")) return
        const choice = target.closest(CHOICES),
            // an option hangs over the page, in a list that a field of the page names
            list = target.closest("[role=option]") && target.closest("[role=listbox]")
        if (choice && choice.getAttribute("aria-disabled") !== "true") edited(choice)
        if (list && list.id) edited(doc.querySelector(PAGE + ' [aria-controls="' + CSS.escape(list.id) + '"]'))
    }
    doc.addEventListener("input", event => edited(event.target), true)
    doc.addEventListener("change", event => edited(event.target), true)
    doc.addEventListener("click", onChosen, true)
    doc.addEventListener("keyup", onChosen, true)
    doc.addEventListener("submit", event => typed.delete(event.target), true)
    const isEdited = () => [...typed].some(one => one.isConnected)

    // a dialog that opens while Esc is down takes its release as its own and closes again, so it waits for that
    let isEscDown = false,
        afterEsc = null
    const onEsc = event => {
        if (event.key !== "Escape") return
        isEscDown = event.type === "keydown"
        if (!isEscDown && afterEsc) root.setTimeout(afterEsc)
        if (!isEscDown) afterEsc = null
    }
    doc.addEventListener("keydown", onEsc, true)
    doc.addEventListener("keyup", onEsc, true)
    root.addEventListener("blur", () => {
        isEscDown = false
        afterEsc = null
    })

    let failures = 0
    const three = (moqui.three = {
        settings,
        village: null,
        // why the village did not open, for the console, and one sentence for the person, which the map shows
        failed: "",
        said: "",
        // whether this user may not enter any more: then there is no map to go to
        refused: false,
        loading: null,
        // whether a screen is framed over the town, and which
        framed: false,
        path: "",
        // the house whose room the person is in, by the town's address: a screen that opens over the room leaves them there
        room: "",
        // a guided walk that the address asks for, until it has begun
        walk: "",
        store,
        listeners: new Set(),
        changed() {
            three.listeners.forEach(listener => {
                try {
                    listener(three)
                } catch (err) {
                    console.error("village", err)
                }
            })
        },
        isTown: url => TOWN.test(String(url || "").split(/[?#]/)[0]),
        townUrl: () => linkBase() + "/village/Town",
        roomUrl: house => three.townUrl() + (house ? "?room=" + encodeURIComponent(house) : ""),
        mapUrl: () => linkBase() + "/village/Map",

        /** The level of detail chosen for this device, high, medium or low, or "" where it is measured. */
        level: () => device.read(LEVEL),
        /** Another choice; "" measures when the town is seen next. */
        setLevel(level) {
            device.write(LEVEL, level)
            device.write(MEASURED, "")
        },
        /** What measuring found, or "" until it has. */
        measured: () => device.read(MEASURED),
        setMeasured: level => device.write(MEASURED, level),

        /** Where the town's modules are, its page's too. The browser keeps a module that failed, and all that import it, as failed, so
         *  after a failure they are asked for at another address. */
        base: () => settings.base.replace(/~v=\w+/, failures ? "$&." + failures : "$&"),

        // the engine, once: a failure is said, not kept, and leaves the page as it is
        enter() {
            if (three.village) return Promise.resolve(three.village)
            if (three.loading) return three.loading
            // asked for beside the engine, which takes longer
            const kept = moqui.threeTown && moqui.threeTown.user === userId()
            three.askedAt = performance.now()
            three.asked = kept ? null : moqui.request(three.mapUrl() + "/town")
            if (three.asked) three.asked.catch(() => {})
            // it can be left while it loads, and entered again before that has ended
            const isWanted = () => three.loading === load
            const load = import(three.base() + "js/village.mjs")
                .then(part => part.open(three, isWanted))
                .then(village => {
                    if (!isWanted()) {
                        village.close()
                        return null
                    }
                    three.village = village
                    three.failed = three.said = ""
                    three.refused = false
                    store.write({on: true})
                    three.loading = null
                    three.sync(here())
                    three.changed()
                    return village
                })
                .catch(err => {
                    if (isWanted())
                        three.fail(
                            err,
                            err && err.code === "webgl"
                                ? t("This browser cannot draw the town, so here is the map.")
                                : t("The town did not open, so here is the map.")
                        )
                    return null
                })
            return (three.loading = load)
        },
        /** The village is over for now: the page is as without it, and the map stands in for the town with a sentence that says why. */
        fail(err, said) {
            console.error("The village is closed", err)
            failures++
            three.failed = String((err && err.message) || err)
            three.refused = !!err && err.code === "refused"
            const wasTown = three.isTown(three.path)
            // behind another screen nobody misses it, and the map is not there to say so
            three.said = (wasTown && said) || ""
            three.leave()
            if (wasTown && !three.refused && vm()) vm().setUrl(three.mapUrl())
        },
        leave() {
            store.write({on: false, room: ""})
            three.room = ""
            release()
            if (three.village) three.village.close()
            three.village = null
            three.changed()
        },
        /** Out of the 3D world, as the person asks for it: a screen that is open over the town is then the page alone, as it is, with what was
         *  typed in it; from the town itself they come to the map. */
        exit() {
            const isTown = three.isTown(three.path)
            three.leave()
            if (isTown && vm()) vm().setUrl(three.mapUrl())
            else if (page()) focusOn(page())
            root.dispatchEvent(new Event("resize"))
        },
        /** One place is drawn at a time: while the person is in a meeting (venue.mjs) the town is closed, and it is there again where
         *  they left it as the meeting is over. */
        aside(path) {
            three.path = path
            if (three.village) {
                three.village.goInto(moqui.threeVenue.meeting.place.chatRoomId)
                three.village.close()
                three.village = null
                three.changed()
            }
            release({isStaged: true})
        },
        // the page and the place agree: the town's own page shows the town alone, any other screen is framed over it
        sync(url) {
            const path = String(url || "").split(/[?#]/)[0],
                isTown = TOWN.test(path)
            if (!path || UNDECIDED.test(path)) return
            if (moqui.threeVenue && moqui.threeVenue.isOn) {
                three.aside(path)
                return
            }
            const isOther = path !== three.path,
                wasTown = three.isTown(three.path)
            three.path = path
            if (isTown) {
                three.room = askedIn(url, "room")
                three.walk = askedIn(url, "walk")
                store.write({room: three.room})
            }
            if (isOther) typed = new Set()
            // not entered, or left before it was there
            if (!isTown && !three.village && !store.read().on) {
                release()
                return
            }
            // the town is to be seen from here on, also behind a page that was loaded anew, whose address says nothing of it: no recording
            // of the page goes on (docs/tools/Monitoring.md of the framework, Private paths)
            if (moqui.rum && moqui.rum.endReplay) moqui.rum.endReplay()
            classes(isTown ? ["m-three-on", "m-three-town"] : ["m-three-on", "m-page-framed"])
            three.framed = !isTown
            unlisten()
            if (!isTown && moqui.back) three.offBack = moqui.back.push(three.back, page(), () => three.framed)
            if (isOther && page()) page().scrollTop = 0
            root.dispatchEvent(new Event("resize"))
            if (three.village) {
                three.village.at(path, isTown, three.room)
                if (!isTown && wasTown) focusPage(path, String(url).split("#")[1])
            } else if (isTown) three.enter()
            else enterSoon()
            showBar()
            showExit(true)
        },
        open(app) {
            if (vm()) vm().setUrl(linkBase() + "/" + app)
        },
        closeScreen() {
            if (vm()) vm().setUrl(three.roomUrl(three.room))
        },
        goIn(house) {
            if (vm()) vm().setUrl(three.roomUrl(house))
        },
        /** The walk has begun: the address asks for it no more. */
        begun() {
            three.walk = ""
            const url = three.roomUrl(three.room)
            root.history.replaceState(root.history.state, "", url)
            if (vm()) vm().setUrl(url, null, null, false)
        },
        /** Out of the room. replace: the address of the room is not one to come back to. */
        goOut({replace = false} = {}) {
            if (!replace || !three.isTown(three.path)) {
                if (three.isTown(three.path) && vm()) vm().setUrl(three.townUrl())
                else store.write({room: (three.room = "")})
                return
            }
            root.history.replaceState(root.history.state, "", three.townUrl())
            if (vm()) vm().setUrl(three.townUrl(), null, null, false)
        },
        /** Esc or Back over an open screen. Nothing happens in a field that was typed in, and what was typed elsewhere is asked about. */
        back() {
            const active = doc.activeElement
            if (!isEdited()) {
                three.closeScreen()
                return
            }
            if (active && active.matches(FIELD) && active.closest(PAGE)) return
            if (isEscDown) afterEsc = ask
            else ask()
        }
    })
    function ask() {
        if (three.framed)
            vm()
                .$q.dialog({
                    title: three.room ? t("Back to the room?") : t("Back to the town?"),
                    message: t("What you typed here is not saved."),
                    ok: {label: t("Leave"), noCaps: true, unelevated: true},
                    cancel: {label: t("Stay"), noCaps: true, flat: true}
                })
                .onOk(() => three.closeScreen())
    }
    function unlisten() {
        if (three.offBack) three.offBack()
        three.offBack = null
    }
    /** The page as it is without the town; what still loads of it is not waited for. isStaged: another place is drawn behind the page by now, which frames it. */
    function release({isStaged = false} = {}) {
        three.loading = null
        three.framed = false
        if (!isStaged) classes([])
        unlisten()
        showBar()
        showExit(false)
    }
    /** The way out in the shell's header, beside the path of the screen, for as long as the town is behind the page. */
    function showExit(isOn) {
        const {shellIndicators} = moqui
        if (!shellIndicators) return
        if (isOn)
            shellIndicators.set("threeExit", {
                label: t("Exit 3D Overlay"),
                icon: "sym_o_view_in_ar_off",
                place: "screen",
                action: three.exit
            })
        else shellIndicators.remove("threeExit")
    }
    // a page that is loaded again over the town comes first; on a phone it covers the town, which can wait for the way back
    function enterSoon() {
        if (three.framed && !three.village && !phone.matches)
            (root.requestIdleCallback || root.setTimeout)(() => three.framed && three.enter())
    }
    phone.addEventListener("change", enterSoon)
    // the way back over a framed page, which is there before the town is, and on a phone without it
    let bar = null,
        coming = null
    function showBar() {
        if (bar) bar.update()
        else if (three.framed && !coming)
            coming = import(three.base() + "js/hud.mjs")
                .then(({returnBar}) => {
                    bar = returnBar(three)
                })
                .catch(err => {
                    coming = null
                    console.error("The way back to the town is not shown", err)
                })
    }

    // a screen opened from the town takes the focus to its heading when it is there, to the one with the id that its address ends with where
    // it has that, or to the page where it has none, unless something in it or over it has taken the focus by then
    function focusPage(path, id) {
        const since = Date.now()
        let idle = 0
        ;(function wait() {
            if (three.path !== path || !three.framed) return
            const active = doc.activeElement,
                frame = page(),
                // the town's own page stands there, with the name that was chosen, until the screen comes
                isTown = !frame || !!frame.querySelector("[data-three-controls]")
            if (!isTown && active && active !== doc.body && active.getClientRects().length) return
            const isLoading = isTown || !!(vm() && vm().loading),
                named = !isLoading && id && frame.querySelector("#" + CSS.escape(id)),
                heading =
                    named ||
                    (!isLoading &&
                        [...frame.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]")].find(
                            one => one.getClientRects().length
                        ))
            idle = isLoading ? 0 : idle + 1
            if (heading || (frame && (idle > 8 || Date.now() - since > 8000))) {
                focusOn(heading || frame)
                if (named) named.scrollIntoView()
                return
            }
            root.setTimeout(wait, 60)
        })()
    }
    function focusOn(target) {
        if (!target.matches("a[href], button, input") && !target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1")
        target.focus({preventScroll: true})
    }

    // a control of a page of text is gone once the page is read again: the focus goes on at the walk that it opened, else at what was done, else
    // at what stands in its place, unless something has taken it by then
    let followed = null
    function follow(control) {
        const {path} = three,
            {focusBack} = moqui,
            place = focusBack && focusBack.place(control),
            walk = askedIn(control.getAttribute("href"), "townWalk"),
            mine = (followed = {})
        let since = Date.now()
        ;(function wait() {
            if (followed !== mine || three.path !== path || Date.now() - since > 8000) return
            // it may ask first
            if (doc.querySelector(".q-dialog")) since = Date.now()
            const active = doc.activeElement,
                isLost = !active || active === doc.body,
                opened = walk && doc.getElementById("TownWalk-" + walk)
            let target = null
            if (opened && (isLost || active === control)) target = opened
            else if (!walk && isLost && !control.isConnected && !(vm() && vm().loading))
                target = doc.getElementById("TownDone") || (place && focusBack.find(place, true))
            if (target && target.closest(PAGE)) {
                focusOn(target)
                target.scrollIntoView({block: "nearest"})
            } else if (isLost || active === control || control.contains(active)) root.setTimeout(wait, 60)
        })()
    }
    doc.addEventListener("click", ({target}) => {
        const control = TEXT.test(three.path) && target.closest && target.closest(PAGE + " :is(a[href], button)")
        if (control) follow(control)
    }, true) // prettier-ignore

    // "Who is here" and "Ask" on the pages of text (screen/village/Directory.xml, Room.xml), which come with the first of them
    if (moqui.qvt && moqui.qvt.registerLate && root.Vue) {
        const late = (name, file, part) =>
            moqui.qvt.registerLate(
                name,
                root.Vue.defineAsyncComponent(() => import(three.base() + "js/" + file).then(module => module[part]))
            )
        late("m-three-who", "seen.mjs", "WhoIsHere")
        late("m-three-ask-one", "ask.mjs", "AskOne")
        late("m-three-ask-help", "ask.mjs", "AskHelp")
    }

    // the shell mounts once its catalog is there, which this script does not wait for
    const started = Date.now()
    ;(function wait() {
        const shell = vm()
        if (!shell || !shell.addUrlListener) {
            if (Date.now() - started < 30000) root.setTimeout(wait, 60)
            else console.error("The village waits for a shell that did not start")
            return
        }
        if (moqui.beforeLogoutHooks) moqui.beforeLogoutHooks.add(() => store.forget())
        shell.addUrlListener(url => three.sync(url))
        three.room = store.read().room || ""
        three.sync(here())
    })()
})(globalThis)
