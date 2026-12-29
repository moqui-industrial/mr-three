/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// What waits for a person on the public site, as the counters in the front of a room say it: how many invoices, quotes, cases, returns and
// orders of their own, or of whom they act for there (Mantle's get#PortalCounts), each with the way to the page of the site that lists them.
//
// - Numbers alone. No title, amount or name of a record comes here, and nothing at all for who acts for nobody, as most who work here.
// - What is asked is this file's own table, by the house's app and the counter's id. No mod adds to it, and nothing of a request
//   goes into a call or an address: the site is the installation's (three@pass-site), the pages are the table's.
// - A counter is open as Room.js says it (countersOf), here and on its card, and only in the town's own houses.
// - Nothing is kept. Who no longer acts for somebody has no number the next time it is asked for, and a number that cannot be read is said
//   to be unavailable, never the one before.
// - These are no readings of the app: they have keys of their own (front.*), stand in no layout, and no normals are said of them.

// hemp: mr-three:outline/HouseRoom
const {kept, say, L, number, numberOf} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js"),
    {isThemselves} = ec.resource.script("component://mr-three/script/Entry.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    town = ec.resource.script("component://mr-three/script/Town.js"),
    {pageUrl} = ec.resource.script("component://mr-mantle/service/mantle/public/PublicApps.js")
// it loads this one too, inside a function as here
const roomParts = () => ec.resource.script("component://mr-three/script/Room.js")

const OFTEN = 300,
    LONGEST = 600
/** What is read at a counter, by the app of its house and its id: the service that counts, the app of the site and, by the name of the
 *  number, the page that lists what it counts and what is said of it: its label and the sentence for none, for one and for many. */
const COUNTERS = {
    Accounting: {
        invoices: {
            service: "mantle.account.PortalServices.get#PortalCounts",
            app: "billing",
            counts: {
                invoices: {
                    key: "front.invoices",
                    path: "/Invoices",
                    words: ["Your open invoices", "No invoice of yours is open", "One invoice of yours is open", "${count} invoices of yours are open"] // prettier-ignore
                }
            }
        }
    },
    Sales: {
        quotes: {
            service: "mantle.order.SalesPortalServices.get#PortalCounts",
            app: "sales",
            counts: {
                quotes: {
                    key: "front.quotes",
                    path: "/CustomerQuotes?state=open",
                    words: ["Your open quotes", "No quote of yours is open", "One quote of yours is open", "${count} quotes of yours are open"] // prettier-ignore
                }
            }
        }
    },
    CustomerService: {
        help: {
            service: "mantle.request.SupportCaseServices.get#PortalCounts",
            app: "support",
            counts: {
                cases: {
                    key: "front.cases",
                    path: "/MyCases",
                    words: ["Your open cases", "No case of yours is open", "One case of yours is open", "${count} cases of yours are open"] // prettier-ignore
                },
                returns: {
                    key: "front.returns",
                    path: "/MyReturns",
                    words: ["Your open returns", "No return of yours is open", "One return of yours is open", "${count} returns of yours are open"] // prettier-ignore
                }
            }
        }
    },
    Purchasing: {
        suppliers: {
            service: "mantle.order.SupplierPortalServices.get#PortalCounts",
            app: "supplier",
            counts: {
                quotes: {
                    key: "front.supplierQuotes",
                    path: "/SupplierHome",
                    words: ["Quotes asked of you", "No quote is asked of you", "One quote is asked of you", "${count} quotes are asked of you"] // prettier-ignore
                },
                orders: {
                    key: "front.supplierOrders",
                    path: "/SupplierHome",
                    words: ["Orders for you to acknowledge", "No order waits for you to acknowledge it", "One order waits for you to acknowledge it", "${count} orders wait for you to acknowledge them"] // prettier-ignore
                }
            }
        }
    }
}
/** The pages of the site that may be shown in a frame here, by its app: those that mr-pass lets be framed (FRAMED of its
 *  screen/Shared/Headers.js), which may run on another server. test/Counters.spec.js compares the two. */
const FRAMED = {
    billing: ["/Invoices"],
    sales: ["/CustomerQuotes"],
    support: ["/SupportHome", "/MyCases", "/MyReturns"],
    supplier: ["/SupplierHome"]
}
const canFrame = (app, path) => !!FRAMED[app]?.includes(path.split("?")[0])
/** Whether the installation wants pages of the site in a window of the village (three@pass-window). */
const hasWindow = () => ec.factory.getConfValue("three@pass-window") === "true"

/** The counters of a house of the town's own that lead somewhere, each as countersOf has it, with its place in the layout; of `app`, that of the house. */
function openAt(house) {
    const {app} = town.layout().houses.find(({id}) => id === house) || {},
        placed = (app && !mods.isOfMod(house, town.WORLD) && town.room(house)?.json.counters) || []
    if (!placed.length) return {app, open: []}
    return {app, open: roomParts().countersOf(app, placed).map(one => ({...one, place: placed.find(({id}) => id === one.id)}))} // prettier-ignore
}
const tableOf = (app, counter) => (Object.hasOwn(COUNTERS, app || "") && COUNTERS[app][counter]) || null
const numbersOf = table => Object.entries(table?.counts || {}).map(([name, number]) => ({name, ...number}))
/** The address of a page of the site, which is the installation's own. */
function addressOf(app, path) {
    const artifacts = ec.artifactExecution,
        already = artifacts.authzLocked() || artifacts.disableAuthz()
    try {
        return pageUrl(ec.factory.getConfValue("three@pass-site"), app, path)
    } finally {
        if (!already) artifacts.enableAuthz()
    }
}

/** The page that a counter opens, or with a key the one that lists what this counts: {app, path, title, url}. Null for what is not there. */
function pageAt(house, counter, key) {
    const {app: of, open} = openAt(house),
        found = open.find(({id}) => id === counter)
    if (!found) return null
    if (key) {
        const table = tableOf(of, counter),
            one = numbersOf(table).find(each => each.key === key),
            url = one && addressOf(table.app, one.path)
        return url ? {app: table.app, path: one.path, title: L(one.words[0]), url} : null
    }
    const {app, path} = roomParts().sitePage(of, found.place)
    return {app, path, title: found.label, url: found.url}
}
/** What the window of a counter shows (screen/village/Counter.xml), {title, url, isFramed}, or null where there is no such counter. */
function windowOf(house, counter, key) {
    const page = pageAt(house, counter, key)
    return page && {title: page.title, url: page.url, isFramed: hasWindow() && canFrame(page.app, page.path)}
}
const wayTo = (house, counter, key) => ({path: "village/Counter", parameters: {house, counter, ...(key ? {key} : {})}})
/** The page of the village that shows it, or null with no window, or none for that page. */
const pageOf = (house, counter, key) =>
    hasWindow() && windowOf(house, counter, key)?.isFramed ? wayTo(house, counter, key) : null

/** The keys of what is read at a station, before any of it is: none where the counter is closed. */
function keysAt(house, station) {
    const {app, open} = openAt(house)
    return open.filter(one => one.station === station).flatMap(({id}) => numbersOf(tableOf(app, id)).map(({key}) => key))
}

/** What a service counts for the person: the numbers by their names, null for who acts for nobody there, or `{}`, of which each is unavailable,
 *  where it fails. Each is asked in a transaction of its own, and its errors are its own. */
function countsOf({service}) {
    ec.message.pushErrors()
    try {
        const out = ec.service
            .sync()
            .name(service)
            .parameters({input: {siteId: ec.factory.getConfValue("three@pass-site")}})
            .requireNewTransaction(true)
            .call()
        if (ec.message.hasError() || !out?.result) throw new Error(ec.message.getErrorsString() || "no answer")
        return out.result.counts || null
    } catch (error) {
        ec.logger.warn(`The numbers of a counter could not be read, ${service}: ${String(error.message).split("\n")[0]}`)
        return {}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}
/** How a number is said, in the form of the readings of a room (readingOf of RoomSources.js) with its words. */
function readingOf(house, counter, table, {key, path, words}, found, asOf) {
    const value = Number.isInteger(found) && found >= 0 ? found : null,
        [label, none, one, many] = words,
        state = value == null ? "failed" : value ? "ok" : "zero",
        page = hasWindow() && canFrame(table.app, path) ? {page: wayTo(house, counter, key)} : {}
    return {
        key,
        label: L(label),
        text:
            state === "failed"
                ? say("${label}: Reading unavailable", {label: L(label)})
                : value > 1
                  ? say(many, {count: number(value)})
                  : L(value ? one : none),
        kind: "stack",
        unit: "count",
        state,
        value,
        rows: [],
        note: null,
        asOf,
        path: null,
        parameters: {},
        open: null,
        url: addressOf(table.app, path),
        ...page
    }
}
/** What waits for the person at the counters of a house, and after how many seconds to ask again. An agent at work for them, or a key of theirs made
 *  for one use, is told nothing of it. */
function read(house) {
    const readings = []
    if (ec.user.userId && isThemselves()) {
        const {app, open} = openAt(house),
            asOf = kept.now()
        for (const {id} of open) {
            const table = tableOf(app, id),
                counts = table && countsOf(table)
            if (counts)
                readings.push(...numbersOf(table).map(one => readingOf(house, id, table, one, numberOf(counts[one.name]), asOf)))
        }
    }
    return {readings, refreshSeconds: readings.length ? OFTEN : LONGEST}
}
/** The houses of the town's own with a counter that leads somewhere, as a Set of their ids: the same for everybody. */
const workingHouses = () =>
    new Set(
        town
            .layout()
            .houses.filter(({id}) => openAt(id).open.length)
            .map(({id}) => id)
    )

;({read, keysAt, workingHouses, pageOf, windowOf, FRAMED})
