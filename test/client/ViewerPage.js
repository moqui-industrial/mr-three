// What BoxViewer.spec and acceptance/client/BoxPictures.spec have in their page before the viewers' scripts: the shell's parts that a viewer asks for,
// and mount(...views), which shows viewers in place of those there and waits until each is drawn or says that it cannot be.
{
    const at = "/files/component/mr-three/screen/threestatic/"
    const here = address => address.replace(location.origin, "").replace(/^\/threestatic\//, at)
    const ask = window.fetch
    window.fetch = (what, options) => ask(here(typeof what === "string" ? what : what.url), options)
    const style = moqui.loadStylesheet
    moqui.loadStylesheet = href => style(here(href))
    moqui.config = {three: {base: at, world: false}}
    // a user who may enter the village, on another page of it (js/three-boot.js)
    const config = Object.assign(document.createElement("script"), {type: "application/json", id: "moqui-config"})
    config.textContent = JSON.stringify({three: {base: "/none/", world: true}})
    document.body.append(config)
    moqui.webrootVue = {addUrlListener() {}, currentLinkUrl: "/qapps/village/Viewers"}
    const parts = (window.parts = {})
    moqui.qvt = {registerLate: (name, part) => (parts[name] = part)}
    window.warned = []
    console.warn = (...words) => warned.push(words.join(" "))
    window.wait = time => new Promise(done => setTimeout(done, time))
    // a frame of the page's, in which a picture that woke itself is drawn before this is done
    const frame = window.requestAnimationFrame
    window.nextFrame = () => new Promise(done => frame(done))
    // the camera takes a quarter of a second for a way: on the clock of its frames that is a tenth of it here
    window.requestAnimationFrame = call => frame(now => call(now * 10))
    // until its end() what is drawn is counted, not painted: in software the first time with each shader is what takes long
    window.unpainted = () => {
        const {prototype} = WebGL2RenderingContext,
            names = ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"],
            kept = names.map(name => prototype[name]),
            counted = {calls: 0, end: () => names.forEach((name, at) => (prototype[name] = kept[at]))}
        for (const name of names) prototype[name] = () => void counted.calls++
        return counted
    }
    window.until = async test => {
        for (let at = 0; at < 1600 && !test(); at++) await wait(0)
        return !!test()
    }
    // mounts viewers in place of those there: each as {el, view (the component), picture}
    let app = null
    window.leave = () => (app && app.unmount(), (app = null))
    // a viewer is given its view, or with an address the url of one
    window.mount = async (...views) => {
        leave()
        app = Vue.createApp({
            data: () => ({views}),
            render() {
                const viewer = Vue.resolveComponent("m-three-view")
                const given = view => (view.startsWith("/") ? {url: view} : {view})
                return this.views.map((view, at) => Vue.h(viewer, {key: at, ref: "view" + at, height: "300px", ...given(view)}))
            }
        })
        app.use(Quasar)
        for (const name in parts) app.component(name, parts[name])
        window.root = app.mount("#app")
        const all = views.map((_, at) => root.$refs["view" + at])
        const settled = view =>
            view.phase === "failed" || (!view.asking && view.panel && view.phase === (view.pictured ? "drawn" : "text"))
        await until(() => all.every(settled))
        window.shown = all.map(view => ({el: view.$el, view, root, picture: view.picture}))
        return shown
    }
}
