// Everything of the village asked by request as a visitor, a customer without the group, a client of a project and a child's account, against one
// table: each page and transition (OPEN and CLOSED of VisitorLib, which test/Visitors.spec.js holds to the screens' files) and each service of
// the component. The pages that are open to a visitor are drawn, and have nothing of an app. The two captures of the framework's own REST
// services, which every signed-in account may use for its own drive and notes, are here as they are (docs/security/Attack-Surface-Apps-THREE.md,
// Visitors).
// Run: ./moq accept mr-three --spec VisitorAccess
const {OPEN, CLOSED, pathsOf, visitor, join, publish, unpublish, asVisitor} = ec.resource.script("component://mr-three/test/VisitorLib.js"),
    town = ec.resource.script("component://mr-three/script/Town.js")
const SERVICES = "component://mr-three/service/ironstone/three",
    /** The services that are open to a visitor; the first two to every user, who is refused or admitted by what they answer. */
    SERVED = ["PresenceServices.admit#Person", "PresenceServices.store#Presence", "SpaceServices.get#SpaceState", "ModServices.store#Look"],
    /** A place is asked for of everybody who is at a meeting, and is refused in its answer. */
    ANSWERED = ["PresenceServices.admit#Person", "PresenceServices.store#Presence"],
    GUARDED = "THREE_TEST_GUARDED"
const PEOPLE = {
    visitor: "access.visitor",
    customer: "access.customer",
    client: "access.client",
    child: "access.child"
}
const REFUSED = /is not authorized for/,
    ask = (path, parameters = {}, method = null, mode = "tui") =>
        screenTest("apps/village").renderMode(mode).render(path, parameters, method),
    parameters = {house: "counting", place: "three/street", room: "counting", worldId: "millrace", theme: "millrace"}

/** The transitions that take no GET, by the files of the screens. */
const posted = page =>
    new Set(
        Array.from(
            ec.resource.getLocationText(`component://mr-three/screen/village${page && "/" + page}.xml`, false).matchAll(/<transition name="([^"]+)" method="post"/g), // prettier-ignore
            ([, name]) => [page, name].filter(Boolean).join("/")
        )
    )

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        publish()
        const {userId} = visitor(PEOPLE.visitor)
        // an app's groups besides, which open nothing of it here
        for (const group of ["BOSS_ACCOUNTING", "BOSS_ACCOUNTING_AR"]) join(userId, group)
        visitor(PEOPLE.customer, {groups: []})
        visitor(PEOPLE.client, {groups: ["THREE_WORLD_VISITORS", "BOSS_PROJECT_CLIENT"]})
        ec.entity.makeValue("moqui.security.UserGroup").setAll({userGroupId: GUARDED, description: "Guarded"}).createOrUpdate()
        ec.entity.makeValue("moqui.security.UserGroupPermission").setAll({userGroupPermissionId: GUARDED, userGroupId: GUARDED, userPermissionId: "GUARDED_ACCOUNT", fromDate: "2026-01-01 00:00:00"}).createOrUpdate() // prettier-ignore
        visitor(PEOPLE.child, {groups: ["THREE_WORLD_VISITORS", GUARDED]})
    },
    cleanupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        unpublish()
    }
})

feature("of the village's pages and transitions the #who has those of the table and no other", {
    where: Object.keys(PEOPLE).map(who => ({who})),
    when({who}) {
        const open = pathsOf(OPEN),
            pages = Object.keys(OPEN),
            paths = [...pages.filter(Boolean), ...open, ...pathsOf(CLOSED)],
            post = new Set([...new Set([...Object.keys(OPEN), ...Object.keys(CLOSED)])].flatMap(page => [...posted(page)]))
        post.add("Settings/formSaveFind")
        return {
            allowed: asVisitor(PEOPLE[who], () =>
                paths.filter(path => {
                    const said = ask(path, parameters, post.has(path) ? "post" : null).errorMessages.join()
                    ec.message.clearErrors()
                    return !REFUSED.test(said)
                })
            ),
            table: [...pages.filter(Boolean), ...open]
        }
    },
    then({allowed, table}, {who}) {
        assert.deepEqual(allowed.sort(), who === "visitor" ? table.sort() : [])
    }
})

feature("of the component's services the #who has those of the table and no other", {
    where: Object.keys(PEOPLE).map(who => ({who})),
    when({who}) {
        const files = Array.from(ec.resource.getLocationReference(SERVICES).directoryEntries, ({fileName}) => String(fileName)).filter(name => name.endsWith(".xml")), // prettier-ignore
            services = files.flatMap(name =>
                Array.from(ec.resource.getLocationText(`${SERVICES}/${name}`, false).matchAll(/<service verb="([^"]+)" noun="([^"]+)"/g), ([, verb, noun]) => `${name.slice(0, -4)}.${verb}#${noun}`) // prettier-ignore
            )
        const answers = asVisitor(PEOPLE[who], () =>
            services.map(name => {
                let said = "",
                    answer = null
                try {
                    answer = ec.service.sync().name("ironstone.three." + name).parameters(parameters).call()
                } catch (error) {
                    said = String(error.message)
                }
                said += ec.message.getErrorsString()
                ec.message.clearErrors()
                return {name, isRefused: REFUSED.test(said) || /may not|not open to you/i.test(said) || answer?.admitted === false, said}
            })
        )
        return {many: services.length, open: answers.filter(({isRefused}) => !isRefused)}
    },
    then({many, open}, {who}) {
        many > 40
        assert.deepEqual(open.map(({name}) => name).sort(), who === "visitor" ? [...SERVED].sort() : [])
    }
})

feature("the pages that are open to a visitor are drawn in #mode, with the counters and without a word of an app", {
    where: [{mode: "html"}, {mode: "tui"}, {mode: "qvt"}],
    when({mode}) {
        return {
            pages: asVisitor(PEOPLE.visitor, () =>
                ["Map", "Town", "Directory", "Room", "Settings"].map(path => {
                    const {output, errorMessages} = ask(path, path === "Room" ? {house: "counting"} : {}, null, mode)
                    return {path, output, errors: errorMessages.join()}
                })
            )
        }
    },
    then({pages}) {
        assert.deepEqual(pages.filter(({errors}) => errors).map(({path, errors}) => [path, errors]), []) // prettier-ignore
        pages.every(({output}) => output.length > 40)
        const apps = town.layout().houses.map(({app}) => app).filter(Boolean),
            // where an app would be led to, in the page's address or a terminal's
            leads = pages.flatMap(({path, output}) => apps.filter(app => new RegExp(`apps/${app}\\b`).test(output)).map(app => `${path}: ${app}`)) // prettier-ignore
        assert.deepEqual(leads, [])
    }
})

feature("the framework's captures are open to a visitor as to every signed-in account, and keep what is captured in their own", {
    when() {
        return asVisitor(PEOPLE.visitor, () => {
            const answers = ["files/capture", "wiki/capture"].map(path => {
                const {errorMessages} = screenTest("rest").render("s1/moqui/" + path, {}, "post"),
                    said = errorMessages.join()
                ec.message.clearErrors()
                return !REFUSED.test(said)
            })
            return {answers}
        })
    },
    then({answers}) {
        assert.deepEqual(answers, [true, true])
    }
})
