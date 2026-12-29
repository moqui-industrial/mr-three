// Who is seen in the village (PresenceServices, script/Seen.js, Room.js zonesOf): what the framework's rooms are answered for each kind of person in
// each kind of place, that only who chose it is shown, that a right that is taken away is gone with the next answer, and that asking writes
// nothing. What is made of the answers is the framework's own test, and the page's side VillagePeople's (test/client).
// Run: ./moq test mr-three --spec Presence
const {call, accountOf, join, signIn} = ec.resource.script("component://mr-three/test/BasketsLib.js")
const CLERK = "finance.ar",
    CLOSER = "finance.approve",
    PICKER = "warehouse.pick",
    ADMIT = "ironstone.three.PresenceServices.admit#Person",
    STORE = "ironstone.three.PresenceServices.store#Presence",
    MEMBER = "moqui.security.UserGroupMember",
    PREFERENCE = "moqui.security.UserPreference",
    STATUS = "moqui.security.UserStatus"
const PEOPLE = [CLERK, CLOSER, PICKER]
const idOf = username => accountOf(username).userId
/** What run answers as the person, with their own rights, or how they were refused. */
function as(username, run) {
    if (username) signIn(username)
    ec.artifactExecution.enableAuthz()
    try {
        return run()
    } catch (error) {
        return "refused: " + /not authorized/.test(String(error.message))
    } finally {
        ec.artifactExecution.disableAuthz()
        ec.message.clearErrors()
    }
}
const admit = place => call(ADMIT, {place: "three/" + place})
/** Each zone with how those in it are seen, a "+" where the person may enter it, and its sound where it has one. */
const zonesIn = ({admitted, zones}) =>
    admitted ? Array.from(zones, ({id, sees, enters, sound}) => id + " " + sees + (enters ? "+" : "") + (sound === undefined ? "" : " " + sound)).join() : "none" // prettier-ignore
const choose = (preferenceKey, preferenceValue) => ec.user.setPreference(preferenceKey, preferenceValue)
/** With one membership more, or none of them, for as long as run takes. */
function member(username, userGroupId, run) {
    // as a row alone: Mantle's rule of whose account may be from outside refuses one to staff
    const wasOff = ec.artifactExecution.disableEntityEca(),
        row = ec.entity
            .makeValue(MEMBER)
            .setAll({userId: idOf(username), userGroupId, fromDate: ec.user.nowTimestamp})
            .setSequencedIdPrimary()
            .create()
    if (!wasOff) ec.artifactExecution.enableEntityEca()
    try {
        return run()
    } finally {
        row.delete()
    }
}
const status = statusEnumId => {
    const row = {
        userId: ec.user.userId,
        statusEnumId,
        lastSeenDate: ec.user.nowTimestamp,
        lastActiveDate: ec.user.nowTimestamp,
        inCall: "N"
    }
    return more =>
        ec.entity
            .makeValue(STATUS)
            .setAll({...row, ...more})
            .createOrUpdate()
}
let had = []

spec({
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        had = Array.from(ec.entity.find(MEMBER).condition("userGroupId", "THREE_WORLD_USERS").list(), ({userId}) => userId)
        join(Object.fromEntries(PEOPLE.map(username => [username, []])))
    },
    // the specs of a run share a database
    cleanupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
        for (const username of PEOPLE) {
            const userId = idOf(username)
            if (!had.includes(userId)) ec.entity.find(MEMBER).condition({userGroupId: "THREE_WORLD_USERS", userId}).deleteAll()
            ec.entity
                .find(PREFERENCE)
                .condition({userId})
                .condition("preferenceKey", "in", ["THREE_SHOWN", "THREE_FIGURE"])
                .deleteAll()
            ec.entity.find(STATUS).condition({userId}).deleteAll()
        }
    }
})

