// What the stations of a room read (get#SpaceState, RoomSources.js and the files of the apps in rooms/, Kept.js): the sentence of a
// reading in each of its states; what is overdue is a part of its list; an answer is kept for its seconds, and given as the last known while its source fails; a bay is read only
// as a part; and nothing is said of what a person may not have. Every reading against the page it opens is the acceptance spec RoomLists.
// Run: ./moq test mr-three --spec RoomSources
const {FACILITY, call, inside, join, overdueAtHome, signIn} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const VILLAGE = "component://mr-three/screen/village.xml",
    THREE = "component://mr-three/service/ironstone/three/",
    NO_BILLS = "THREE_NO_BILLS"
const {sentenceOf, worded} = ec.resource.script("component://mr-three/script/Room.js"),
    {layout, room} = ec.resource.script("component://mr-three/script/Town.js"),
    [kept, sources] = ["Kept", "RoomSources"].map(name => ec.resource.script(THREE + name + ".js"))
const stateOf = asked => {
    const {readings, ...answer} = inside(VILLAGE, () => call("ironstone.three.SpaceServices.get#SpaceState", asked))
    return {...answer, readings: Array.from(readings)}
}
const keysOf = ({readings}) => readings.map(({key}) => key)
/** The sources of an app's room. */
const namesOf = app =>
    Array.from(
        ec.resource
            .getLocationText(`component://mr-three/screen-extend/mr-boss/screen/${app}.xml`, false)
            .matchAll(/world-source name="(\w+\.room\.\w+)"/g),
        ([, name]) => name
    )

/** The scripts of the rooms' sources as they are, over these others by their names: what `script` answers, for one that is asked for by itself. */
function over(scripts) {
    const nameOf = location => location.split("/").pop().replace(".js", "")
    const mine = {
        ...{user: ec.user, l10n: ec.l10n, factory: ec.factory, artifactExecution: ec.artifactExecution},
        resource: {
            expand: (text, name, values) => ec.resource.expand(text, name, values),
            getLocationReference: location =>
                scripts[nameOf(location)] ? {exists: true} : ec.resource.getLocationReference(location),
            script(location) {
                const known = scripts[nameOf(location)]
                if (known || !/RoomSources|RoomMakers|DoorSources|TodaysEvents|\/Room\.js|\/rooms\//.test(location))
                    return known || ec.resource.script(location)
                return runInContext(ec.resource.getLocationText(location, false), {ec: mine})
            }
        }
    }
    return mine.resource
}
/** Kept.js for a source that is asked each time, and for nobody in particular. */
const ASKED = {...kept, keyOf: () => null, read: (name, source, p, make) => make(source.find(p, {}), kept.now())}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        join({"warehouse.pick": [], "finance.ar": [], "insights.admin": []})
    },
    cleanupSpec() {
        ec.user.setEffectiveTime(null)
        login("john.doe")
    }
})

feature("a reading is one sentence, true in each of its states", {
    when() {
        const APPS = {warehouse: ["receiving", "putaway"], projects: ["hoursWeek", "timer"]},
            appOf = key => Object.keys(APPS).find(app => APPS[app].includes(key)) || "accounting",
            say = (key, reading) => sentenceOf(appOf(key), {key, late: null, about: {}, ...reading}),
            asOf = new Date(Number(ec.l10n.parseTimestamp("2026-12-26 14:05", "yyyy-MM-dd HH:mm"))).toISOString()
        return {
            said: [
                say("receiving", {state: "zero", value: 0}),
                say("receiving", {state: "ok", value: 1}),
                say("receiving", {state: "ok", value: 1204, late: 3}),
                say("receiving", {state: "stale", value: 2, late: 1, asOf}),
                say("receiving", {state: "missing", value: null, note: "Choose a facility"}),
                say("receiving", {state: "withheld", value: null}),
                say("receiving", {state: "failed", value: null}),
                say("putaway", {state: "ok", value: 5, late: 2}),
                say("arOverdue", {state: "ok", value: 1163.3, currencyUomId: "USD"}),
                say("arOverdue", {state: "zero", value: 0, currencyUomId: "USD"}),
                say("bankBalance", {state: "zero", value: 0, currencyUomId: "USD"}),
                say("hoursWeek", {state: "ok", value: 37.5, of: 40}),
                say("timer", {state: "zero", value: 0}),
                say("timer", {state: "ok", value: 65, about: {title: "Desk"}}),
                say("closeChecks", {state: "ok", value: 13, of: 16, about: {period: "May", blocked: 1, warning: 2}}),
                say("closeChecks", {state: "zero", value: 0, of: 0}),
                ...[-1, -27].map(value => say("periodEnd", {state: "ok", value, about: {period: "May"}}))
            ],
            // the app of each house that has a room
            apps: layout().houses.flatMap(({id, app}) =>
                room(id) ? [{app, words: worded(app).sort(), keys: Object.keys(sources.kinds(app)).sort()}] : []
            )
        }
    },
    then({said, apps}) {
        assert.deepEqual(said, [
            "No receipt is expected",
            "1 receipt is expected",
            "1,204 receipts are expected, 3 overdue",
            "2 receipts are expected, 1 overdue (last known, 2:05 PM)",
            "Receipts: Choose a facility",
            "Receipts: not shown to you",
            "Receipts: Reading unavailable",
            "5 items wait to be put away, 2 since before today",
            "$1,163.30 is overdue from customers",
            "Nothing in USD is overdue from customers",
            "The last statements of the bank accounts in USD come to $0.00",
            "37.5 of 40 hours are logged this week",
            "No timer is running",
            "Your timer runs on Desk: 1 h 5 min so far",
            "13 of 16 close checks of May are clear, 1 blocks the close, 2 to review",
            "No month waits to be closed",
            "May ended yesterday and is not closed",
            "May ended 27 days ago and is not closed"
        ])
        apps.length > 0
        for (const {app, words, keys} of apps) assert.deepEqual([app, words], [app, keys])
    }
})

