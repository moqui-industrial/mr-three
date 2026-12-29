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
// What can be done from the village: each act's app, what its button says and what it takes. What it does is its app's (world-act:
// service/ironstone/three/ActServices.xml), and who may do it the app says as it is done.
const {WORLD} = ec.resource.script("component://mr-three/script/Town.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js")
const L = text => ec.l10n.localize(text)

/** By name, `app.act.what`: `app`, whose house it is done in; `title`, what its button says, none for one that only takes another
 *  back; `takes`, the names of its parameters, of which nothing else reaches the app; and `needs`, those without which it is refused. */
const acts = {
    "customerservice.act.takeCase": {
        app: "CustomerService",
        title: () => L("Take this case"),
        takes: ["requestId"],
        needs: ["requestId"]
    },
    "customerservice.act.giveBackCase": {
        app: "CustomerService",
        takes: ["requestId", "caseRevision"],
        needs: ["requestId", "caseRevision"]
    },
    "maintenance.act.takeOrder": {
        app: "Maintenance",
        title: () => L("Take this work order"),
        takes: ["workEffortId", "expectedRevision"],
        needs: ["workEffortId"]
    },
    "people.act.punch": {
        app: "People",
        title: ({directionEnumId} = {}) => (directionEnumId === "AtdOut" ? L("Clock out") : L("Clock in")),
        takes: ["directionEnumId", "partyRelationshipId", "operationKey"]
    },
    "projects.act.startTimer": {
        app: "Projects",
        title: () => L("Start the timer"),
        takes: ["workEffortId"],
        needs: ["workEffortId"]
    },
    "projects.act.stopTimer": {app: "Projects", title: () => L("Stop the timer"), takes: ["timeEntryId"]},
    "projects.act.discardTimer": {app: "Projects", takes: ["timeEntryId"], needs: ["timeEntryId"]}
}

/** The act of that name, of the village or of a mod that is on, or null. */
function known(name) {
    const all = {...mods.acts(WORLD), ...acts}
    return Object.hasOwn(all, name) ? all[name] : null
}
/** The same where it is of the app of the house, else null. */
function find(name, app) {
    const act = app ? known(name) : null
    return act?.app === app ? act : null
}

/** What a page sent as JSON, since a form has text alone; what cannot be read is nothing. */
function read(text) {
    try {
        return JSON.parse(text)
    } catch (error) {
        ec.logger.warn(`The parameters of an act were not read: ${error.message}`)
        return null
    }
}
/** The parameters of an act as text, those it takes and no other. They are a map, or one as JSON. */
function given({takes}, parameters) {
    const asked = typeof parameters === "string" ? read(parameters) : parameters
    return Object.fromEntries(
        takes
            .filter(name => ["string", "number"].includes(typeof asked?.[name]) && String(asked[name]) !== "")
            .map(name => [name, String(asked[name])])
    )
}

;({acts, known, find, given})