feature(
    "each person is in the zones that are theirs: the front for all, the back for who has the app, a bay for who may enter it, and no place that is not there for them; each zone they may enter has a sound of its own, and no other has one",
    {
        when() {
            const HOUSES = ["street", "counting", "barn", "guild", "gatehouse", "none", "../exterior"],
                seen = Object.fromEntries(
                    PEOPLE.map(username => [username, as(username, () => HOUSES.map(house => zonesIn(admit(house))))])
                ),
                {bounds, zones, says} = as(CLERK, () => admit("counting")),
                street = as(null, () => admit("street")),
                // a caller that has authorization off opens nothing by it
                bare = zonesIn(admit("guild")),
                // the app is taken away while they are there
                end = thruDate =>
                    ec.entity
                        .find(MEMBER)
                        .condition("userId", idOf(CLERK))
                        .condition("userGroupId", "not-equals", "THREE_WORLD_USERS")
                        .updateAll({thruDate})
            end(ec.user.nowTimestamp)
            // of a bay behind the glass the page of who has not the app says no more than the room does
            const told = as(PICKER, () => Array.from(screenTest("apps/village").renderMode("tui").render("Town/zones", {house: "counting"}).jsonObject.room.zones, ({id}) => id).join()) // prettier-ignore
            const without = as(CLERK, () => ["counting", "street"].map(house => zonesIn(admit(house))))
            end(null)
            return {seen, bounds, zones, says, street, bare, told, without}
        },
        then({seen, bounds, zones, says, street, bare, told, without}) {
            told == "back,front"
            const none = ["none", "none", "none"]
            // another spec of the run may have given her two apps more
            seen[CLOSER].splice(2, 2)
            assert.deepEqual(seen, {
                [CLERK]: ["street full+ street", "close none,back full+ back,front full+ front", "none", "none", ...none],
                [CLOSER]: ["street full+ street", "close full+ close,back full+ back,front full+ front", ...none],
                [PICKER]: ["street full+ street", "close none,back veiled,front full+ front", "back full+ back", "none", ...none]
            })
            bare == "none"
            assert.deepEqual(without, ["close none,back veiled,front full+ front", "street full+ street"])
            // the bay before the back it is in, in metres
            assert.deepEqual(
                [bounds, zones.map(({boxes}) => boxes)],
                [
                    [0, 0, 16, 15],
                    [[[0, 0, 4.6, 3.4]], [[0, 0, 16, 11]], [[0, 11, 16, 15]]]
                ]
            )
            assert.deepEqual([street.bounds, street.zones[0].boxes], [[-50, -64, 62, 56], [[-50, -64, 62, 56]]])
            // the bell alone is heard behind the glass, and there is one only where there is a counter
            assert.deepEqual(
                Object.keys(says).filter(what => says[what].crosses),
                ["bell"]
            )
            !("bell" in street.says)
            // whose figure it is goes by the chat's own rule in the town
            street.memberIds == false
        }
    }
)

feature(
    "who may not enter the village, someone from outside, an agent and an access token are in no place, and these two can make nobody seen",
    {
        when() {
            // what each of them comes to with a choice for the person, by the service, the page and the shell; the choice there is then
            const chooses = () => {
                const {userId} = ec.user,
                    shown = () => ec.entity.find(PREFERENCE).condition({userId, preferenceKey: "THREE_SHOWN"}).disableAuthz().one()?.preferenceValue || "-", // prettier-ignore
                    by = value => {
                        try {
                            return call(STORE, {shown: value}).shown
                        } catch (error) {
                            ec.message.clearErrors()
                            return error.message
                        }
                    },
                    page = () => screenTest("apps/village").renderMode("tui").render("Town/seen", {shown: "town"}, "post").errorMessages.join() // prettier-ignore
                const shell = () => void screenTest("apps").render("setPreference", {preferenceKey: "THREE_SHOWN", preferenceValue: "all"}, "post") // prettier-ignore
                const looks = () => {
                    try {
                        return call(STORE, {figure: {}}).figure
                    } catch (error) {
                        ec.message.clearErrors()
                        return error.message
                    }
                }
                return [by("all"), page(), shell(), shown(), by("none"), shown(), looks()]
            }
            const of = () => (admit("street").admitted ? "in" : "out")
            const token = () => {
                const {accessToken: token} = call("org.moqui.impl.UserServices.create#UserAccessToken", {description: "Spec"})
                ec.artifactExecution.enableAuthz()
                return [ec.user.loginUserKey(token, "git"), ec.user.loginKeyKind, of(), ...chooses()]
            }
            return {
                staff: as(PICKER, of),
                outside: member(PICKER, "BOSS_PROJECT_CLIENT", () => as(PICKER, of)),
                agent: as(PICKER, () => withWithheld({permissions: ["NONE"]}, of)),
                chosen: as(PICKER, () => withWithheld({permissions: ["NONE"]}, chooses)),
                // as nobody was asked yet
                unasked: ec.entity.find(PREFERENCE).condition({userId: idOf(PICKER), preferenceKey: "THREE_SHOWN"}).deleteAll(), // prettier-ignore
                stranger: as("catalog.reader", of),
                token: as(PICKER, () => (ec.artifactExecution.disableAuthz(), token()))
            }
        },
        then({staff, outside, agent, chosen, stranger, token}) {
            assert.deepEqual([staff, outside, agent, stranger], ["in", "out", "out", "out"])
            const REFUSED = "Only you yourself can choose that others see you",
                choices = [REFUSED, REFUSED, undefined, "-", "none", "none", "Only you yourself can choose how you look"]
            assert.deepEqual(chosen, choices)
            assert.deepEqual(token, [true, "token", "out", ...choices])
        }
    }
)