feature(
    "two amounts, a change against the time before, some of a whole, what is unread and a bell each say what they are, and where nothing is",
    {
        when() {
            const found = {
                    due: ["balance", {value: 12000, other: 9100.5, currencyUomId: "USD"}],
                    half: ["balance", {value: 12000}],
                    even: ["balance", {value: 0, other: 0, currencyUomId: "USD"}],
                    sales: ["trend", {value: 0, before: 80, currencyUomId: "USD"}],
                    first: ["trend", {value: 80, currencyUomId: "USD"}],
                    share: ["trend", {value: 0.42, before: 0.4}, "share"],
                    tools: ["pegs", {value: 3, of: 5}],
                    letters: ["tray", {value: 2}],
                    alert: ["bell", {value: 7}],
                    quiet: ["bell", {value: 0}]
                },
                figure = ["Label", "none", "${amount} against ${other}${before} of ${of}"]
            const spec = {
                sources: {
                    "spec.room.all": {
                        screen: "Spec/All",
                        readings: Object.entries(found).map(([key, [kind, , unit]]) => ({key, kind, unit})),
                        find: () => ({
                            scope: {},
                            found: Object.fromEntries(Object.entries(found).map(([key, [, one]]) => [key, one]))
                        })
                    }
                },
                words: {
                    ...Object.fromEntries(Object.keys(found).map(key => [key, figure])),
                    ...Object.fromEntries(
                        ["sales", "first", "share"].map(key => [
                            key,
                            ["Sales", "none", "${amount} against ${before}", "${amount}, with no time before"]
                        ])
                    ),
                    letters: ["Letters", "none", "one", "${count} unread"]
                }
            }
            const {script} = over({spec, Kept: ASKED}),
                {read} = script(THREE + "RoomSources.js"),
                {sentenceOf: say} = script("component://mr-three/script/Room.js")
            return {
                said: read("spec.room.all", {}).readings.map(one => [one.key, one.state, one.value, one.unit, say("Spec", one)])
            }
        },
        then({said}) {
            said ==
                [
                    ["due", "ok", 12000, "money", "$12,000.00 against $9,100.50 of "],
                    ["half", "missing", 12000, "money", "Label: nothing to read"],
                    ["even", "zero", 0, "money", "none"],
                    ["sales", "ok", 0, "money", "$0.00 against $80.00"],
                    ["first", "ok", 80, "money", "$80.00, with no time before"],
                    ["share", "ok", 0.42, "share", "42% against 40%"],
                    ["tools", "ok", 3, "count", "3 against  of 5"],
                    ["letters", "ok", 2, "count", "2 unread"],
                    // that it rang, and not how often
                    ["alert", "ok", 1, "change", "1 against  of "],
                    ["quiet", "zero", 0, "change", "none"]
                ]
        }
    }
)

feature("a number in the barn is the rows of the list it opens, and what of it is overdue the rows of the link for that", {
    when() {
        signIn("warehouse.pick")
        return inside("component://mr-boss/screen/Warehouse.xml", () => {
            const [receiving] = sources.read("warehouse.room.receiving", {facilityId: FACILITY}).readings
            const [rows, lateRows] = [receiving, receiving.rows[0]].map(
                ({parameters}) =>
                    Array.from(
                        call("ironstone.warehouse.ReceiptServices.get#Receipts", {...parameters, pageSize: 200}).receiptRows
                    ).length
            )
            return {receiving, rows, lateRows}
        })
    },
    then({receiving, rows, lateRows}) {
        const {state, value, late, path, open} = receiving
        assert.deepEqual([state, value, late, path, open], ["ok", rows, lateRows, "Warehouse/Receiving/Receipts", null])
        late > 0 && rows > late
    }
})

feature(
    "a room names whose its numbers are, the active organization's or all of the person's, and says no zero of stores and queues they have none of",
    {
        when() {
            const {inApp, inOrganization} = ec.resource.script(THREE + "RoomMakers.js"),
                readings = [{key: "one", find: (asked, isAnew, active) => ({value: null, note: active})}],
                everywhere = () => "All"
            const of = (source, organizations) => {
                const {scope, found} = source.find({}, organizations)
                return [scope.organizationName, found.one.note]
            }
            const found = [{}, {activeOrg: {organizationName: "Org"}}].map(organizations => {
                // the apps answer that there is no store and no queue
                const scripts = {
                    ScriptLib: {checkedCall: () => ({storeOptions: []}), checkedProbe: () => ({casesCount: 0, queueRows: []})},
                    Kept: {...ASKED, read: (name, source, p, make) => make(source.find(p, organizations), kept.now())}
                }
                const {read} = over(scripts).script(THREE + "RoomSources.js")
                return ["commerce.room.carts", "customerservice.room.cases"].map(name => {
                    const {value, note} = read(name, {}).readings.at(-1)
                    return [value, note]
                })
            })
            return {
                found,
                said: [{}, {activeOrg: {organizationName: "Org"}}].map(organizations => [
                    of(inApp(readings, {everywhere}), organizations),
                    of(inApp(readings), organizations),
                    of(inOrganization(readings, {everywhere}), organizations)[0]
                ])
            }
        },
        then({said, found}) {
            assert.deepEqual(found, [
            [[null, "No store is yours to work in"], [null, "No queue of cases is yours to see"]],
            [[null, "No store of Org is yours to work in"], [null, "No queue of cases of Org is yours to see"]]
        ]) // prettier-ignore
            assert.deepEqual(said, [
                [["All", null], [undefined, null], "All"],
                [["Org", "Org"], [undefined, null], "Org"]
            ])
        }
    }
)

