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
// The repair shed: what its stations read of the maintenance of the person's organizations, all of them as Maintenance's own Home and lists
// do, or of the one asked for; and what each of them says. How such a file is made is in RoomSources.js.

const {call, probe, L, shared, inOrganization, counting, inApp} = ec.resource.script(
    "component://mr-three/service/ironstone/three/RoomMakers.js"
)

/** Who reads the work, of whom Maintenance's Home and its lists of work orders ask one of these, and who all of it. */
const WORK = [["MAINTENANCE_VIEW", "MAINTENANCE_ASSIGNED_VIEW"]],
    ALL = [["MAINTENANCE_VIEW"]]
const SECONDS = 120,
    CONTEXT = "ironstone.maintenance.ContextServices.get#SharedContext"
/** Maintenance's own Home for the organization or for all, asked once for all the stations. */
const homeOf = (asked, isAnew) =>
    shared(
        "maintenance.home",
        SECONDS,
        () => ({counts: {...probe("mantle.work.MaintenanceReportServices.get#MaintenanceHome", asked).counters}}),
        {...asked, isAnew}
    )
// one of its counts, with the filter of the list that has these rows. Of more plans than it reads it knows no number
const counted =
    (name, parameters, cap = "capped") =>
    (asked, isAnew) => {
        const {asOf, counts} = homeOf(asked, isAnew)
        if (counts[name] == null) return null
        if (counts[cap]) return {asOf, value: null, note: L("There are more than Home counts")}
        return {asOf, value: counts[name], parameters}
    }
/** The first of the work the person is on, in the order of its list. */
function myOrders(asked) {
    const parameters = {savedFind: "mine"},
        {workOrderList, workOrderListCount} = probe("ironstone.maintenance.WorkOrderServices.find#WorkOrderRows", {
            ...asked,
            ...parameters,
            pageSize: 5
        })
    return {
        value: workOrderListCount,
        parameters,
        rows: Array.from(workOrderList || [], ({workEffortId, workEffortName}) => ({
            title: workEffortName || workEffortId,
            screen: "Maintenance/WorkOrders/WorkOrderDetail",
            parameters: {workEffortId}
        }))
    }
}
const inMaintenance = readings =>
    inOrganization(readings, {
        context: CONTEXT,
        home: "Maintenance/Home",
        everywhere: () => L(call(CONTEXT).allOrganizations ? "Every organization" : "Your organizations"),
        seconds: SECONDS
    })
// the pages of the outages and of the bookings are over all organizations of the person, whichever is asked for, and their sentences say so
const BOOKINGS = {status: "requested"}

const sources = {
    "maintenance.room.orders": {
        screen: "Maintenance/WorkOrders/Find",
        ...inMaintenance([
            {key: "myOrders", kind: "slips", needs: WORK, find: myOrders},
            {key: "unassigned", kind: "pegs", needs: WORK, find: counted("unassignedCount", {savedFind: "unassigned"})},
            {key: "highPriority", kind: "stack", needs: WORK, find: counted("highPriorityCount", {savedFind: "high"})},
            {key: "overdueOrders", kind: "stack", needs: WORK, find: counted("overdueCount", {savedFind: "overdue"})}
        ])
    },
    "maintenance.room.rounds": {
        screen: "Maintenance/Preventive/DueMaintenance",
        ...inMaintenance([
            {key: "overdueRounds", kind: "flag", needs: ALL, find: counted("overduePmCount", {state: "overdue"}, "pmCapped")},
            {key: "unknownMeters", kind: "stack", needs: ALL, find: counted("unknownMeterCount", {state: "unknown"}, "pmCapped")}
        ])
    },
    "maintenance.room.procedures": {
        screen: "Maintenance/Procedures/Find",
        ...inMaintenance([
            {
                key: "drafts",
                kind: "stack",
                needs: [["WORK_PROCESS_VIEW"]],
                find: counting("mantle.work.ProcessServices.find#WorkProcesses", "procedureListCount", {statusId: "draft"})
            }
        ])
    },
    "maintenance.room.downtime": {
        screen: "Maintenance/Equipment/Downtime",
        ...inApp([
            {
                key: "outOfService",
                kind: "pegs",
                needs: [["MAINTENANCE_VIEW", "MAINTENANCE_ASSIGNED_VIEW", "MAINTENANCE_RESOURCE_VIEW"]],
                find: counting("mantle.work.ResourceBookingServices.find#ResourceUnavailability", "outageListCount", {
                    open: "true"
                })
            }
        ])
    },
    "maintenance.room.requests": {
        screen: "Maintenance/Requests/Find",
        ...inMaintenance([
            {
                key: "requests",
                kind: "tray",
                needs: [["MAINTENANCE_PLAN", "MAINTENANCE_SUPERVISE"]],
                find: counting("ironstone.maintenance.RequestServices.find#RequestRows", "requestListCount", {
                    statusId: "untriaged"
                })
            }
        ])
    },
    "maintenance.room.bookings": {
        screen: "Maintenance/Scheduling/BookingRequests",
        ...inApp([
            {
                key: "bookings",
                kind: "stack",
                needs: [["RESOURCE_BOOKING_APPROVE", "RESOURCE_BOOKING_VIEW_ASSIGNED", "RESOURCE_POLICY_VIEW", "RESOURCE_POLICY_EDIT", "MAINTENANCE_SUPERVISE"]], // prettier-ignore
                find: counting("mantle.work.ResourceBookingServices.find#ResourceBookingRequests", "requestListCount", BOOKINGS)
            }
        ])
    }
}

const words = {
    myOrders: ["Assigned to you", "No open work order is assigned to you", "1 open work order is assigned to you", "${count} open work orders are assigned to you"], // prettier-ignore
    unassigned: ["Unassigned", "You see no open work order that has nobody on it", "1 open work order has nobody on it", "${count} open work orders have nobody on them"], // prettier-ignore
    highPriority: ["High priority", "You see no open work order of high priority", "1 open work order is of high priority", "${count} open work orders are of high priority"], // prettier-ignore
    overdueOrders: [
        "Overdue",
        "You see no open work order that is overdue",
        "1 open work order is overdue",
        "${count} open work orders are overdue"
    ],
    overdueRounds: ["Preventive work overdue", "No preventive plan is overdue", "1 preventive plan is overdue", "${count} preventive plans are overdue"], // prettier-ignore
    unknownMeters: [
        "Due unknown",
        "It is known of every preventive plan when it is due",
        "It is not known of 1 preventive plan when it is due",
        "It is not known of ${count} preventive plans when they are due"
    ],
    drafts: ["Procedures in draft", "You see no procedure in draft", "1 procedure is a draft", "${count} procedures are drafts"],
    outOfService: ["Out of service", "Nothing you look after is out of service in any of your organizations", "1 outage is open across your organizations", "${count} outages are open across your organizations"], // prettier-ignore
    requests: ["Requests", "No maintenance request waits to be looked at", "1 maintenance request waits to be looked at", "${count} maintenance requests wait to be looked at"], // prettier-ignore
    bookings: ["Booking requests", "You see no booking that waits for a decision in any of your organizations", "1 booking waits for a decision across your organizations", "${count} bookings wait for a decision across your organizations"] // prettier-ignore
}

;({sources, words})
