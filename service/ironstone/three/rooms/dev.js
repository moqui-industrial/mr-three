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
// The drawing office, where Dev AIDE is installed: what it reads of the work on this installation, and what that says. How such a file is
// made is in RoomSources.js.

const {probe, L, shared, inApp} = ec.resource.script("component://mr-three/service/ironstone/three/RoomMakers.js")

/** Dev AIDE's own Overview, which asks git about each repository. The changes are those of the installation's own components, its site: without
 *  one there is nothing to publish, and they are not known where the root of one has no state of git's. */
const overview = isAnew =>
    shared(
        "dev.overview",
        60,
        () => {
            const {unpublished, restartNeeded, siteComponents, roots} = probe("org.moqui.devaide.WorkspaceServices.get#Overview"),
                site = Array.from(siteComponents || []),
                counts = Array.from(roots || [])
                    .filter(({components}) => components.split(", ").some(name => site.includes(name)))
                    .map(({siteChanges}) => siteChanges)
            return {
                unpublished,
                restartNeeded: !!restartNeeded,
                hasSite: site.length > 0,
                isKnown: counts.length > 0 && counts.every(count => count != null)
            }
        },
        {isAnew}
    )

function unpublished(asked, isAnew) {
    const {asOf, unpublished: value, hasSite, isKnown} = overview(isAnew)
    if (!hasSite) return {asOf, value: null, note: L("There is no site component yet")}
    return isKnown ? {asOf, value} : null
}

const OPEN = "Open the Overview"
const sources = {
    "dev.room.overview": {
        screen: "dev/OverviewList",
        ...inApp([
            {
                key: "unpublished",
                kind: "stack",
                open: OPEN,
                find: unpublished
            },
            {
                key: "restart",
                kind: "bell",
                open: OPEN,
                find: (asked, isAnew) => ({asOf: overview(isAnew).asOf, value: overview(isAnew).restartNeeded ? 1 : 0})
            }
        ])
    }
}

const words = {
    unpublished: [
        "Changes to publish",
        "Every change of the site is published",
        "1 change of the site is not published",
        "${count} changes of the site are not published"
    ],
    restart: ["Restart##Town", "No change waits for a restart", "A change waits for a restart"]
}

;({sources, words})