feature("the day desk has the events of today alone and none that is cancelled, and who may not approve has no approvals", {
    when() {
        // before a day is told: it begins in the person's own zone
        signIn("john.doe")
        const dayAt = days => ec.l10n.format(Number(ec.user.nowTimestamp) + days * 86400000, "yyyy-MM-dd"),
            events = [
                {title: "Today", day: dayAt(0)},
                {title: "Cancelled", day: dayAt(0), isCancelled: true},
                {title: "Tomorrow", day: dayAt(1)}
            ]
        // as the calendar's own service answers: the last day asked for too, and what is cancelled unless told not to
        const checkedProbe = (name, {start, end, excludeCancelled}) => ({
            eventList: events.filter(({day, isCancelled}) => day >= start && day <= end && !(isCancelled && excludeCancelled))
        })
        const {read} = over({ScriptLib: {checkedProbe}, Kept: ASKED}).script(THREE + "RoomSources.js"),
            [{value, rows}] = read("commons.room.day", {}).readings
        return {
            day: [value, rows.map(({title}) => title)],
            approvals: ["marketing.admin", "marketing.approver"].map(username => {
                signIn(username)
                return sources.keysOf(["marketing.room.approvals"])
            })
        }
    },
    then({day, approvals}) {
        assert.deepEqual(day, [1, ["Today"]])
        assert.deepEqual(approvals, [[], ["approvals"]])
    }
})

feature("each has the readings of what their own menu holds, and nothing says that there is more", {
    when() {
        signIn("finance.ar")
        return {
            mine: stateOf({room: "counting"}),
            overdue: overdueAtHome("BOSS_ACCT_ORG"),
            // an organization that is not theirs
            other: stateOf({room: "counting", organizationPartyId: "ORG_ZIZI_RETAIL"}),
            bay: stateOf({room: "counting", part: "close"}),
            others: ["barn", "none"].map(room => stateOf({room, facilityId: FACILITY}))
        }
    },
    then({mine, overdue, other, bay, others}) {
        const {asOf, rows, parameters, ...reading} = mine.readings[0]
        assert.deepEqual(keysOf(mine), ["arOverdue", "invoicesUnpaid"])
        // what its sentence was made of stays here
        assert.deepEqual(reading, {
            ...{
                key: "arOverdue",
                kind: "amount",
                state: "ok",
                value: overdue,
                other: null,
                before: null,
                late: null,
                unit: "money",
                currencyUomId: "USD",
                of: null
            },
            ...{label: "Overdue from customers", note: null, isToSet: false},
            text: `${ec.l10n.formatCurrency(overdue, "USD")} is overdue from customers`,
            ...{open: "Open Collections", path: "Accounting/Receivables/Collections"}
        })
        assert.deepEqual([rows, parameters], [[], {organizationPartyId: "BOSS_ACCT_ORG"}])
        assert.deepEqual([mine.scope.text, mine.scope.path, mine.refreshSeconds], ["Accounting Demo Company", null, 300])
        assert.deepEqual(other.readings.map(({key, state, value, text}) => [key, state, value, text]), [["arOverdue", "missing", null, "Overdue from customers: Choose an organization"], ["invoicesUnpaid", "missing", null, "Unpaid invoices: Choose an organization"]]) // prettier-ignore
        assert.deepEqual(other.scope, {text: "Choose an organization", path: "Accounting/Home"})
        for (const {readings, scope, refreshSeconds} of others)
            assert.deepEqual([readings, scope, refreshSeconds], [[], {text: null, path: null}, 600])
        assert.deepEqual([keysOf(bay), bay.refreshSeconds], [[], null])
        !/clos|payable|bill|bank|warehouse/i.test(JSON.stringify([mine, bay, others]))
    }
})

feature(
    "a room asks its own app's sources, a bay's only as that part; one that fails is said to, and what is to be chosen is said",
    {
        when() {
            const asked = [],
                asksAnew = [],
                unchosen = {key: "unmatched", kind: "stack", state: "missing", value: null, note: "Choose an organization"},
                answers = {
                    "accounting.door.bills": {readings: []},
                    "accounting.room.bills": null,
                    "accounting.room.lines": {
                        readings: [unchosen],
                        scope: {note: unchosen.note, screen: "Accounting/Home"},
                        refreshSeconds: 300
                    },
                    "accounting.room.close": {readings: [{...unchosen, key: "periodEnd"}], refreshSeconds: 60},
                    "projects.room.items": {readings: []}
                }
            const services = {
                "get#Providers": () => ({
                    providerList: Object.keys(answers).map(sourceId => ({
                        sourceId,
                        app: sourceId.startsWith("projects") ? "Projects" : "Accounting"
                    }))
                }),
                "call#Providers": ({sourceId, parameters}) => {
                    asked.push(sourceId)
                    asksAnew.push(parameters.anew)
                    return answers[sourceId] ? {results: [answers[sourceId]]} : {failedParts: [{sourceId}]}
                }
            }
            const {state} = runInContext(ec.resource.getLocationText(THREE + "Space.js", false), {
                ec: {
                    message: {messageInfos: []},
                    resource: {
                        script: location =>
                            location.endsWith("/ScriptLib.js")
                                ? {checkedCall: (name, parameters) => services[name.split(".").pop()](parameters)}
                                : ec.resource.script(location)
                    }
                }
            })
            signIn("john.doe")
            const [room, bay] = [state({room: "counting", anew: "Y"}), state({room: "counting", part: "close"})]
            return {asked, asksAnew, room, bay}
        },
        then({asked, asksAnew, room, bay}) {
            assert.deepEqual(asked, ["accounting.room.bills", "accounting.room.lines", "accounting.room.close"])
            asksAnew == ["Y", "Y", null]
            assert.deepEqual(
                [room, bay].map(({readings, refreshSeconds}) => [readings.map(({state, text}) => [state, text]), refreshSeconds]),
                [
                    [
                        [
                            ["failed", "Bills to approve: Reading unavailable"],
                            ["failed", "Holds on bills: Reading unavailable"],
                            ["missing", "Bank lines: Choose an organization"]
                        ],
                        300
                    ],
                    [[["missing", "Month to close: Choose an organization"]], null]
                ]
            )
            assert.deepEqual(room.scope, {text: "Choose an organization", path: "Accounting/Home"})
        }
    }
)

