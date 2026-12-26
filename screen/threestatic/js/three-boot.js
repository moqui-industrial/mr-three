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

    // the town's own page; any other screen under /village, the map it opens on among them, is framed over it, as an app's is
    const TOWN = /^\/q?apps\/village\/Spike\/?$/
    const KEY = typeof moqui.scopedKey === "function" ? moqui.scopedKey("three.village") : "three.village"
    const store = {
        read() {
            try {
                return JSON.parse(root.sessionStorage.getItem(KEY)) || {}
            } catch (err) {
                return {}
            }
        },
        write(values) {
            try {
                root.sessionStorage.setItem(KEY, JSON.stringify(Object.assign(store.read(), values)))
            } catch (err) {
                /* a full or refused store: the place is not kept */
            }
        }
    }
    const vm = () => moqui.webrootVue
    const classes = names =>
        ["m-three-on", "m-three-town", "m-page-framed"].forEach(name => doc.body.classList.toggle(name, names.includes(name)))

    let failures = 0
    const three = (moqui.three = {
        settings,
        village: null,
        failed: "",
        loading: null,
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
        townUrl: () => (vm() ? vm().linkBasePath : "/qapps") + "/village/Spike",

        // the engine, once: a failure is said, not kept, and leaves the page as it is. The browser keeps a module that failed as it
        // ran, and all that import it, as failed, so after one they are asked for again at another address
        enter() {
            if (three.village) return Promise.resolve(three.village)
            return (
                three.loading ||
                (three.loading = import(settings.base.replace(/~v=\w+/, failures ? "$&." + failures : "$&") + "js/village.mjs")
                    .then(part => part.open(three))
                    .then(village => {
                        three.village = village
                        three.failed = ""
                        store.write({on: true})
                        three.sync((vm() && vm().currentLinkUrl) || root.location.pathname)
                        return village
                    })
                    .catch(err => {
                        console.error("The village did not open", err)
                        three.failed = String((err && err.message) || err)
                        failures++
                        classes([])
                        store.write({on: false})
                        return null
                    })
                    .finally(() => {
                        three.loading = null
                        three.changed()
                    }))
            )
        },
        leave() {
            store.write({on: false})
            classes([])
            if (three.offBack) three.offBack()
            three.offBack = null
            if (three.village) three.village.close()
            three.village = null
            three.changed()
        },
        // the page and the place agree: the town's own page shows the town alone, any other screen is framed over it
        sync(url) {
            const path = String(url || "").split(/[?#]/)[0],
                town = TOWN.test(path)
            if (!three.village) {
                if (town || store.read().on) three.enter()
                return
            }
            classes(town ? ["m-three-on", "m-three-town"] : ["m-three-on", "m-page-framed"])
            if (three.offBack) {
                three.offBack()
                three.offBack = null
            }
            if (!town && moqui.back)
                three.offBack = moqui.back.push(() => three.closeScreen(), doc.querySelector(".m-layout-page"))
            three.village.at(path, town)
            root.dispatchEvent(new Event("resize"))
        },
        open(app) {
            if (vm()) vm().setUrl(vm().linkBasePath + "/" + app)
        },
        closeScreen() {
            if (vm()) vm().setUrl(three.townUrl())
        }
    })

    // the shell mounts once its catalog is there, which this script does not wait for
    const started = Date.now()
    ;(function wait() {
        const shell = vm()
        if (!shell || !shell.addUrlListener) {
            if (Date.now() - started < 30000) root.setTimeout(wait, 60)
            else console.error("The village waits for a shell that did not start")
            return
        }
        shell.addUrlListener(url => three.sync(url))
        three.sync(shell.currentLinkUrl || root.location.pathname)
    })()
})(globalThis)
