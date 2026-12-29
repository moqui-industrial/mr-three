// Fifty people in the town at once, as their pages have it: each opens the town, walks in the street among all the others, goes through one door with
// them and comes out again, once a minute. Their pages say where they are every fifth of a second on their notification socket and are told where the
// others are, as js/presence.mjs does; what the page draws is no part of it, and its modules and kits, which a browser keeps, are not asked for.
//
// Each user makes an account of its own before the timed part, of somebody who works for an organization with the rights of Accounting, and removes it
// after it with all that hangs on it, by the SQL page of Tools: so the administrator of the run needs DATABASE_ADMIN. What stays are the rows of two logs that
// are for keeping, of the accounts made (moqui.entity.EntityAuditLog) and of what the SQL page ran (moqui.entity.DatabaseAudit), and the web sessions until
// they end. A run that was cut off leaves its accounts, which the next one removes as it starts. Run it against a server of your own on its load test conf
// (docs/tools/Load-Runner.md, Notes on measuring), never against one in use, and name its port: the default, 8443, is where a server in use most likely is.
//   MOQUI_TEST_ADMIN_PASSWORD=<password> ./moq test-load mr-three --script TownCrowd -p <port>
// A server that is not on this machine is refused, unless --param elsewhere=true says that it is meant.
//
// How late the others are seen is in the rows "seen ... ms late": somebody walks a line of which each point has its time, the same for all, so a
// position that comes says when it was true. Of each report one of the others is counted, by turns; a report that did not come is "a report missing".

plan({
    title: "A crowd in the town",
    description:
        "People of their own accounts who open the town, walk among each other and go into one room together, once a minute",
    uses: ["http"],
    params: {
        people: {default: 50, description: "How many are there at once; a place tells each of the nearest 50"},
        minutes: {default: 3, description: "How often each opens the town and walks through it, once a minute"},
        house: {default: "counting", description: "The house whose room they go into, one with an app that `groups` opens"},
        groups: {
            default: "BOSS_USERS,BOSS_ACCOUNTING,BOSS_ACCOUNTING_AR",
            description: "The user groups that open the app of that house"
        },
        organization: {default: "ORG_ZIZI_RETAIL", description: "The organization they work for"},
        admin: {default: "john.doe", description: "An administrator, who makes the accounts and removes them"},
        adminPassword: {required: true, secret: true, description: "Their password"},
        elsewhere: {default: false, description: "true for a server that is not on this machine, which is refused otherwise"}
    }
})

// it makes accounts with rights, and deletes rows: never at a server by mistake
if (!params.elsewhere && !/^(localhost|.+\.localhost|127(\.\d+){3}|\[?::1\]?)$/.test(server.host))
    throw new Error(
        `${server.url} is not on this machine. This load makes accounts there and removes them: --param elsewhere=true if that is meant`
    )

const PEOPLE = params.people,
    MINUTE = 60000,
    /** Milliseconds between two reports of a page, and between two turns of the server. */
    STEP = 200,
    /** Of each minute: all come within the first seconds of it, go through the door from this second on, and are out of the room at this one. */
    COME = 5000,
    DOOR = 38000,
    OUT = 56000,
    /** How a visit of a place is walked, in metres a second: as the page's figure does between its walk and its run. */
    PACE = 3
const {area} = JSON.parse(files.read(`mod/millrace/world/${params.house}.json`)).zones.find(({id}) => id === "back")
/** Where they walk to and fro: a line from x0, so many metres long, each on one of their own behind the others. */
const LINES = {
    street: {place: "street", x0: -10, long: 20, z: user => 8 + (user % 50) * 0.5},
    room: {place: params.house, x0: area[0] + 5, long: area[2] - 6, z: user => area[1] + 4 + ((user % 50) / 50) * (area[3] - 5)}
}

// ----- The walk -----

/** Milliseconds of one way there and back. */
const roundOf = ({long}) => ((2 * long) / PACE) * 1000
/** Where somebody is at a time, as a page says it. */
function spotAt(line, user, time) {
    const gone = ((time % roundOf(line)) / 1000) * PACE,
        isBack = gone > line.long,
        x = line.x0 + (isBack ? 2 * line.long - gone : gone)
    return {at: [Math.round(x * 100) / 100, Math.round(line.z(user) * 100) / 100], turn: isBack ? 270 : 90}
}
/** How many milliseconds ago somebody was where they are told to be: [id, x, z, turn, gait] of a snapshot, in centimetres. */
function lateness(line, [, x, , turn], now) {
    const along = x / 100 - line.x0,
        gone = turn === 270 ? 2 * line.long - along : along,
        all = roundOf(line),
        late = (now - (gone / PACE) * 1000) % all
    // a position is rounded to 3 ms, so one that has just come may seem to be ahead
    return late > all - 50 ? 0 : late
}
/** The name of the row for a time: by 50 ms up to half a second, and by the second above that. */
function rowOf(late) {
    const by = late < 500 ? 50 : 1000,
        from = Math.floor(late / by) * by,
        text = value => String(value).padStart(4, "0")
    return late < 500 ? `seen ${text(from)}-${text(from + by)} ms late` : `seen ${late < 1000 ? "0500" : text(from)}-${text(from + 1000)} ms late` // prettier-ignore
}
const count = name => step(name, () => {})