feature(
    "what Accounting's Home does not know is not said to be nothing, a month's days are those of the calendar, and what a person may not have is not asked for",
    {
        when() {
            const asked = []
            const home = {summary: {currencyUomId: "USD", arDue: 0, apDue: 5, openMonth: null}, workSources: []},
                [closed, unknown] = ["zero", "failed"].map(state => ({...home, workSources: [{key: "closeMonth", state}]})),
                month = {...home, summary: {openMonth: {timePeriodId: "MAY", thruDate: String(Date.parse("2027-01-31"))}}}
            const readingsOf = (name, answer) => {
                // the sources as they are, over these answers of the services
                const scripts = {
                    ScriptLib: {
                        checkedCall: () => ({}),
                        checkedProbe: name => {
                            asked.push(name.split("#").pop())
                            return /Summary$/.test(name) ? answer : {checkRows: []}
                        }
                    },
                    Kept: ASKED,
                    DoorSources: {organizationOf: () => ({id: "ORG", name: "Org"})}
                }
                return over(scripts)
                    .script(THREE + "RoomSources.js")
                    .read(name, {}).readings
            }
            const read = (...asked) => readingsOf(...asked).map(({key, state, value}) => [key, state, value])
            signIn("john.doe")
            const {timeZone} = ec.user
            ec.user.setTimeZone("America/Denver")
            const ended = ["2027-02-01 00:30", "2027-02-01 09:00", "2027-02-01 23:30", "2027-02-02 13:00"].map(time => {
                ec.user.setEffectiveTime(ec.l10n.parseTimestamp(time, "yyyy-MM-dd HH:mm"))
                return read("accounting.room.close", month)[1]
            })
            ec.user.setTimeZone(timeZone)
            ec.user.setEffectiveTime(null)
            // one who may not approve: the find of what awaits it could refuse them, and the holds would be lost with it
            asked.length = 0
            withWithheld({permissions: ["INVOICE_APPROVE"]}, () => read("accounting.room.bills", home))
            const bills = asked.join()
            const unset = {...home, summary: {...home.summary, currencyUomId: null}}
            return {
                bills,
                ended,
                known: read("accounting.room.aging", home),
                noCurrency: read("accounting.room.aging", unset),
                // who may set it is led to where that is done, and another to no page
                toSet: [[], ["ACCOUNTING_ADMIN"]].map(permissions => {
                    const [{path, isToSet}] = withWithheld({permissions}, () => readingsOf("accounting.room.aging", unset))
                    return [path, isToSet]
                }),
                closed: read("accounting.room.close", closed),
                unknown: read("accounting.room.close", unknown)
            }
        },
        then({bills, ended, known, noCurrency, toSet, closed, unknown}) {
            assert.deepEqual(toSet, [
                ["Accounting/Settings/AccountingPreferences", true],
                ["", true]
            ])
            bills == "BillExceptions"
            ended.map(([, , days]) => days) == [-1, -1, -1, -2]
            known ==
                [
                    ["arDue", "zero", 0],
                    ["apDue", "ok", 5]
                ]
            noCurrency ==
                [
                    ["arDue", "missing", null],
                    ["apDue", "missing", null]
                ]
            closed ==
                [
                    ["closeChecks", "zero", 0],
                    ["periodEnd", "missing", null]
                ]
            unknown ==
                [
                    ["closeChecks", "failed", null],
                    ["periodEnd", "failed", null]
                ]
        }
    }
)

