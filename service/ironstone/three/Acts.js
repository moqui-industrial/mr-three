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
// What is done from the village (SpaceServices do#Act): one act of one app, and each app's own part of it (ActServices.xml). An act is
// never the village's own: it runs as the app that declares it, on the screen that has its button, with the service that button calls
// (world-act), and is refused there as it would be on that screen.
const {checkedCall: call, text, reasonCode} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {denied} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const L = message => ec.l10n.localize(message)
const say = (message, values) => ec.resource.expand(message, "", values)

/** The errors a call left are answered as one text a person can read, and as the class it is of; run answers nothing then. */
function refuse(message, errorClass = "refusal") {
    ec.message.clearErrors()
    ec.message.addError(message, errorClass)
    return {}
}
/** What an app refused with: the first of the errors, without what each service on the way put before it. */
const refusedBy = error =>
    String(Array.from(ec.message.errors || [])[0] || error.message)
        .split(/\n|; Error: /)[0]
        .replace(/^(?:Error: )+/, "")
/** The same as its page would say it, without the code of its reason. */
const saidBy = error => refusedBy(error).replace(/^[A-Z][A-Z0-9_]+: /, "")

/** Do one act in a house for the user: what was done in words, how it is taken back where it can be, and the houses that read anew. Who
 *  may look at the app and not change it, or not do this in it, is told so, and answered as the framework answers a refusal of its own
 *  (403). */
function run({act, house: houseId, parameters}) {
    const town = ec.resource.script("component://mr-three/script/Town.js"),
        // at a mod's house whose app is hidden from them it is answered as where there is none
        house = town.layout().houses.find(({id}) => id === houseId && town.told().isThere(id)),
        rules = ec.resource.script("component://mr-three/script/Acts.js"),
        known = rules.find(act, house?.app)
    if (!known) return refuse(L("That cannot be done here"))
    const asked = rules.given(known, parameters)
    if (known.needs?.some(name => !(name in asked))) return refuse(L("Nothing was chosen to do this with"))
    const {forget} = ec.resource.script("component://mr-three/service/ironstone/three/Kept.js")
    // and the day over the town, which has the work of every app
    const forgetAll = () => [house.app, "Commons"].forEach(app => forget(app))
    const said = Array.from(ec.message.messageInfos || [])
    let answer = null
    try {
        answer = call("org.moqui.ui.ShellServices.call#Providers", {
            hook: "world-act",
            sourceId: act,
            mutation: true,
            parameters: asked
        })
    } catch (error) {
        // what was offered may be someone else's by now, and the page asks again at once
        forgetAll()
        // the log has it with the services it came through
        const errorClass = ec.message.errorClass(error)
        if (errorClass === "unauthorized")
            return refuse(say("You may look at ${title} and change nothing there", {title: L(house.title)}), errorClass)
        // the app names the permission that lacks, which tells the person nothing
        if (reasonCode(refusedBy(error)) === "PERMISSION_DENIED")
            return refuse(say("Your access to ${title} does not let you do this", {title: L(house.title)}), "unauthorized")
        return refuse(errorClass === "refusal" ? saidBy(error) : L("That could not be done just now"), errorClass)
    }
    // the app's own page would tell the person this; here the answer does
    ec.message.clearAll()
    for (const {message, typeString} of said) ec.message.addMessage(message, typeString)
    const done = Array.from(answer.results || [])[0]
    // no such app for the user, or not the screen that has the button
    if (!done) return refuse(L("That is not open to you"))
    forgetAll()
    return {done: true, text: done.text, undo: done.undo || null, stale: [house.id]}
}

// ----- the apps' own parts -----

const cases = "ironstone.customerservice.",
    support = "mantle.request.SupportCaseServices."