// ----- The accounts -----

const nameOf = user => `town.crowd.${user}`,
    idOf = user => `TOWN_CROWD_${user}`
const SQL = "/apps/tools/Sql/",
    ACCOUNTS = "/apps/system/Security/UserAccount/"
/** Accounts are made and removed ten a second: for some hundred at once the server says that it is busy, and that is not what is measured. */
const inTurn = user => sleep(user * 100)
/** The administrator's own session, in which nothing is timed. */
function administrator() {
    const admin = session({user: params.admin, password: params.adminPassword})
    admin.get(SQL, {follow: true})
    return admin
}
function answerOf(response, what) {
    const answer = response.json()
    if (answer.errors) throw new Error(`${what}: ${answer.errors}`)
    return answer
}
/** The rows of a query. */
function rowsOf(admin, sqlText) {
    const {results} = answerOf(admin.post(SQL + "run", {form: {sqlText, limit: 5000}}), "SQL"),
        [{records, error}] = results
    if (error) throw new Error(`${sqlText}: ${error}`)
    return records
}
/** Runs statements that change rows, each by itself, and answers what failed. */
function change(admin, statements) {
    const form = {sqlText: statements.join(";\n"), allowChanges: "true", eachOnOwn: "true"}
    form.token = answerOf(admin.post(SQL + "classify", {form}), "SQL").token
    return answerOf(admin.post(SQL + "run", {form}), "SQL").results.flatMap(({sql, error}) => (error ? [`${sql}: ${error}`] : []))
}
/** The columns by which a row hangs on somebody. */
const THEIRS = ["user_id", "sender_user_id", "party_id", "from_party_id"]
/** Removes accounts, `parties` being the condition on their party, with all that names them: of each table that this server has, as the walk itself
 *  leaves rows of the framework's behind it (visits, preferences, rooms of the chat). */
function remove(admin, parties) {
    const users = rowsOf(admin, `SELECT user_id FROM user_account WHERE party_id ${parties}`).map(([userId]) => `'${userId}'`).join(", ") || "''", // prettier-ignore
        columns = rowsOf(
            admin,
            `SELECT table_name, column_name FROM information_schema.columns JOIN information_schema.tables USING (table_schema, table_name)
             WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' AND column_name IN (${THEIRS.map(name => `'${name}'`)})`
        ),
        rows = columns.map(
            ([table, column]) => `FROM ${table} WHERE ${column} ${column.endsWith("user_id") ? `IN (${users})` : parties}`
        ),
        // most tables have none, which one question says of all
        ask = rows.map((from, at) => `SELECT ${at} WHERE EXISTS (SELECT 1 ${from})`).join(" UNION ALL ")
    let failed = []
    // a row that another table still names goes with the next round, once that one is gone
    for (let round = 0; round < 6; round++) {
        const found = rowsOf(admin, ask)
        if (!found.length) return
        failed = change(admin, found.map(([at]) => "DELETE " + rows[at])) // prettier-ignore
    }
    throw new Error(`Not all of an account was removed: ${failed.join("\n")}`)
}
/** Makes the account of a user of the run and answers its session. */
function join(admin, user) {
    const partyId = idOf(user),
        fromDate = "2026-01-01 00:00:00",
        password = `Tc-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`,
        rows = [
            {_entity: "mantle.party.Party", partyId, partyTypeEnumId: "PtyPerson"},
            {_entity: "mantle.party.Person", partyId, firstName: "Crowd", lastName: String(user)},
            {_entity: "mantle.party.PartyRelationship", partyRelationshipId: partyId, relationshipTypeEnumId: "PrtAgent", fromPartyId: partyId, toPartyId: params.organization, toRoleTypeId: "OrgInternal", fromDate} // prettier-ignore
        ]
    admin.post("/apps/tools/Data/Load/load", {form: {jsonText: JSON.stringify(rows)}})
    admin.post(ACCOUNTS + "UserAccountList/createUserAccount", {form: {username: nameOf(user), userFullName: `Crowd ${user}`, partyId, newPassword: password, newPasswordVerify: password, locale: "en_US"}}) // prettier-ignore
    const [[userId] = []] = rowsOf(admin, `SELECT user_id FROM user_account WHERE party_id = '${partyId}'`)
    if (!userId) throw new Error(`The account ${nameOf(user)} was not made`)
    for (const userGroupId of ["THREE_WORLD_USERS", ...params.groups.split(",")])
        admin.post(ACCOUNTS + "UserAccountDetail/createUserGroupMember", {form: {userId, userGroupId, fromDate}})
    return {userId, web: session({user: nameOf(user), password})}
}

// ----- A visit -----

