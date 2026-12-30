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
// The wheel mill: what its stations read of the making in the plant the person has chosen, or in all of theirs while none is chosen, as
// Manufacturing's own Home reads it; and what each of them says. How such a file is made is in RoomSources.js.

const {call, probe, L, say, shared, listed} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

const ACCESS = "ironstone.manufacturing.AccessServices.",
    APP = {appRoot: "Manufacturing"},
    /** What Manufacturing's Home asks of who is to see its numbers. */
    READS = [["PRODUCTION_VIEW"]],
    SECONDS = 120
/** The plant asked for, where it is one of the person's; the address may name a warehouse, which Manufacturing knows nothing of. */
const asked = id =>
    Array.from(call(ACCESS + "get#Choices", {...APP, choice: "plants", selected: id}).options || []).find(
        ({value}) => value === id
    )
/** The plant the readings are of, {id, name}: that asked for, else the one chosen in the app; without an id all that the person has, and null
 *  for one who has none. */
function plantOf({facilityId}) {
    const {plantCount, plantId, plantName, allPlants} = call(ACCESS + "get#SharedContext", APP),
        found = facilityId && facilityId !== plantId ? asked(facilityId) : null
    if (found) return {id: found.value, name: found.label}
    if (plantId) return {id: plantId, name: plantName}
    return plantCount ? {id: null, name: L(allPlants ? "Every plant" : "Your plants")} : null
}
/** A source of the plant's, each reading found by find(plant, isAnew); every link of them has the plant. */
const inPlant = readings => ({
    ofFacility: true,
    // the app keeps the plant that is chosen in it beside Warehouse's facility
    chosenBy: "ManufacturingPlantActive",
    seconds: SECONDS,
    readings: readings.map(reading => ({needs: READS, ...reading})),
    find(p) {
        const plant = plantOf(p)
        if (!plant) return {scope: {}, choose: {note: L("You have no plant to work in"), screen: "Manufacturing/Home"}}
        const of = plant.id ? {facilityId: plant.id} : {}
        const found = this.readings.map(({key, find}) => {
            const one = find(plant, p.anew === "Y")
            return [key, one && {...one, parameters: {...of, ...one.parameters}}]
        })
        return {scope: {...of, facilityName: plant.name}, found: Object.fromEntries(found)}
    }
})

/** The filters of the page that a figure of Home opens, from its link. */
const filtersOf = url =>
    Object.fromEntries(
        String(url || "")
            .split("?")
            .slice(1)
            .join("?")
            .split("&")
            .filter(Boolean)
            .map(pair => pair.split("=").map(decodeURIComponent))
    )
/** Manufacturing's own Home for the plant, asked once for all the stations: the counts of its lists, and the month's figures from its reports. */
const homeOf = ({id: plantId}, isAnew) =>
    shared(
        `manufacturing.home ${plantId}`,
        SECONDS,
        () => {
            const {summary, kpis} = probe("ironstone.manufacturing.HomeServices.get#Home", {...APP, plantId}),
                figures = Array.from(kpis || [], ({kpiId, value, complete, url}) => [kpiId, {value: value ?? null, complete, parameters: filtersOf(url)}]) // prettier-ignore
            return {summary: {...summary}, figures: Object.fromEntries(figures)}
        },
        {isAnew}
    )
// one of its counts, with the filter of the list that has these rows; one that Home could not count has failed
const counted = (name, parameters) => (plant, isAnew) => {
    const {asOf, summary} = homeOf(plant, isAnew)
    return summary[name] != null && {asOf, value: summary[name], parameters}
}
/** The open work orders that wait for materials. Of many only those due first are looked at, by the list as by Home, which says so
 *  (shortTruncated): then the sentence does too, and that none waits is not known. */
function short(plant, isAnew) {
    const {
        asOf,
        summary: {shortCount: value, shortTruncated, shortCheckedCount}
    } = homeOf(plant, isAnew)
    if (value == null) return null
    const looked = shortTruncated ? shortCheckedCount : null
    if (looked && !value)
        return {asOf, value: null, note: say("None of the ${looked} open work orders due first waits for materials, and the others are not looked at", {looked})} // prettier-ignore
    return {asOf, value, parameters: {short: "Y"}, about: {looked}}
}
/** A share of this month's, with the report on it. One that could be worked out only in part has failed; one there is nothing to work out from
 *  says so with its name. */
const share = (name, none) => (plant, isAnew) => {
    const {asOf, figures} = homeOf(plant, isAnew),
        {value = null, complete, parameters} = figures[name] || {}
    return complete && {asOf, value, of: 1, note: value == null ? L(none) : null, parameters}
}
/** The hours that are booked of those there are, over the days from the first of this month through today, as the page of Planning has them by
 *  work center for the same days. Home counts them up to now, which is another share than that page's. */
