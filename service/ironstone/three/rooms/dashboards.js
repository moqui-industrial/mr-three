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
// The picture gallery: the one thing its stations read, whether an alert rings, and what that says. How such a file is made is in RoomSources.js.

const {probe, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

const sources = {
    "dashboards.room.alerts": {
        screen: "dashboards/Alerts",
        ...inApp([
            {
                key: "firing",
                kind: "bell",
                open: "Open the firing alerts",
                find: () => ({
                    value: probe("org.moqui.report.ReportServices.find#FiringAlerts").alertCount,
                    parameters: {view: "firing"}
                })
            }
        ])
    }
}

const words = {firing: ["Alerts", "No alert you may see is firing", "An alert is firing"]}

;({sources, words})
