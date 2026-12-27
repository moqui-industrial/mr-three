// The public pages behind the counters of the rooms (plan/impl-initial.md, A5), opened for real, on the site the suite names and
// WalkPeople publishes: each counter of each layout leads to the page its words promise, for who is not signed in and for a customer; and
// signing in there, from the invoices and from a search, comes back to that page. The links name the site's own host, by https; the
// server of the test answers for that host at its own port. How a counter is chosen in a room is RoomWalks', and which counters are closed
// is Rooms'. The customer is the demo data's contact for invoices. With --param shots=true it saves a picture of each page.
const HOUSES = ["barn", "counting", "bargain", "proofyard", "markethall", "printyard", "mending", "scales"],
    CUSTOMER = "joedist.payer"
/** What is to be on the page of each counter, by its id: the heading, and what a search is set to or the tabs of the list. */
const PAGES = {
    invoices: {label: "My invoices", heading: "Invoices", show: "", tabs: ""},
    quotes: {label: "My quotes", heading: "My quotes", show: "", tabs: ""},
    issues: {label: "Search issues", heading: "Search", show: "Issues", tabs: ""},
    mergeRequests: {label: "Search merge requests", heading: "Search", show: "Merge requests", tabs: ""},
    checks: {label: "Search merge requests", heading: "Search", show: "Merge requests", tabs: ""},
    smithy: {label: "Open Smithy", heading: "Biziwork Retail Store", show: "", tabs: "All Repositories Groups Components"},
    shop: {label: "Visit the shop", heading: "Pneumatic Memo Express", show: "", tabs: ""},
    broadsheets: {label: "Subscribe to news", heading: "Subscribe to Biziwork Retail & Wholesale", show: "", tabs: ""},
    help: {label: "Help and my cases", heading: "Help from Biziwork Retail & Wholesale", show: "", tabs: ""},
    suppliers: {label: "For suppliers", heading: "Supplier documents", show: "", tabs: ""}
}
let counters

const promised = () => counters.map(({id}) => ({id, status: 200, ...PAGES[id]}))
const visitor = () => browser.newPage({viewport: {width: 1100, height: 760}, timeout: 20})
/** What the page a counter opens says it is, beside the counter's own words; and all its text. */
function open(page, {id, label, url}, who) {
    const {status} = page.goto(url.replace(/^https:\/\/([^/]+)/, "http://$1:" + server.port))
    if (params.shots) page.screenshot(`${who}-${id}`)
    const {text, ...said} = page.evaluate(() => {
        const textOf = one => (one?.innerText || "").replace(/\s+/g, " ").trim()
        return {
            heading: textOf(document.querySelector("h1")),
            show: textOf(document.querySelector("#SmithySearch [name=kind]")?.selectedOptions[0]),
            tabs: textOf(document.querySelector("main nav")),
            text: document.body.innerText
        }
    })
    return {text, page: {id, status, label, ...said}}
}
/** Sign in as the customer by the link on the page that is open; the paths before and after. */
function signIn(page) {
    const path = () => page.evaluate(() => location.pathname),
        from = path()
    page.getByRole("link", {name: "Sign in", exact: true}).last().click()
    page.waitFor(() => /\/Login$/.test(location.pathname))
    page.getByLabel("Email or username", {exact: true}).fill(CUSTOMER)
    page.getByLabel("Password", {exact: true}).fill("moqui")
    page.getByRole("button", {name: "Sign in", exact: true}).click()
    page.waitFor(() => !/\/Login$/.test(location.pathname))
    return [from, path()]
}

spec({
    timeout: 90,
    setupSpec() {
        const staff = session({user: "john.doe"})
        counters = HOUSES.flatMap(house => staff.get("/apps/village/Town/room?house=" + house).json().counters)
    }
})

feature("each counter opens the page its words promise, for who is not signed in", {
    when() {
        const page = visitor()
        return {answers: counters.map(counter => open(page, counter, "visitor"))}
    },
    then({answers}) {
        assert.deepEqual(counters.map(({id}) => id), Object.keys(PAGES)) // prettier-ignore
        // the site's own host, and nothing of the one the town is on
        counters.every(({url}) => url.split("/", 3).join("/") === "https://shop.zizi.localhost")
        assert.deepEqual(answers.map(({page}) => page), promised()) // prettier-ignore
        const {text} = answers.find(({page}) => page.id === "invoices")
        text.includes("Sign in to see the invoices of your organization")
        !/Invoice \d+/.test(text)
    }
})

feature("signing in at a counter's page comes back to it, and a customer finds the same pages, with the invoices sent to them", {
    when() {
        const of = id => counters.find(counter => counter.id === id),
            back = ["issues", "invoices"].map(id => {
                const page = visitor()
                open(page, of(id), "visitor")
                return {page, ways: signIn(page)}
            })
        return {ways: back.map(({ways}) => ways), answers: counters.map(counter => open(back[1].page, counter, "customer"))}
    },
    then({ways, answers}) {
        // what of its address the site keeps through a sign-in is the site's own matter
        assert.deepEqual(ways, [["/code/-/search", "/code/-/search"], ["/billing/Invoices", "/billing/Invoices"]]) // prettier-ignore
        assert.deepEqual(answers.map(({page}) => page), promised()) // prettier-ignore
        const {text} = answers.find(({page}) => page.id === "invoices")
        !text.includes("Sign in")
        !!text.match(/Invoice \d+[\s\S]*Total \$/)
    }
})