function utilization({id: plantId}) {
    const day = date => ec.l10n.format(date, "yyyy-MM-dd"),
        today = day(ec.user.nowTimestamp),
        days = {loadDate_from: today.slice(0, 8) + "01", loadDate_thru: today},
        [fromDate, thruDate] = ec.user.getPeriodRange("loadDate", days),
        asked = {plantFacilityId: plantId, fromDate, thruDate, pageSize: 200},
        centers = Array.from(probe("mantle.work.ProductionPlanningServices.get#WorkCenterLoad", asked).centerList || []),
        sum = field => centers.reduce((all, one) => all + Number(one[field] || 0), 0),
        available = sum("availableHours")
    // one whose hours could not be read leaves the share unknown
    if (centers.some(({periodList}) => !Array.from(periodList || []).length)) return null
    return {
        value: available > 0 ? Math.round((sum("loadHours") / available) * 10000) / 10000 : null,
        of: 1,
        note: available > 0 ? null : L("No available hours"),
        parameters: {...(plantId ? {plantId} : {}), ...days}
    }
}
function completed(plant, isAnew) {
    const {asOf, summary, figures} = homeOf(plant, isAnew)
    return summary.completedCount != null && {asOf, value: summary.completedCount, parameters: figures.completed?.parameters}
}
const inspections = plant =>
    listed("ironstone.manufacturing.QualityServices.get#InspectionList", "inspectionsCount")({id: plant.id})

const sources = {
    "manufacturing.room.orders": {
        screen: "Manufacturing/WorkOrders/Find",
        ...inPlant([
            {key: "inProgress", kind: "stack", find: counted("inProgressCount", {statusId: "WeInProgress"})},
            {key: "lateOrders", kind: "flag", find: counted("lateCount", {late: "Y"})},
            {key: "shortOrders", kind: "pegs", find: short}
        ])
    },
    "manufacturing.room.hours": {
        screen: "Manufacturing/Planning/Capacity",
        ...inPlant([{key: "utilization", kind: "level", unit: "share", open: "Open Capacity", find: utilization}])
    },
    "manufacturing.room.machines": {
        screen: "Manufacturing/Reports/OperationPerformanceReport",
        ...inPlant([
            {
                key: "oee",
                kind: "level",
                unit: "share",
                open: "Open the Performance report",
                find: share("oee", "The overall equipment effectiveness of this month cannot be worked out")
            }
        ])
    },
    "manufacturing.room.losses": {
        screen: "Manufacturing/Reports/LossReport",
        ...inPlant([
            {
                key: "scrapRate",
                kind: "level",
                unit: "share",
                open: "Open the Loss report",
                find: share("scrapRate", "The share lost of what was made this month cannot be worked out")
            }
        ])
    },
    "manufacturing.room.finished": {
        screen: "Manufacturing/Reports/WorkOrderStatusReport",
        ...inPlant([{key: "completed", kind: "stack", find: completed}])
    },
    "manufacturing.room.inspections": {
        screen: "Manufacturing/Quality/Inspections",
        ...inPlant([{key: "inspections", kind: "stack", find: inspections}])
    }
}

const words = {
    inProgress: [
        "In progress",
        "No work order is in progress",
        "1 work order is in progress",
        "${count} work orders are in progress"
    ],
    lateOrders: [
        "Late",
        "No open work order is past its due date",
        "1 open work order is late",
        "${count} open work orders are late"
    ],
    shortOrders: [
        "Short of materials",
        ({value, about: {looked}}) => {
            const values = {count: value, looked}
            if (looked) return say(value === 1 ? "1 of the ${looked} open work orders due first waits for materials" : "${count} of the ${looked} open work orders due first wait for materials", values) // prettier-ignore
            return !value ? L("No work order waits for materials") : value === 1 ? L("1 work order waits for materials") : say("${count} work orders wait for materials", values) // prettier-ignore
        }
    ],
    utilization: [
        "Hours booked",
        "None of this month's hours of the work centers is booked",
        "${amount} of this month's hours of the work centers are booked"
    ],
    oee: [
        "OEE",
        "The overall equipment effectiveness of this month is 0%",
        "The overall equipment effectiveness of this month is ${amount}"
    ],
    scrapRate: ["Scrap", "Nothing made this month was lost", "${amount} of what was made this month was lost"],
    completed: [
        "Finished this month",
        "No work order was completed this month",
        "1 work order was completed this month",
        "${count} work orders were completed this month"
    ],
    inspections: ["Inspections", "No inspection is open", "1 inspection is open", "${count} inspections are open"]
}

// a stop is told of from any page, and lies at the machine it is of
const sections = {manufacturingReportDowntime: "WorkCenters"}

;({sources, words, sections})
