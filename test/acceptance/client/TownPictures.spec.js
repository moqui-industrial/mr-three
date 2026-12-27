// Pictures of the town in the live client, from fixed places: what it is judged by when its scenery, its light or its layout changes.
// It checks only that each is drawn and what a view costs with everything in it; whether it looks right is for whoever opens them. By
// hand, from the repository's root:
//   target/debug/moqui test-client mr-three --acceptance --serve --spec TownPictures --out target/town-pictures
// --param views=gate,square takes some of them, --param size=375x812 another size, --param light=dark one light, --param level=low
// another level, --param all=true the page over the town too, --param paths=full the paths of the business (procurement,improvement for two),
// --param people=50 as many made-up people in the streets, who then walk, and with --param gathered=true all of them about the person,
//   (the most a view has: --param people=50 --param street=holiday --param paths=full, also gathered, when what is drawn in the streets changes),
// --param gray=true all of it without color: what then looks alike differs by color alone, and needs a shape, a line or a lightness of its own.
// The pictures in plan/ are three of these by day, as JPEG (sips -s format jpeg -s formatOptions 80 <png> --out <jpg>), and are taken again
// when the town has changed, each with an --out of its own, as the first two are both saved as town-gate-day.png:
// --param street=holiday (or event) as much on the handcarts, the boards, the signs and the ridge as there can be, with the bunting of such a day,
// --param street=failed as much, but what the job board, the hourglass and the beacon say could not be read.
//   millrace-arrival.jpg        --param light=day --param views=gate --param size=1600x900
//   millrace-arrival-names.jpg  --param light=day --param views=gate --param all=true
//   millrace-from-above.jpg     --param light=day --param views=town --param paths=full --param size=1600x900
// people who walk have every picture wait for them
spec({timeout: params.people ? 480 : 180})
const PLACES = {
    // [where the person stands, how far the camera is, the way it looks in degrees: 0 is north, 90 west]; the gate's is the view of whoever arrives
    gate: [[0, 38.8], 12, -5.7],
    square: [[0, 3], 14, 0],
    "square-from-above": [[0, 6], 45, 0],
    market: [[0.5, 20], 12, -45],
    // the counting house with its coin, across from the repair shed; and the barn's door with the plates of its stops
    "mill-lane": [[28.8, 2.4], 12, 180],
    "barn-door": [[32, -11], 12, -90],
    landing: [[45.8, 1.5], 12, 0],
    "landing-to-town": [[46, -6], 14, 45],
    mill: [[30.8, -22], 12, -45],
    "post-lane": [[-14, 2.4], 13, 90],
    // the arch beside the proof yard, the yard of the works behind it, and the other arch toward the mill
    "works-wall": [[5.5, -19], 13, 0],
    works: [[-5, -33.5], 18, 0],
    "works-to-mill": [[12, -36], 12, -90],
    forum: [[-3, 35], 12, 45],
    door: [[20, -2.6], 8, 0],
    // the boards of the square, a cart from near by, and the terrace over the roofs of the works
    boards: [[-8.6, -5.4], 9, 0],
    cart: [[34.6, -14.2], 7, 60],
    ridge: [[5, -40], 24, 0],
    // the dearest of the town: the most triangles, and the most calls
    "post-to-market": [[-24, 0], 40, 270],
    "west-corner": [[-25, 25], 12, 315],
    // all of it, from the gate to the ridge
    town: [[5, 6], 100, 0],
    map: [[-2, 0], 160, 0]
}
const [width, height] = (params.size || "1280x720").split("x").map(Number),
    names = (params.views || Object.keys(PLACES).join()).split(","),
    lights = params.light ? [params.light] : ["day", "dark"]

feature("the town is drawn from each place, by day and in the evening, within the calls and triangles of a view", {
    when() {
        const page = browser.newPage({user: "john.doe", viewport: {width, height}, timeout: 30})
        page.allowProblems(/userPhoto\?userId=|GPU stall|GL Driver/)
        page.goto("/qapps/village/Town")
        page.waitFor(() => !!(window.moqui && moqui.three && moqui.three.village))
        // a chosen level is not judged by how slow this browser draws
        page.evaluate(level => moqui.three.village.setLevel(level), params.level || "high")
        page.waitFor(() => moqui.three.village.isFull && moqui.three.village.paths.length && moqui.three.village.standing.isRead)
        page.evaluate(
            ({all, gray, paths, street, people, isGathered}) => {
                const {village} = moqui.three
                if (street) {
                    const {objects} = village.town,
                        idsOf = wanted => objects.filter(({kind}) => kind === wanted).map(({id}) => id),
                        heap = value => ({state: "ok", value, late: value > 9 ? value / 4 : 0}),
                        orFailed = reading => (street === "failed" ? {state: "failed", value: null} : reading)
                    village.standing.show({
                        handoffs: idsOf("handcart").map((cart, at) => ({
                            cart,
                            ...(at === 6 ? {state: "failed"} : heap([3, 12, 40, null][at % 4]))
                        })),
                        jobs: {
                            lists: [orFailed({})],
                            slips: Array.from({length: 8}, (_, at) => ({title: "", late: at % 3 === 1})),
                            more: 4
                        },
                        day: {holiday: street === "holiday" ? {title: "A holiday"} : null, events: [{title: "An event"}]},
                        terrace: {organization: {name: "Ziziwork Retail"}, month: orFailed(heap(1)), checks: orFailed(heap(8))},
                        signs: idsOf("sign").map((place, at) => ({place, title: "", value: [1284, 73.5, 12650000, null][at]}))
                    })
                    village.standing.pause()
                }
                village.setStill(!people)
                // kept from an earlier run or not, these are on and no other
                for (const {id} of village.paths) if (village.chosen.includes(id)) village.togglePath(id)
                paths.forEach(id => village.togglePath(id))
                const style = document.createElement("style")
                if (!all) style.textContent = "body > :not(.m-three-canvas) {visibility: hidden !important}"
                if (gray) style.textContent += "html {filter: grayscale(1)}"
                document.head.append(style)
                window.standAt = async ([at, distance, degrees], dark) => {
                    const {walker, world} = village,
                        yaw = (degrees * Math.PI) / 180
                    if (world.dark !== dark) world.setDark(dark)
                    walker.stand(at, yaw + Math.PI)
                    world.look({distance, yaw}, true)
                    if (people) await village.people(people, {isGathered})
                    world.wake()
                    await new Promise(done => setTimeout(done, 400))
                    const {calls, triangles} = world.renderer.info.render
                    return {calls, triangles}
                }
            },
            {
                all: !!params.all,
                gray: !!params.gray,
                street: params.street,
                people: +(params.people || 0),
                isGathered: params.gathered === "true",
                paths: (params.paths || "").split(",").filter(Boolean)
            }
        )
        const costs = {}
        for (const light of lights)
            for (const name of names) {
                costs[`${name} ${light}`] = page.evaluate(({place, dark}) => standAt(place, dark), {
                    place: PLACES[name],
                    dark: light === "dark"
                })
                page.screenshot(`town-${name}-${light}`)
            }
        return {costs}
    },
    then({costs}) {
        for (const [view, {calls, triangles}] of Object.entries(costs)) {
            log.warn(`${view}: ${calls} calls, ${triangles} triangles`)
            assert.ok(calls > 10 && calls <= 150 && triangles <= 300000, `${view}: ${calls} calls, ${triangles} triangles`)
        }
    }
})
