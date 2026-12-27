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
// The pattern store: what its stations read of the catalog of the person's organizations, and what each of them says. How such a file is made
// is in RoomSources.js.

const {probe, shared, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

const SECONDS = 300
/** The products that lack a required field, by the check that the page runs: Products' own Home counts them so. */
const CHECK = {runChecks: "true", checkIds: "requiredFields", severity: "error"}
const summaryOf = isAnew =>
    shared(
        "products.summary",
        SECONDS,
        () => {
            const {incomplete, discontinuingSoon} = probe("ironstone.products.CatalogServices.get#CatalogSummary").summary
            return {incomplete, discontinuingSoon}
        },
        {isAnew}
    )
const counted = (name, parameters) => (asked, isAnew) => {
    const summary = summaryOf(isAnew)
    return summary[name] != null && {asOf: summary.asOf, value: summary[name], parameters}
}

const sources = {
    "products.room.products": {
        screen: "Products/Products/List",
        ...inApp([{key: "endingSoon", kind: "stack", find: counted("discontinuingSoon", {list: "discontinuingSoon"})}], {
            seconds: SECONDS
        })
    },
    "products.room.checks": {
        screen: "Products/CatalogChecks",
        // the page has a row for each field that is missing, and says how many products these are
        ...inApp([{key: "incomplete", kind: "stack", open: "Open the catalog checks", find: counted("incomplete", CHECK)}], {
            seconds: SECONDS
        })
    }
}

const words = {
    incomplete: [
        "Incomplete products",
        "Every product has its required fields",
        "1 product lacks a required field",
        "${count} products lack a required field"
    ],
    endingSoon: [
        "Ending soon",
        "No product leaves sale in the next 30 days",
        "1 product leaves sale in the next 30 days",
        "${count} products leave sale in the next 30 days"
    ]
}

;({sources, words})