feature("what an app's own answer leaves open is not said to be nothing, and a plant that is not the person's is not read", {
    when() {
        signIn("john.doe")
        let answers = {}
        const nameOf = service => service.split("#")[1],
            answer = (service, p) => answers[nameOf(service)]?.(p) || {}
        const {read, keysOf} = over({ScriptLib: {checkedCall: answer, checkedProbe: answer, uncheckedCall: answer}, Kept: ASKED}).script(THREE + "RoomSources.js") // prettier-ignore
        /** The readings of a source of these answers: of each its state, what it counts and its note. */
        const of = (name, given, asked = {}) => {
            answers = Object.fromEntries(Object.entries(given).map(([service, one]) => [service, typeof one === "function" ? one : () => one])) // prettier-ignore
            return read(name, asked).readings.map(({key, state, value, note}) => [key, state, value, note])
        }
        const kpis = [
            {kpiId: "scrapRate", value: 0.5, complete: false, url: "/r?a=1"},
            {kpiId: "oee", value: null, valueText: "Not calculable", complete: true}
        ]
        const plants = {plantCount: 2, plantId: null, allPlants: true},
            mine = {Choices: {options: [{value: "MINE", label: "Mill"}]}, SharedContext: plants},
            seen = []
        const home = ({plantId}) => {
            seen.push(plantId)
            return {summary: {inProgressCount: 1, lateCount: null, shortCount: 0}, kpis}
        }
        /** So many are short, of all that are open or of so many that were looked at: the reading and what it says. */
        const short = (shortCount, shortCheckedCount = null) => {
            const Home = {
                summary: {
                    inProgressCount: 0,
                    lateCount: 0,
                    shortCount,
                    shortTruncated: !!shortCheckedCount,
                    shortCheckedCount: shortCheckedCount || 9
                }
            }
            answers = {SharedContext: () => plants, Home: () => Home}
            const reading = read("manufacturing.room.orders", {}).readings[2]
            return [reading.state, sentenceOf("manufacturing", reading)]
        }
        /** The hours booked in a plant, by those of its work centers, and where they lead: to the page that has them, for the days asked for. */
        const booked = (...centers) => {
            let asked = null
            const [{state, value, path, parameters}] = (() => {
                answers = {
                    SharedContext: () => ({plantCount: 1, plantId: "MINE", plantName: "Mill"}),
                    WorkCenterLoad(p) {
                        asked = p
                        return {centerList: centers.map(([loadHours, availableHours]) => ({loadHours, availableHours, periodList: availableHours == null ? [] : [{}]}))} // prettier-ignore
                    }
                }
                return read("manufacturing.room.hours", {}).readings
            })()
            const [fromDate, thruDate] = ec.user.getPeriodRange("loadDate", parameters)
            return {state, value, path, plantId: parameters.plantId, isPage: asked.plantFacilityId === "MINE" && String([asked.fromDate, asked.thruDate]) === String([fromDate, thruDate])} // prettier-ignore
        }
        const clock = employments => of("people.room.clock", {MyClock: {employments}})[0]
        // the five that a list gave of more, and the rest on the page of the sentence
        const deals = () => {
            answers = {SalesHome: () => ({counters: []}), Opportunities: () => ({opportunityListCount: 7, opportunityList: Array.from({length: 5}, (_, at) => ({salesOpportunityId: "D" + at}))})} // prettier-ignore
            const [{title, path, parameters}] = read("sales.room.opportunities", {}).readings.find(({key}) => key === "myOpportunities").rows.slice(-1) // prettier-ignore
            return {title, path, parameters}
        }
        /** Whether the number of employees is there for one whose scope in People is this. */
        const readers = scope => {
            answers = {Scope: () => scope}
            return keysOf(["people.room.employees"]).includes("employed")
        }
        const starred = ids => {
            ec.user.setPreference("REPORT_STARRED", ids)
            const definitions = [{id: "a"}, {id: "of tools", component: "tools"}]
            return of("insights.room.dashboards", {Definitions: {definitions}})[0]
        }
        const rack = (...cards) => of("insights.room.attention", {Attention: {groups: [{cards}]}})[0],
            [posted, broken, none, some] = [{isTotal: true, count: 8}, {state: "failed"}, {count: 0}, {count: 2}] // prettier-ignore
        const scheduled = given => of("insights.room.schedules", given)[0]
        const site = {unpublished: 0, siteComponents: ["mine"]},
            published = more => of("dev.room.overview", {Overview: {...site, ...more}})[0]
        const decisions = decisionsTruncated => of("people.room.decisions", {DueWork: {dueWorkCount: 0, decisionsTruncated}})[0]
        const counts = {unassignedCount: 100, highPriorityCount: 1, overdueCount: 2, overduePmCount: 3, unknownMeterCount: 0}
        const rounds = more => of("maintenance.room.rounds", {MaintenanceHome: {counters: {...counts, ...more}}})
        const imports = unansweredTargetList =>
            of("admin.room.imports", {ImportRuns: {transferCount: 0, defaultDays: 90, unansweredTargetList}})[0]
        const answered = {
            orders: ["MINE", "OTHER", null].map(facilityId => of("manufacturing.room.orders", {...mine, Home: home}, {facilityId})).pop(), // prettier-ignore
            machines: of("manufacturing.room.machines", {...mine, Home: home}),
            losses: of("manufacturing.room.losses", {...mine, Home: home}),
            none: of("manufacturing.room.orders", {SharedContext: {plantCount: 0}, Home: home})[0],
            many: of("maintenance.room.orders", {MaintenanceHome: {counters: {...counts, capped: true}}}).slice(1),
            rounds: [rounds({capped: true}), rounds({pmCapped: true})],
            deals: deals(),
            directory: [{}, {reportPartyIds: ["A"]}, {capabilities: {staff: true}, organizationPartyIds: ["O"]}].map(readers),
            clocks: [clock([{clockingEnabled: false, clockedIn: true}]), clock([{clockingEnabled: true}, {clockingEnabled: true, clockedIn: true}])], // prettier-ignore
            attention: [
                rack(),
                // what is only a total is no work
                rack(posted),
                rack(posted, none),
                rack(broken, none, some),
                rack(broken, none),
                rack(broken, broken)
            ],
            booked: [booked([1, 2], ["1", "2"]), booked([0, 0]), booked([1, 2], [])],
            shorts: [short(0), short(0, 100), short(1, 100), short(3, 100), short(null)],
            schedules: [
                scheduled({Schedules: {schedules: []}}),
                scheduled({Schedules: {schedules: [{}]}, TodayItems: {items: []}})
            ],
            publishing: [
                published({siteComponents: [], roots: []}),
                published({roots: [{components: "other"}, {components: "its, mine", siteChanges: 0}]}),
                published({roots: [{components: "mine"}]})
            ],
            decisions: [false, true].map(decisions),
            starred: ['["a", "gone", "a", "of tools"]', "no list"].map(starred),
            imports: [imports([]), imports([{targetId: "a"}])],
            seen
        }
        ec.user.setPreference("REPORT_STARRED", null)
        // what takes no organization says of which it is: the active one alone, or all of the person's; the one clock is their own
        const [ofAll, ofOne] = [null, "Org"].map(organization =>
            ["maintenance", "people"].flatMap(app =>
                Object.entries(sources.kinds(app))
                    .filter(([key, {scope}]) => !scope && key !== "clockedIn")
                    .flatMap(
                        ([key]) =>
                        [0, 1, 2].map(value => sentenceOf(app, {key, state: value ? "ok" : "zero", value, late: null, about: {organization}})) // prettier-ignore
                    )
            )
        )
        return {...answered, ofAll, ofOne}
    },
    then({
        orders,
        machines,
        losses,
        none,
        many,
        rounds,
        clocks,
        deals,
        directory,
        attention,
        booked,
        shorts,
        schedules,
        publishing,
        decisions,
        starred,
        imports,
        seen,
        ofAll,
        ofOne
    }) {
        assert.deepEqual(
            booked.map(({state, value}) => [state, value]),
            [
                ["ok", 0.5],
                ["missing", null],
                ["failed", null]
            ]
        )
        assert.deepEqual(booked[0], {state: "ok", value: 0.5, path: "Manufacturing/Planning/Capacity", plantId: "MINE", isPage: true}) // prettier-ignore
        ofAll.length == 12
        assert.deepEqual(
            [
                ...ofAll.filter(text => !text.includes("your organizations")),
                ...ofOne.filter(text => !/\bOrg\b/.test(text) || text.includes("your organizations"))
            ],
            []
        )
        const more = "There are more than Home counts"
        // that of the person is read, and any other as if none were asked for
        assert.deepEqual([...new Set(seen)], ["MINE", null])
        assert.deepEqual(orders, [
            ["inProgress", "ok", 1, null],
            ["lateOrders", "failed", null, null],
            ["shortOrders", "zero", 0, null]
        ])
        assert.deepEqual(
            [...losses, ...machines],
            [
                ["scrapRate", "failed", null, null],
                ["oee", "missing", null, "The overall equipment effectiveness of this month cannot be worked out"]
            ]
        )
        assert.deepEqual(none, ["inProgress", "missing", null, "You have no plant to work in"])
        assert.deepEqual(many, ["unassigned", "highPriority", "overdueOrders"].map(key => [key, "missing", null, more])) // prettier-ignore
        assert.deepEqual(rounds, [
            [["overdueRounds", "ok", 3, null], ["unknownMeters", "zero", 0, null]],
            ["overdueRounds", "unknownMeters"].map(key => [key, "missing", null, more])
        ]) // prettier-ignore
        assert.deepEqual(clocks, [["clockedIn", "missing", null, "You do not clock in"], ["clockedIn", "ok", 1, null]]) // prettier-ignore
        assert.deepEqual(directory, [false, true, true])
        assert.deepEqual(deals, {title: "and 2 more", path: "Sales/Pipeline/Opportunities", parameters: {mine: "Y"}})
        const nobody = ["missing", null, "No app counts work for you there"],
            unread = ["missing", null, "No card that could be read has open work on it; 1 could not be read"]
        assert.deepEqual(attention, [nobody, nobody, ["zero", 0, null], ["ok", 1, null], unread, ["failed", null, null]].map(one => ["attention", ...one])) // prettier-ignore
        assert.deepEqual(shorts, [
            ["zero", "No work order waits for materials"],
            [
                "missing",
                "Short of materials: None of the 100 open work orders due first waits for materials, and the others are not looked at"
            ],
            ["ok", "1 of the 100 open work orders due first waits for materials"],
            ["ok", "3 of the 100 open work orders due first wait for materials"],
            ["failed", "Short of materials: Reading unavailable"]
        ])
        assert.deepEqual(schedules, [["reportsFailed", "missing", null, "You have scheduled no report"], ["reportsFailed", "zero", 0, null]]) // prettier-ignore
        assert.deepEqual(publishing, [["missing", null, "There is no site component yet"], ["zero", 0, null], ["failed", null, null]].map(one => ["unpublished", ...one])) // prettier-ignore
        assert.deepEqual(decisions, [["decisions", "zero", 0, null], ["decisions", "missing", null, "There are more than are counted here"]]) // prettier-ignore
        assert.deepEqual(starred, [
            ["starred", "ok", 1, null],
            ["starred", "zero", 0, null]
        ])
        assert.deepEqual(imports, [
            ["importsPartial", "zero", 0, null],
            ["importsPartial", "failed", null, null]
        ])
    }
})