/** What the page asks as the town is opened, in its order; what a browser asks at once is asked here one after the other. */
const SHELL = ["/menuData/apps/village/Town", "/userStatus", "/chatUnread", "/apps/Comms/Calls/activeCalls", "/shellData", "/WebPush/status", "/shellIndicators"] // prettier-ignore
const VILLAGE = "/apps/village/",
    TOWN = [
        [VILLAGE + "Town.qvue", "page: Town.qvue"],
        [VILLAGE + "Map/town", "town: the town itself"],
        [VILLAGE + "Map/baskets", "town: what waits at the doors"],
        [VILLAGE + "Town/hud?counts=0.0", "town: over the town"],
        [VILLAGE + "Town/meetings", "town: the meeting doors"],
        [VILLAGE + "Town/street", "town: the street"]
    ]
function openTown(web) {
    web.get("/qapps/village/Town", {name: "page: the document"})
    for (const path of SHELL) web.get(path, {name: "shell: " + path.replace(/^\/apps/, "")})
    web.post("/userStatusHeartbeat", {name: "shell: /userStatusHeartbeat"})
    for (const [path, name] of TOWN) web.get(path, {name})
}
function openRoom(web) {
    web.get(`${VILLAGE}Town/room`, {params: {house: params.house}, name: "room: the room"})
    web.get(`${VILLAGE}Town/state`, {params: {house: params.house}, name: "room: what its stations read"})
}

/** One page of somebody: its socket, and what it was told of the place it is in. */
class Page {
    constructor({web, userId}, user) {
        Object.assign(this, {user, tab: `crowd${user}`, number: 0, next: 0, turn: user})
        this.socket = ws.connect("/notws", {session: web, name: "socket: opened"})
        if (!this.socket.open) fail(`the socket was refused: ${this.socket.status}`)
        this.say(`subscribe:ALL,chatUser:${userId},userStatus,ThreeSeen`)
    }
    say(frame) {
        this.socket.send(typeof frame === "string" ? frame : JSON.stringify(frame))
    }
    /** Is in a place until a time, and says each fifth of a second where. */
    walk(line, until) {
        const asked = Date.now()
        Object.assign(this, {joined: false, last: 0})
        this.say({
            room: "join",
            place: "three/" + line.place,
            ...spotAt(line, this.user, asked),
            no: ++this.number,
            tab: this.tab
        })
        step("place: until who is there is known", () => {
            while (!this.joined) {
                if (Date.now() - asked > 10000) fail(`no answer of ${line.place}`)
                this.hear(line, 1000)
            }
        })
        // a page's beat has nothing to do with the server's, whose answer this comes after
        this.next = Date.now() + Math.random() * STEP
        while (Date.now() < until) {
            const left = this.next - Date.now()
            if (left > 0) this.hear(line, left)
            else {
                this.say({room: "at", ...spotAt(line, this.user, Date.now()), gait: 1})
                // a page that was late once does not say it twice as fast after that
                this.next = Math.max(this.next + STEP, Date.now() + STEP / 2)
            }
        }
        this.say({room: "leave"})
    }
    /** The next frame, if one comes in so many milliseconds. */
    hear(line, wait) {
        const text = this.socket.receive({timeout: wait / 1000, name: "socket: waited for a frame", expect: ["timeout"]}),
            now = Date.now()
        if (!text) {
            if (!this.socket.open) fail("the socket was closed")
            return
        }
        const frame = text.startsWith("{") ? JSON.parse(text) : {}
        if (frame.room === "joined" && frame.no === this.number) this.joined = true
        else if (frame.room === "left" && frame.place === "three/" + line.place) fail(`out of ${line.place}: ${frame.why}`)
        else if (frame.room === "snap" && frame.place === "three/" + line.place) this.seen(line, frame.at || [], now)
    }
    seen(line, at, now) {
        // two that are missing between this and the one before are counted as two
        const missing = this.last ? Math.round((now - this.last) / STEP) - 1 : 0
        for (let one = 0; one < missing; one++) count("a report missing")
        this.last = now
        if (!at.length) return
        count(rowOf(lateness(line, at[this.turn++ % at.length], now)))
        if (at.length >= PEOPLE - 1) count("a report of everybody")
    }
}

scenario("crowd", {
    users: PEOPLE,
    iterations: params.minutes,
    setup(user) {
        inTurn(user)
        const admin = administrator()
        remove(admin, `= '${idOf(user)}'`)
        Object.assign(this, join(admin, user))
        // seen everywhere, as they chose
        this.web.post(VILLAGE + "Town/seen", {form: {shown: "all"}})
    },
    run(user, iteration) {
        // each minute of the clock begins for all at once, and the first once everybody has an account
        this.from ??= Math.ceil((Date.now() + COME) / MINUTE) * MINUTE
        const begins = this.from + iteration * MINUTE,
            after = share => begins + share + ((user * 7) % PEOPLE) * (COME / PEOPLE),
            until = time => sleep(Math.max(0, time - Date.now()))
        until(after(0))
        step("town: opened", () => openTown(this.web))
        const page = new Page(this, user)
        try {
            page.walk(LINES.street, after(DOOR))
            step("room: opened", () => openRoom(this.web))
            page.walk(LINES.room, begins + OUT)
        } finally {
            page.socket.close()
        }
    },
    teardown(user) {
        inTurn(user)
        remove(administrator(), `= '${idOf(user)}'`)
    }
})
