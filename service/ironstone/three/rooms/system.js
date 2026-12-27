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

const {entity, probe, L, say, shared, firstOf, inApp} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)

/** System's own Home, asked once for all the stations: it goes through the machine's resources, the listeners and every check of
 *  readiness, and answers what needs an administrator, the worst first. Each item is one line with the page that settles it. */
const attention = isAnew =>
    shared(
        "system.attention",
        300,
        () => {
            const {items} = probe("moqui.tools.SystemHomeServices.get#SystemAttention")
            return {items: Array.from(items, item => ({key: item.key, text: textOf(item), link: item.link, parameters: item.parameters}))} // prettier-ignore
        },
        {isAnew}
    )
/** The checks that Home has no line for are those of the server alone, and not of the apps, which the Seal house counts too. */
const textOf = ({key, text, count}) =>
    key !== "readiness" || !count
        ? text
        : say(count === 1 ? "1 more check of the server is not ready" : "${count} more checks of the server are not ready", {
              count
          })
const APPS = "/apps/"
// an item as a row, with its link where that is a page of this app
const rowOf = ({text, link, parameters}) => ({
    title: text,
    ...(String(link || "").startsWith(APPS + "system/")
        ? {screen: link.slice(APPS.length), parameters: Object.fromEntries(Object.entries(parameters || {}).filter(([, value]) => value != null))} // prettier-ignore
        : {})
})
/** All that Home lists. */
function listed(asked, isAnew) {
    const {asOf, items} = attention(isAnew)
    return {asOf, value: items.length, rows: firstOf(items.map(rowOf))}
}
/** That Home lists something of a kind, and not how much, as the page has the rest beside it: the items of these keys, which lead to another
 *  page or to none, and what is settled in these sections, as each check of readiness is that an app adds. */
const flagged =
    ({keys, sections}) =>
    (asked, isAnew) => {
        const {asOf, items} = attention(isAnew),
            here = items.filter(({key, link}) => keys.includes(key) || sections.includes(String(link || "").split("/")[3]))
        // the sentence is the one line itself and leads where it does, or says of what there are several, which are below it
        if (here.length === 1) {
            const [{title, screen, parameters}] = here.map(rowOf)
            return {asOf, value: 1, about: {title}, ...(screen && {open: "Open it", screen, parameters})}
        }
        return {asOf, value: here.length ? 1 : 0, rows: firstOf(here.map(rowOf))}
    }
const KEYS = {
        keys: ["certificates", "acmeRenewal", "selfSignedCertificate", "oldFormatFields", "usernameCollisions"],
        sections: ["Access", "Security", "Certificates", "Vaults", "Audit", "Constitution"]
    },
    ENGINE = {
        keys: [
            ...["disk", "inodes", "memory", "memoryAvailable", "cpu", "openFiles", "swap"],
            ...["workers", "databasePool", "draining"]
        ],
        sections: ["Instances", "Conf", "Components", "Resource", "Operations", "Settings"]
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
// Counted as their list finds them, which has no service. Home's own item will not do: it is left out as well where it could not be read
function approvals() {
    const parameters = {statusId: "AgaPending"}
    return {value: entity("moqui.agent.AgentApproval", parameters).count(), parameters}
}

const HOME = "Open the System home"
const sources = {
    "system.room.attention": {
        screen: "system/Home",
        ...inApp(
            [
                {key: "attention", kind: "slips", open: HOME, find: listed},
                {key: "keysAttention", kind: "flag", unit: "change", open: HOME, find: flagged(KEYS)},
                {key: "engineAttention", kind: "flag", unit: "change", open: HOME, find: flagged(ENGINE)}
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
        ...inApp([{key: "approvals", kind: "flag", find: approvals}])
    }
}

// what a flag stands for: the line of what Home says there, or that there are several
const first =
    (none, many) =>
    ({value, about: {title}}) =>
        !value ? L(none) : title || L(many)
const FAILED = "No system message of the last ${days} days has failed"
const words = {
    attention: [
        "Needs attention",
        "The System home lists nothing that needs an administrator",
        "1 thing needs an administrator",
        "${count} things need an administrator"
    ],
    keysAttention: [
        "Keys and access",
        first(
            "The System home lists nothing about keys, certificates and access",
            "Several things about keys, certificates and access need an administrator"
        )
    ],
    engineAttention: [
        "The engine",
        first(
            "The System home lists nothing about the machine and its settings",
            "Several things about the machine and its settings need an administrator"
        )
    ],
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
    approvals: [
        "Approvals",
        "No agent waits for an approval",
        "1 request of an agent waits for approval",
        "${count} requests of agents wait for approval"
    ]
}

;({sources, words})