feature("a day, a time and what comes on a day are written as the person's language has them", {
    when() {
        const before = ec.user.locale,
            at = ec.l10n.parseTimestamp("2026-12-26 14:05", "yyyy-MM-dd HH:mm"),
            rows = [{kind: "Campaign ends", title: "Spring", date: at}],
            answer = service => ({Upcoming: {rows}, SharedContext: {sharedLinks: {}}})[service.split("#")[1]] || {},
            {read} = over({ScriptLib: {checkedCall: answer, checkedProbe: answer, uncheckedCall: answer}, Kept: ASKED}).script(THREE + "RoomSources.js"), // prettier-ignore
            said = () => [
                read("marketing.room.upcoming", {}).readings[0].rows[0].title,
                ec.resource.script("component://mr-three/script/Town.js").timeOf(Number(at))
            ]
        for (const [original, localized] of [
            ["d MMM##Town", "d.M."],
            ["h:mm a##Town", "HH:mm"],
            ["Campaign ends", "Kampagne endet"]
        ])
            // prettier-ignore
            call("store#moqui.basic.LocalizedMessage", {original, locale: "de_DE", localized})
        const english = said()
        ec.user.setLocale("de_DE")
        try {
            return {english, german: said()}
        } finally {
            ec.user.setLocale(before)
        }
    },
    then({english, german}) {
        assert.deepEqual(english, ["26 Dec · Campaign ends: Spring", "2:05 PM"])
        assert.deepEqual(german, ["26.12. · Kampagne endet: Spring", "14:05"])
    }
})

