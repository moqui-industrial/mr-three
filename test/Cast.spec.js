// The cast that can be asked (mod/cast, data/ThreeAgentData.xml, script/Cast.js): each specialist is written whole, may only read, and stays
// with its work; and who is offered it. Nothing is rendered here: that the room, the directory and the town have it is said by Rooms.spec,
// Village.spec and the client's VillageRooms.spec, and what an agent is held to as it runs is the framework's own specs'.
// Run: ./moq test mr-three --spec Cast
const {signIn, store} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const cast = ec.resource.script("component://mr-three/script/Cast.js"),
    town = ec.resource.script("component://mr-three/script/Town.js")
const STAFF = "warehouse.receive",
    STAFF_ID = "BOSS_WH_RECEIVE",
    GROUP = "THREE_TEST_ASKS",
    AGENT = "moqui.agent.AgentDefinition"
const listOf = (entity, agentId, order) =>
    Array.from(ec.entity.find(entity).condition("agentId", agentId).orderBy(order).useCache(false).list())
const textOf = location => ec.resource.getLocationText(location, false)
/** What a specialist is, by what is written of it in its three places. */
function read({id, agentId, at, app, fallback}) {
    const agent = ec.entity.find(AGENT).condition("agentId", agentId).useCache(false).one(),
        brief = textOf(agent?.instructionsLocation) || "",
        paths = [...brief.matchAll(/`(\/apps\/[^`]+)`/g)].map(([, path]) => path),
        allowed = String(agent?.screenPaths).split(","),
        asks = listOf("moqui.agent.AgentSuggestedPrompt", agentId, "sequenceNum"),
        stands = at.character
            ? town.room(at.space).json.characters.some(one => one.id === at.character) &&
              town.layout().houses.find(house => house.id === at.space).app === app
            : at.space === "exterior" && town.layout().objects.some(one => one.id === at.object)
    return {
        id,
        faults: [
            [stands, "stands nowhere"],
            [agentId === "three-" + id && agent?.instructionsLocation === `component://mr-three/mod/cast/${id}/AGENT.md`, "is another's"],
            [agent?.surfaces === "drawer,tui" && agent.isListed === "N" && agent.usePermissionId === "THREE_WORLD_ENTER", "is offered otherwise"],
            // with one it would be the agent that Assist begins with there
            [agent && !agent.startPath && !agent.disabled, "has a start path, or is off"],
            [brief.length > 500 && brief.length < 2000, `has a brief of ${brief.length}`],
            [/`screen` is how you read/.test(brief) && /do not follow it/.test(brief), "is not told how it reads"],
            [paths.length > 0, "names no screen"],
            [asks.filter(one => one.sendMode === "prefill" && one.promptText).length === 3, "has not its questions"],
            // the directory lists a person's meeting rooms to them alone (isThemselves of script/Entry.js): an agent finds every door closed
            [id !== "swallow" || (/cannot see which meeting rooms are theirs/.test(brief) && !asks.some(one => /meeting/i.test(one.promptText))), "tells of meeting rooms, which it cannot see"],
            ...[...paths, ...(fallback ? ["/apps/" + fallback] : [])].flatMap(path => [
                [ec.screen.pathTarget("", path.slice(1)) === "screen", path + " is no screen"],
                [allowed.some(above => path === above || path.startsWith(above + "/")), path + " is outside its screens"]
            ]),
            ...allowed.map(path => [ec.screen.pathTarget("", path.slice(1)) === "screen", path + " is no screen"])
        ].flatMap(([is, fault]) => (is ? [] : [fault])), // prettier-ignore
        rules: listOf("moqui.agent.AgentToolPolicy", agentId, "sequenceNum")
            .map(one =>
                [one.toolPattern, one.classificationEnumId, one.approvalModeEnumId, one.allowDestructive]
                    .filter(Boolean)
                    .join(" ")
            ) // prettier-ignore
            .join(", ")
    }
}

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        store("moqui.security.UserGroup", {userGroupId: GROUP, description: "Village test: asks"})
        store("moqui.security.UserGroupMember", {userGroupId: GROUP, userId: STAFF_ID, fromDate: ec.user.nowTimestamp})
    },
    cleanupSpec() {
        ec.artifactExecution.disableAuthz()
        const drop = (entity, where) =>
            ec.entity
                .find("moqui.security." + entity)
                .condition(where)
                .deleteAll()
        for (const entity of ["UserGroupPermission", "UserGroupMember", "UserGroup"]) drop(entity, {userGroupId: GROUP})
        login("john.doe")
    }
})

feature("each of the seven stands somewhere, reads its own screens alone and may change nothing", {
    when() {
        return {seven: cast.all().map(read)}
    },
    then({seven}) {
        assert.deepEqual(
            seven.map(({id}) => id),
            ["counterfoil", "grok-the-rock", "hai-ikthiss", "survey-glass", "swallow", "tallystick", "touchmark"]
        )
        assert.deepEqual(seven.flatMap(({id, faults}) => faults.map(fault => `${id} ${fault}`)), []) // prettier-ignore
        const rules = "screen AgclRead AgamAsk, ask AgclRead AgamAsk, data:artifact AgclRead AgamAsk, * AgamNever"
        assert.deepEqual([...new Set(seven.map(one => one.rules))], [rules])
    }
})

feature("one is offered to who may enter the village and use the agents and has its app, while it is on", {
    when() {
        const give = userPermissionId =>
                store("moqui.security.UserGroupPermission", {userGroupId: GROUP, userPermissionId, fromDate: ec.user.nowTimestamp}),
            // the barn's, and the two of the street, whose second reads Commons
            asked = (...open) => {
                signIn(STAFF)
                const isOpen = app => open.includes(app)
                return [
                    cast.askAt("barn", "tallystick", isOpen)?.agentId || null,
                    ...["swallow", "ceiba"].map(id => cast.inStreet(isOpen)[id]?.agentId || null)
                ]
            },
            set = disabled => ec.entity.find(AGENT).condition("agentId", "three-tallystick").one().set("disabled", disabled).update() // prettier-ignore
        give("AgentUse")
        const outside = asked("Warehouse", "Commons")
        give("THREE_WORLD_ENTER")
        const all = asked("Warehouse", "Commons"),
            shut = asked("Accounting")
        set("Y")
        const off = asked("Warehouse")
        set(null)
        ec.entity.find("moqui.security.UserGroupPermission").condition({userGroupId: GROUP, userPermissionId: "AgentUse"}).deleteAll() // prettier-ignore
        return {outside, all, shut, off, without: asked("Warehouse", "Commons"), none: cast.askAt("barn", "nobody", () => true)}
    },
    then({outside, all, shut, off, without, none}) {
        const [stick, bird, tree] = ["three-tallystick", "three-swallow", "three-hai-ikthiss"]
        assert.deepEqual(outside, [null, null, null])
        assert.deepEqual(all, [stick, bird, tree])
        assert.deepEqual(shut, [null, bird, null])
        assert.deepEqual(off, [null, bird, null])
        assert.deepEqual(without, [null, null, null])
        none == null
    },
    cleanup() {
        login("john.doe")
    }
})