/** The case as its page has it: for who may see it, and refused as one that is not there for anyone else. */
const caseOf = requestId => call(cases + "CaseServices.get#CaseDetail", {requestId}).detail.theCase
/** Gives the case to someone, or to nobody, by the rules and the service of the page's own form, while it is as it was read. */
function assign({requestId, caseRevision}, assigneePartyId) {
    call(cases + "AccessServices.check#Record", {recordType: "case", recordId: requestId, capability: "caseEdit"})
    try {
        return call(support + "update#Case", {requestId, assigneePartyId, caseRevision}).revision
    } catch (error) {
        if (!/\bSTALE_CASE:/.test(error.message)) throw error
        ec.message.clearErrors()
        denied("CASE_CHANGED", say("Case ${requestId} has changed meanwhile: look at it again", {requestId}))
    }
}
const me = () => ec.user.userAccount?.partyId
function takeCase({requestId}) {
    const found = caseOf(requestId)
    if (found.assigneePartyId)
        denied(
            "CASE_TAKEN",
            found.assigneePartyId === me()
                ? say("Case ${requestId} is yours already", {requestId})
                : say("Someone else has taken case ${requestId}", {requestId})
        )
    const caseRevision = assign(found, me())
    return {
        text: say("Case ${requestId} is yours: ${requestName}", found),
        undo: {act: "customerservice.act.giveBackCase", parameters: {requestId, caseRevision: String(caseRevision)}}
    }
}
/** What takeCase did is taken back by its revision, which nothing has changed since. As on the page of a case, it may be any case of the
 *  person's own, also one that somebody gave them. */
function giveBackCase({requestId, caseRevision}) {
    const found = caseOf(requestId)
    if (found.assigneePartyId !== me() || String(found.caseRevision) !== text(caseRevision))
        denied("CASE_CHANGED", say("Case ${requestId} has changed meanwhile: look at it again", {requestId}))
    assign(found, "")
    return {text: say("Case ${requestId} waits for someone again", {requestId})}
}

const takeOrder = ({workEffortId, expectedRevision}) => ({
    text: call("ironstone.maintenance.WorkOrderServices.take#WorkOrder", {
        workEffortId,
        expectedRevision: expectedRevision || null
    }).message
})

/** Only what the person's own clock offers as they do it, for the employment named or the only one that has a clock. */
function punch({partyRelationshipId, directionEnumId, operationKey}) {
    const clock = "mantle.humanres.AttendanceServices.",
        clocks = Array.from(call(clock + "get#MyClock").employments || []).filter(row => row.clockingEnabled),
        named = partyRelationshipId ? clocks.filter(row => row.partyRelationshipId === partyRelationshipId) : clocks
    if (!["AtdIn", "AtdOut"].includes(directionEnumId)) denied("DIRECTION_REQUIRED", L("Clock in or out"))
    if (!named.length) denied("CLOCKING_OFF", L("You have no clock here"))
    if (named.length > 1)
        denied("EMPLOYMENT_REQUIRED", L("You clock for more than one employer: choose on the page of the clock"))
    const [offered] = named
    // told again of the same punch, the service answers the first
    if (!operationKey && offered.directionEnumId !== directionEnumId)
        denied("CLOCK_CHANGED", say("Your clock says: ${stateText}", {stateText: L(offered.stateText)}))
    const done = call(clock + "record#Punch", {
        partyRelationshipId: offered.partyRelationshipId,
        directionEnumId,
        operationKey: operationKey || null
    })
    return {
        text: say(done.directionEnumId === "AtdIn" ? "Clocked in at ${punchDateText}" : "Clocked out at ${punchDateText}", done)
    }
}

const timers = "mantle.work.TimesheetServices."
function startTimer({workEffortId}) {
    const before = call(timers + "get#Timer").timer
    const {timeEntryId, alreadyRunning, message} = call("ironstone.projects.TimeServices.start#Timer", {
        workEffortId
    })
    // one that was running before has ended with its hours, which nothing takes back
    const undo = before || alreadyRunning ? null : {act: "projects.act.discardTimer", parameters: {timeEntryId}}
    return {text: message, undo}
}
/** The person's own timer: the page stops another's for who may, and this never does. */
function ownTimer(timeEntryId) {
    const running = call(timers + "get#Timer").timer
    if (!running || (timeEntryId && timeEntryId !== running.timeEntryId))
        denied("TIMER_NOT_RUNNING", L("No timer of yours is running"))
    return running
}
const stopTimer = ({timeEntryId}) => ({
    text: call(timers + "stop#Timer", {timeEntryId: ownTimer(timeEntryId).timeEntryId}).message
})
/** The timer as if it had not been started, while stopping it leaves no time. After that it is refused, which rolls back the stop and
 *  the time it recorded: the timer goes on. */
function discardTimer({timeEntryId}) {
    const {discarded, message} = call(timers + "stop#Timer", {timeEntryId: ownTimer(timeEntryId).timeEntryId})
    if (!discarded) denied("TIMER_KEPT", L("Your timer has run for a minute or more: stop it, and its time is recorded"))
    return {text: message}
}

;({run, assign, takeCase, giveBackCase, takeOrder, punch, startTimer, stopTimer, discardTimer})