feature("an administrator has every reading and a manager theirs, and an agent of a person those that are left to it", {
    when() {
        const [counting, yard] = ["Accounting", "Projects"].map(namesOf)
        signIn("joe.developer")
        const worker = sources.keysOf(yard)
        signIn("john.doe")
        const bills = organizationPartyId =>
            inside("component://mr-boss/screen/Accounting.xml", () =>
                sources
                    .read("accounting.room.bills", {organizationPartyId})
                    .readings.map(({key, state, value}) => [key, state, value > 0])
            )
        // the same with one organization active, which has no outage: whose each is, is what was read
        const ofWhom = activeId => {
            const before = ec.user.getPreference("ACTIVE_ORGANIZATION")
            ec.user.setPreference("ACTIVE_ORGANIZATION", activeId)
            try {
                const [outage] = inside("component://mr-boss/screen/Maintenance.xml", () => sources.read("maintenance.room.downtime", {})).readings // prettier-ignore
                return [
                    outage.value > 0,
                    sentenceOf("maintenance", outage),
                    ...["StreetSources.get#PurchasingUnbilled", "DoorSources.get#PurchasingRequests"].map(
                        name =>
                        inside("component://mr-boss/screen/Purchasing.xml", () => call("ironstone.three." + name, {})).readings.pop().note // prettier-ignore
                    )
                ]
            } finally {
                ec.user.setPreference("ACTIVE_ORGANIZATION", before)
            }
        }
        // one with no bill: other specs leave bills with the organizations of the demo data
        call("create#mantle.party.Party", {partyId: NO_BILLS, partyTypeEnumId: "PtyOrganization"})
        call("create#mantle.party.Organization", {partyId: NO_BILLS, organizationName: "Without bills"})
        call("create#mantle.party.PartyRole", {partyId: NO_BILLS, roleTypeId: "OrgInternal"})
        return {
            scopes: [null, "ORG_ZIZI_RETAIL"].map(ofWhom),
            worker,
            manager: sources.keysOf(yard).filter(key => !worker.includes(key)),
            all: sources.keysOf(counting),
            // asked for one after the other, each is that organization's own
            organizations: ["BOSS_ACCT_ORG", NO_BILLS].map(bills),
            agent: withWithheld({permissions: ["INVOICE_APPROVE"]}, () => bills("BOSS_ACCT_ORG")),
            // scheduled reports are only for who may schedule one
            schedulers: [null, "insights.admin"].map(username => {
                if (username) signIn(username)
                ec.artifactExecution.enableAuthz()
                try {
                    return sources.keysOf(["insights.room.schedules"])
                } finally {
                    ec.artifactExecution.disableAuthz()
                }
            })
        }
    },
    then({scopes, worker, manager, all, organizations, agent, schedulers}) {
        const [[isOut, out, ...yours], [isOutThere, none, ...theirs]] = scopes
        assert.deepEqual([isOut, isOutThere], [true, false])
        assert.match(out, / open across your organizations$/)
        none == "Nothing you look after in Biziwork Retail & Wholesale is out of service"
        assert.deepEqual([yours, theirs], [Array(2).fill("In your organizations"), Array(2).fill("Biziwork Retail & Wholesale")]) // prettier-ignore
        assert.deepEqual(schedulers, [["reportsFailed"], []])
        assert.deepEqual(worker, ["myOpen", "overdue", "dueWeek", "reviewsWaiting", "hoursWeek", "timer"])
        assert.deepEqual(manager, ["timesheetsToApprove", "projectsAtRisk", "milestonesSoon"])
        assert.deepEqual(all, ["arOverdue", "invoicesUnpaid", "arDue", "apDue", "billsReview", "billsHeld", "bankBalance", "unmatched", "unposted", "batchesFailed", "closeChecks", "periodEnd"]) // prettier-ignore
        assert.deepEqual(organizations, [[["billsReview", "ok", true], ["billsHeld", "ok", true]], [["billsReview", "zero", false], ["billsHeld", "zero", false]]]) // prettier-ignore
        assert.deepEqual(agent, [["billsHeld", "ok", true]])
    }
})

feature("an answer is kept for its seconds and says how many are left, and is the last known while its source fails", {
    when() {
        const start = Number(ec.user.nowTimestamp),
            source = {seconds: 60, lasts: true}
        let asked = 0
        const read = (seconds, find, {anew, ...more} = {}) => {
            ec.user.setEffectiveTime(start + seconds * 1000)
            source.find = () => {
                asked++
                return find()
            }
            const make = (found, asOf) => ({
                readings: Object.entries(found).map(([key, state]) => ({key, state, value: seconds, asOf}))
            })
            const {readings, refreshSeconds} = kept.read("three.spec", {...source, ...more}, {anew}, make)
            return [
                asked,
                refreshSeconds,
                ...readings.map(({state, value, asOf}) => [state, value, (Date.parse(asOf) - start) / 1000])
            ]
        }
        const fail = () => {
            throw new Error("Spec: this source fails")
        }
        const answers = [
            read(0, () => ({one: "ok", two: "zero"})),
            read(59, fail),
            read(60, fail),
            // one of its readings only
            read(61, () => ({one: "ok", two: "failed"})),
            read(130, fail),
            read(200, () => ({one: "missing", two: "ok"})),
            // someone comes back from a page: at once, and after some seconds
            read(209, fail, {anew: "Y"}),
            read(210, () => ({one: "ok"}), {anew: "Y"}),
            read(269, fail)
        ]
        // what several sources share is asked once for all of them, also where no answer is kept
        let shared = 0
        const share = () => kept.once("three.spec", () => ++shared)
        const once = [kept.together(() => [share(), share()]), share(), kept.together(share)]
        let refused = ""
        try {
            read(300, fail, {lasts: false})
        } catch (error) {
            refused = error.message
        }
        // an app that refuses the person holds nothing for them, and has not failed
        const deny = () => {
                throw new Error("Error: PERMISSION_DENIED: That is not yours")
            },
            {isNone} = kept.read("three.spec", {isFresh: true, find: deny}, {}, found => ({readings: [], isNone: !found}))
        return {answers, refused, once, isNone}
    },
    then({answers, refused, once, isNone}) {
        isNone == true
        assert.deepEqual(answers, [
            [1, 60, ["ok", 0, 0], ["zero", 0, 0]],
            [1, 1, ["ok", 0, 0], ["zero", 0, 0]],
            [2, 60, ["stale", 0, 0], ["stale", 0, 0]],
            [3, 60, ["ok", 61, 61], ["stale", 0, 0]],
            [4, 60, ["stale", 61, 61], ["stale", 0, 0]],
            [5, 60, ["missing", 200, 200], ["ok", 200, 200]],
            [5, 51, ["missing", 200, 200], ["ok", 200, 200]],
            [6, 60, ["ok", 210, 210]],
            [6, 1, ["ok", 210, 210]]
        ])
        once == [[1, 1], 2, 3]
        refused.includes("this source fails")
    }
})

