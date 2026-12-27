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
// What the rooms' sources and their words are made of (rooms/<app>.js), so that those of an app say only what they read and how it is
// said: the lists of a facility, those of an organization, and a person's own; what several sources of an app share, asked once for
// all of them; and a text with its numbers as the person's language writes them.

// hemp: mr-three:outline/HouseRoom
const {
    checkedCall: call,
    checkedProbe: probe,
    checkedFind: entity
} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const THREE = "component://mr-three/service/ironstone/three/"
const kept = ec.resource.script(THREE + "Kept.js"),
    {facilityOf, organizationOf} = ec.resource.script(THREE + "DoorSources.js")

const L = text => ec.l10n.localize(text)
/** A text with its places filled, translated as it is written. */
const say = (text, values) => ec.resource.expand(text, "", values)
const number = value => ec.l10n.format(value, "#,##0.##")
/** An amount comes as a decimal, which is no number to JavaScript. */
const numberOf = value => (value == null ? null : value.toNumber ? value.toNumber() : Number(value))

/** What run answers, for all the sources that ask for it by its name in one answer, and kept for its seconds: an app's own Home, which
 *  counts for several stations at once. asked is what it is kept for besides the person: an organization. */
const shared = (name, seconds, run, {organizationPartyId = null, isAnew = false} = {}) =>
    kept.once(`${name} ${organizationPartyId}`, () =>
        kept.keep(
            kept.keyOf(name, {ofOrganization: !!organizationPartyId}, {organizationPartyId}),
            seconds,
            () => ({asOf: kept.now(), ...run()}),
            isAnew
        )
    )

// A source finds only the readings that the user has (`this` is the source with just these): an app refuses the others, and theirs
// would be lost with them.

/** A source of a warehouse: readings, each found by find(facility), {id, name}. */
const inFacility = (readings, seconds = 60) => ({
    ofFacility: true,
    seconds,
    readings,
    find(p) {
        const facility = facilityOf(p)
        if (!facility) return {scope: {}, choose: {note: L("Choose a facility"), screen: "Warehouse/Home"}}
        const scope = {facilityId: facility.id, facilityName: facility.name}
        return {scope, found: Object.fromEntries(this.readings.map(({key, find}) => [key, find(facility)]))}
    }
})
/** The rows of a list of a facility and, where the list can show them alone, those of them that are overdue, with the words of the link to
 *  these. */
const listed =
    (service, field, asked = {}, overdue = null, ofOverdue = "") =>
    ({id: facilityId}) => {
        const parameters = {...asked, facilityId},
            count = more => Number(probe(service, {...parameters, ...more, pageSize: 1})[field]),
            value = count({})
        if (!overdue) return {value, parameters}
        const late = value ? count(overdue) : 0
        return {
            value,
            late,
            parameters,
            rows: late ? [{title: L(ofOverdue), parameters: {...parameters, ...overdue}}] : []
        }
    }

/** A source of one organization's: readings, each found by find(asked, isAnew) with the organization's id in asked, which every link of
 *  them has too. The organization is the one asked for, else that chosen in the app: more.context is the app's service that knows the
 *  person's organizations there, and more.home the page to choose one on. Where the app's own pages read over all of them while none is
 *  named, or the active one alone, more.everywhere says what all are called: then nothing is to be chosen, and no link has an organization. */
const inOrganization = (readings, {context, home, everywhere, ...more}) => ({
    ofOrganization: true,
    seconds: 300,
    readings,
    ...more,
    find(p, organizations) {
        const organization =
            everywhere && !p.organizationPartyId
                ? {name: organizations.activeOrg?.organizationName || everywhere()}
                : organizationOf(p, organizations, context)
        if (!organization) return {scope: {}, choose: {note: L("Choose an organization"), screen: home}}
        const asked = organization.id ? {organizationPartyId: organization.id} : {},
            scope = {...asked, organizationName: organization.name}
        const found = this.readings.map(({key, find}) => {
            const one = find(asked, p.anew === "Y")
            return [key, one && {...one, parameters: {...asked, ...one.parameters}}]
        })
        return {scope, found: Object.fromEntries(found)}
    }
})
/** The rows of a list of the organization, or of the person, by its own find. */
const counting = (service, field, parameters) => asked => ({
    value: probe(service, {...asked, ...parameters, pageSize: 1})[field],
    parameters
})

/** Whose records an app reads while the person has no organization active, asked once for the room. context is the app's service that knows
 *  the person's organizations there. */
const allOf = (context, asked) => () =>
    kept.once(context, () => L(call(context, asked).allOrganizations ? "Every organization" : "Your organizations"))
/** A source of what is the person's own, or the whole installation's: readings, each found by find({}, isAnew, active). more.first is what the
 *  app's root does before any page of it. Where the app reads the active organization alone, and all of the person's while none is active,
 *  more.everywhere says what these are called: the scope then names whose the readings are, and active is that organization's name. */
const inApp = (readings, {first, everywhere, ...more} = {}) => ({
    readings,
    ...more,
    find({anew}, organizations) {
        first?.()
        const active = (everywhere && organizations.activeOrg?.organizationName) || null
        return {
            scope: everywhere ? {organizationName: active || everywhere()} : {},
            found: Object.fromEntries(this.readings.map(({key, find}) => [key, find({}, anew === "Y", active)]))
        }
    }
})

/** The first rows of a list, for the card of its station, and as the last of them how many more there are, which opens the page of the sentence.
 *  of is how many there are, where that is more than the rows. */
const FIRST = 5
function firstOf(rows, {of = rows.length, parameters = {}} = {}) {
    const shown = rows.slice(0, FIRST),
        more = of - shown.length
    return more > 0 ? [...shown, {title: say("and ${count} more", {count: number(more)}), parameters}] : shown
}

/** What a list has that takes no organization: it is of the active one alone, or of all of the person's while none is active. With
 *  `everywhere` in its source and the words of ofActive its sentence says of which. */
const overActive = find => (asked, isAnew, active) => {
    const found = find(asked, isAnew)
    return found && {...found, about: {...found.about, organization: active}}
}
/** The words of such a reading: its label, and the sentences for none, one and many, of one ${organization} and over all of them. */
const ofActive = (label, one, all) => [
    label,
    ({value, about: {organization}}) => say((organization ? one : all)[!value ? 0 : value === 1 ? 1 : 2], {organization, count: number(value)}) // prettier-ignore
]

;({call, probe, entity, kept, L, say, number, numberOf, shared, firstOf, inFacility, listed, inOrganization, counting, allOf, inApp, overActive, ofActive}) // prettier-ignore