feature(
    "only who chose it is shown, in the places they chose and while the chat does not have them invisible; the choice is theirs alone, and is kept in their preference and in no message",
    {
        when() {
            signIn(CLERK)
            const shown = () =>
                    ["street", "counting"].map(place => (as(null, () => admit(place)).shown ? "seen" : "-")).join(" "),
                {userId} = ec.user
            // what a group has for everybody is nobody's own choice
            const group = ec.entity
                .makeValue("moqui.security.UserGroupPreference")
                .setAll({userGroupId: "THREE_WORLD_USERS", preferenceKey: "THREE_SHOWN", preferenceValue: "all"})
                .create()
            const unasked = [
                shown(),
                ec.user.getPreference("THREE_SHOWN"),
                as(null, () => screenTest("apps/village").renderMode("tui").render("Map/town").jsonObject.choices.shown)
            ]
            group.delete()
            // by the page and by the settings; another value is refused, and one that the shell was sent is none
            const post = (path, parameters) =>
                as(null, () => {
                    const {errorMessages} = screenTest("apps/village").renderMode("tui").render(path, parameters, "post")
                    return errorMessages.join() || shown()
                })
            const chosen = [
                ...["all", "town", "none", "both"].map(value => post("Town/seen", {shown: value})),
                post("Settings/savePeople", {townSeen: "all"}),
                post("Settings/savePeople", {townSeen: ""})
            ]
            choose("THREE_SHOWN", "everywhere")
            const odd = shown()
            choose("THREE_SHOWN", "all")
            // whoever may write the row writes no choice for them but that nobody sees them
            const stored = () => ec.entity.find(PREFERENCE).condition({userId, preferenceKey: "THREE_SHOWN"}).one()
            signIn(CLOSER)
            const byOther = ["town", "none"].map(preferenceValue => {
                try {
                    stored().setAll({preferenceValue}).update()
                } catch (error) {
                    ec.message.clearErrors()
                }
                return stored().preferenceValue
            })
            signIn(CLERK)
            choose("THREE_SHOWN", "all")
            const states = [["UpsOnline"], ["UpsAway"], ["UpsDnd"], ["UpsDnd", {inCall: "Y"}], ["UpsInvisible"]].map(
                ([id, more]) => {
                    status(id)(more)
                    const {shown, status: said} = as(null, () => admit("counting"))
                    return said + (shown ? "" : ", not shown")
                }
            )
            // a look goes to others as the ids there are and nothing else, whichever way it was kept
            const LOOK = {body: "coat", coat: "ochre", skin: "tone4", hair: "gray", hat: "straw", cloak: "none"},
                figure = () => as(null, () => admit("street")).figure,
                // by chance they look the same in the street, in a room and in another tab
                drawn = [admit("street").figure.chance, admit("counting").figure.chance],
                wear = given =>
                    as(null, () => {
                        try {
                            return call(STORE, {figure: given}).figure
                        } catch (error) {
                            return error.message
                        }
                    })
            const figures = [
                wear({...LOOK, note: "Call me, now"}),
                figure(),
                wear({...LOOK, hat: "Call me, now"}),
                figure(),
                ...["{not a look", JSON.stringify({...LOOK, hat: "constructor"}), JSON.stringify([LOOK])].map(text => {
                    choose("THREE_FIGURE", text)
                    return figure()
                }),
                wear(LOOK),
                wear({}),
                figure()
            ]
            const messages = Number(
                ec.entity.find("moqui.security.user.NotificationMessage").condition("topic", "ThreeSeen").count()
            )
            return {unasked, chosen, odd, byOther, states, LOOK, drawn, figures, messages}
        },
        then({unasked, chosen, odd, byOther, states, LOOK, drawn, figures, messages}) {
            messages == 0
            assert.deepEqual(byOther, ["all", "none"])
            const [chance] = drawn
            assert.deepEqual([chance.length, drawn[1]], [12, chance])
            assert.deepEqual(unasked, ["- -", "all", ""])
            assert.deepEqual(chosen, ["seen seen", "seen -", "- -", "Choose who sees you", "seen seen", "Choose who sees you"])
            odd == "- -"
            assert.deepEqual(states, ["available", "away", "busy", "call", "available, not shown"])
            assert.deepEqual(figures, [
                LOOK,
                LOOK,
                "Choose how you look",
                LOOK,
                {chance},
                {chance},
                {chance},
                LOOK,
                {chance},
                {chance}
            ])
        }
    }
)

feature("asking for a place writes nothing", {
    when() {
        const written = () =>
            ec.entity.runSqlStatement("transactional", "SELECT pg_current_xact_id_if_assigned()::text", 1).records[0][0]
        signIn(PICKER)
        const began = ec.transaction.begin(null)
        try {
            const admitted = as(null, () => ["street", "barn", "counting", "guild"].map(place => admit(place).admitted)),
                before = written()
            // so a write would have been seen
            choose("THREE_SOUND", "")
            return {admitted, before, after: written()}
        } finally {
            ec.transaction.rollback(began, "Nothing of this is kept", null)
        }
    },
    then({admitted, before, after}) {
        assert.deepEqual(admitted, [true, true, true, false])
        !before
        !!after
    }
})