feature("a room may be of an app whose screens another component has: the framework's System, and Dev AIDE where it is loaded", {
    when() {
        const items = [
            {
                key: "spec.check",
                text: "The certificate is self-signed",
                link: "/apps/system/Certificates",
                parameters: {id: "A", at: null}
            },
            {key: "certificates", text: "A certificate has expired", link: "/apps/system/Monitor/Metrics"},
            {
                key: "databasePool",
                text: "5 wait for the database",
                link: "/apps/tools/Database/Activity",
                parameters: {db: "main"}
            },
            {key: "alerts", text: "1 alert firing", link: "/apps/dashboards/Alerts"}
        ]
        let listed = items,
            count = () => 3
        const scripts = {
            ScriptLib: {
                checkedCall: () => ({}),
                checkedProbe: name => (/Attention$/.test(name) ? {items: listed} : {}),
                checkedFind: () => ({count: () => count()})
            },
            Kept: ASKED
        }
        const {read} = over(scripts).script(THREE + "RoomSources.js")
        const of = name => read(name, {}).readings
        // what Home says of the machine, by the names its service gives, whichever page each leads to
        const resources = Array.from(
            ec.resource
                .getLocationText("component://tools/service/moqui/tools/SystemHomeServices.xml", false)
                .matchAll(/item\(resources, (?:Object\.assign\()?\{key: '(\w+)'/g),
            ([, key]) => key
        )
        const unsaid = [...resources, "oldFormatFields", "usernameCollisions", "workers", "databasePool", "draining"].filter(
            key => {
                listed = [{key, text: key, link: null}]
                return !of("system.room.attention").some(one => /^keys|^engine/.test(one.key) && one.value)
            }
        )
        listed = []
        const nothing = of("system.room.attention").map(reading => sentenceOf("system", reading))
        listed = Array.from({length: 7}, (_, at) => ({key: "k" + at, text: "Thing " + at, link: null}))
        const [{value, rows: some}] = of("system.room.attention"),
            crowd = [value, some.length, some.slice(-1).map(({title, path}) => ({title, path}))[0]]
        listed = items
        const waiting = of("system.room.approvals")[0]
        count = () => {
            throw new Error("Spec: it could not be counted")
        }
        let isRefused = false
        try {
            of("system.room.approvals")
        } catch {
            isRefused = true
        }
        signIn("john.doe")
        join({"john.doe": []})
        const openTo = app =>
            // as Space.js asks: which screens are open to the person is the service's own question
            call("org.moqui.ui.ShellServices.get#Providers", {hook: "world-source"})
                .providerList.filter(source => source.app === app)
                .map(({sourceId}) => sourceId)
        const isDev = !!ec.resource.getLocationReference("component://dev-aide")?.exists
        return {
            attention: of("system.room.attention").map(({key, state, value, rows, path}) => [key, state, value, rows.map(row => row.path), path]), // prettier-ignore
            parameters: of("system.room.attention")[0].rows[0].parameters,
            said: of("system.room.attention").map(reading => sentenceOf("system", reading)),
            incidents: of("system.room.incidents").map(({state, value, unit}) => [state, value, unit]),
            ...{resources, unsaid, nothing, isRefused, crowd},
            approvals: [waiting.value, waiting.open, waiting.parameters.statusId, sentenceOf("system", waiting)],
            // that each is open here; what they then read of this installation is RoomLists'
            system: openTo("system"),
            dev: isDev ? openTo("dev") : null,
            // someone who may not open System
            others: (signIn("finance.ar"), openTo("system"))
        }
    },
    then({attention, parameters, said, resources, unsaid, nothing, isRefused, crowd, incidents, approvals, system, dev, others}) {
        const home = "system/Home"
        assert.deepEqual(attention, [
            ["attention", "ok", 4, ["system/Certificates", "system/Monitor/Metrics", null, null], home],
            // that there is something, and not how much
            ["keysAttention", "ok", 1, ["system/Certificates", "system/Monitor/Metrics"], home],
            // one alone is said whole, and is no row under itself
            ["engineAttention", "ok", 1, [], home]
        ])
        // of more than five the first are there, and how many more on the page that lists them
        assert.deepEqual(crowd, [7, 6, {title: "and 2 more", path: home}])
        assert.deepEqual(parameters, {id: "A"})
        assert.deepEqual(said, ["4 things need an administrator", "Several things about keys, certificates and access need an administrator", "5 wait for the database"]) // prettier-ignore
        assert.deepEqual(nothing, ["The System home lists nothing that needs an administrator", "The System home lists nothing about keys, certificates and access", "The System home lists nothing about the machine and its settings"]) // prettier-ignore
        resources.includes("disk") && resources.includes("certificates")
        assert.deepEqual(unsaid, [])
        assert.deepEqual(incidents, [["zero", 0, "change"]])
        // one that could not be counted is a source that failed, and not that none waits
        assert.deepEqual([approvals, isRefused], [[3, null, "AgaPending", "3 requests of agents wait for approval"], true])
        assert.deepEqual(
            system,
            ["attention", "incidents", "messages", "approvals"].map(what => "system.room." + what)
        )
        if (dev) assert.deepEqual(dev, ["dev.room.overview"])
        else log.info("Dev AIDE is not loaded: its source is not looked for")
        assert.deepEqual(others, [])
    }
})
