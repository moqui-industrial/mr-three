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
// The winding house: what its stations read of this installation, for who looks after it, and what each of them says. How such a file is
// made is in RoomSources.js.

const {probe, L, say, shared, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

/** System's own Home, asked once for all the stations: it goes through the machine's resources, the listeners and every check of
 *  readiness, and answers what needs an administrator, the worst first. Each item is one line with the page that settles it. */
const attention = isAnew =>
    shared(
        "system.attention",
        300,
        () => {
            const {items} = probe("moqui.tools.SystemHomeServices.get#SystemAttention")
            return {items: Array.from(items, ({key, text, link, parameters}) => ({key, text, link, parameters}))}
        },
        {isAnew}
    )
const APPS = "/apps/"
// an item as a row, with its link where that is a page of this app
const rowOf = ({text, link, parameters}) => ({
    title: text,
    ...(String(link || "").startsWith(APPS + "system/")
        ? {screen: link.slice(APPS.length), parameters: Object.fromEntries(Object.entries(parameters || {}).filter(([, value]) => value != null))} // prettier-ignore
        : {})
})
/** What Home lists, all of it or only what is settled in these sections. */
const listed = sections => (asked, isAnew) => {
    const {asOf, items} = attention(isAnew),
        here = items.filter(({link}) => !sections || sections.includes(String(link || "").split("/")[3]))
    return {asOf, value: here.length, rows: here.slice(0, 5).map(rowOf)}
}
function messagesFailed() {
    // of the days that the list shows by itself
    const parameters = {state: "failed"},
        {messageCount, defaultDays} = probe("org.moqui.admin.OperationServices.find#Messages", {...parameters, pageSize: 1})
    return {value: messageCount, parameters, about: {days: defaultDays}}
}
const incidents = () => ({
    value: Array.from(probe("org.moqui.monitor.MonitorServices.list#Incidents", {statusId: "open"}).incidents || []).length
})
// The list shows the days that it is told; the flag says only that one waits
function approvals(asked, isAnew) {
    const {asOf, items} = attention(isAnew)
    return {asOf, value: items.some(({key}) => key === "approvals") ? 1 : 0, parameters: {statusId: "AgaPending"}}
}

const HOME = "Open the System home"
const sources = {
    "system.room.attention": {
        screen: "system/Home",
        ...inApp(
            [
                {key: "attention", kind: "slips", open: HOME, find: listed()},
                {
                    key: "keysAttention",
                    kind: "flag",
                    open: HOME,
                    find: listed(["Access", "Security", "Certificates", "Vaults", "Audit", "Constitution"])
                },
                {
                    key: "engineAttention",
                    kind: "flag",
                    open: HOME,
                    find: listed(["Instances", "Conf", "Components", "Resource", "Operations"])
                }
            ],
            {seconds: 300}
        )
    },
    "system.room.incidents": {
        screen: "system/Monitor/Incidents",
        ...inApp([{key: "incidents", kind: "bell", needs: [["MONITOR_INCIDENT"]], open: "Open Incidents", find: incidents}])
    },
    "system.room.messages": {
        screen: "system/Integrations/SystemMessages",
        ...inApp([{key: "messagesFailed", kind: "stack", needs: [["ADMIN_OPERATION_VIEW"]], find: messagesFailed}])
    },
    "system.room.approvals": {
        screen: "system/Llm/Approvals/ApprovalList",
        ...inApp([{key: "approvals", kind: "flag", open: "Open Approvals", find: approvals}], {seconds: 300})
    }
}

// what a flag stands for: the first line of what Home says there, and that there is more
const first =
    none =>
    ({value, rows}) =>
        !value ? L(none) : value === 1 ? rows[0].title : say("${title}, and more", {title: rows[0].title})
const FAILED = "No system message of the last ${days} days has failed"
const words = {
    attention: [
        "Needs attention",
        "Nothing here needs an administrator",
        "1 thing needs an administrator",
        "${count} things need an administrator"
    ],
    keysAttention: ["Keys and access", first("Nothing about keys and access needs an administrator")],
    engineAttention: ["The engine", first("Nothing about how the server runs needs an administrator")],
    incidents: ["Incidents", "No incident is open", "An incident is open"],
    messagesFailed: [
        "Failed messages",
        ({value, about: {days}}) =>
            say(
                !value
                    ? FAILED
                    : value === 1
                      ? "1 system message of the last ${days} days has failed"
                      : "${count} system messages of the last ${days} days have failed",
                {count: value, days}
            )
    ],
    approvals: ["Approvals", "No agent waits for an approval", "An agent waits for an approval", "An agent waits for an approval"]
}

;({sources, words})
