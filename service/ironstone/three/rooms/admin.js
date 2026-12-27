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
// The seal house: what its stations read of the running of this installation and of the people let into it, each for who looks after that, and
// what each of them says. How such a file is made is in RoomSources.js.

const {probe, say, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

const OPERATIONS = "org.moqui.admin.OperationServices.",
    /** Who looks after the jobs and the messages. */
    OPERATES = [["ADMIN_OPERATION_VIEW"]]
/** What has failed in the days that a list shows by itself, which the service says. */
const failedIn = (name, field) => () => {
    const parameters = {state: "failed"},
        answer = probe(OPERATIONS + name, {...parameters, pageSize: 1})
    return {value: answer[field], parameters, about: {days: Number(answer.defaultDays)}}
}
/** The imports of those days of which rows are left to correct. While an app that keeps its own does not answer, their number is not known. */
function importsPartial() {
    const parameters = {state: "partial"},
        {transferCount, defaultDays, unansweredTargetList} = probe(
            "org.moqui.admin.DataTransferServices.find#ImportRuns",
            parameters
        )
    return !unansweredTargetList?.length && {value: transferCount, parameters, about: {days: Number(defaultDays)}}
}
/** The checks of readiness that are not ready, those of the server and of each app: the beacon of the ridge says the same. */
const notReady = () => {
    const parameters = {state: "notReady"}
    return {
        value: Array.from(probe("org.moqui.admin.ReadinessServices.get#Readiness", parameters).checks || []).length,
        parameters
    }
}
function invitations() {
    const parameters = {state: "pending"}
    return {
        value: probe("mantle.party.IdentityServices.find#Invitations", {...parameters, pageSize: 1}).invitationListCount,
        parameters
    }
}

const sources = {
    "admin.room.jobs": {
        screen: "Admin/Operations/JobRuns",
        ...inApp([
            {
                key: "jobsFailed",
                kind: "stack",
                needs: OPERATES,
                find: failedIn("find#JobRuns", "runCount")
            }
        ])
    },
    "admin.room.checks": {
        screen: "Admin/Operations/Health",
        ...inApp([{key: "notReady", kind: "flag", needs: [["ADMIN_OVERVIEW_VIEW"]], find: notReady}], {seconds: 600})
    },
    "admin.room.invitations": {
        screen: "Admin/Users/Invitations",
        ...inApp([{key: "invitations", kind: "tray", needs: [["ADMIN_IDENTITY_VIEW"]], find: invitations}])
    },
    "admin.room.imports": {
        screen: "Admin/Data/Imports",
        ...inApp(
            [
                {
                    key: "importsPartial",
                    kind: "stack",
                    needs: [["ADMIN_TRANSFER_VIEW", "ADMIN_TRANSFER_RUN"]],
                    find: importsPartial
                }
            ],
            {seconds: 300}
        )
    },
    "admin.room.messages": {
        screen: "Admin/Integrations/SystemMessages",
        ...inApp([
            {
                key: "messagesFailed",
                kind: "stack",
                needs: OPERATES,
                find: failedIn("find#Messages", "messageCount")
            }
        ])
    }
}

/** What is said of the last days: that none, one or so many failed in them. */
const lately =
    (none, one, many) =>
    ({value, about: {days}}) =>
        say(!value ? none : value === 1 ? one : many, {count: value, days})
const words = {
    jobsFailed: [
        "Failed jobs",
        lately(
            "No run of a job in the last ${days} days has failed",
            "1 run of a job in the last ${days} days has failed",
            "${count} runs of jobs in the last ${days} days have failed"
        )
    ],
    notReady: [
        "Checks not ready",
        "Every readiness check you see is ready",
        "1 readiness check of the server or an app is not ready",
        "${count} readiness checks of the server and the apps are not ready"
    ],
    invitations: ["Invitations", "No invitation you see waits to be accepted", "1 invitation waits to be accepted", "${count} invitations wait to be accepted"], // prettier-ignore
    importsPartial: [
        "Imports",
        lately(
            "No import of the last ${days} days that you see has rows left to correct",
            "1 import of the last ${days} days has rows left to correct",
            "${count} imports of the last ${days} days have rows left to correct"
        )
    ],
    messagesFailed: [
        "Failed messages",
        lately(
            "No system message of the last ${days} days has failed",
            "1 system message of the last ${days} days has failed",
            "${count} system messages of the last ${days} days have failed"
        )
    ]
}

;({sources, words})
