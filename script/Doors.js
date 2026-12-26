// Which apps are open to the user, and so which doors of the village are. It is worked out as the App List is, for the screen that
// asks, and never from the village's own grant: open, shuttered (there, but not open to this user), garden (not installed, or
// hidden by the installation; the two are not told apart) or none (a house that stands for no app). Why a door is shut, and who
// could open it, is never said.
// hemp: mr-three:outline/TownDirectory

const named = items => new Map(Array.from(items || []).map(item => [String(item.name), item]))
const titleOf = item => String(ec.resource.expand(item.title, "") || item.name)

const listed = items => named(Array.from(items || []).filter(item => !item.disabled && !item.hasParameters))

/** The apps under the apps root for the calling screen's sri, each a Map by name: `open`, the user's; `shown`, what the installation
 *  shows, whether or not it is open to the user; `mounted`, the hidden ones as well. */
function apps(sri) {
    const open = listed(sri.getMenuItems("/apps"))
    // only names and titles are taken from the lists made with authorization off
    const artifacts = ec.artifactExecution,
        already = artifacts.authzLocked() || artifacts.disableAuthz()
    try {
        return {open, shown: listed(sri.getMenuItems("/apps")), mounted: named(sri.getMenuItems("/apps", true))}
    } finally {
        if (!already) artifacts.enableAuthz()
    }
}

/** The state of a house's door and, unless it is a garden, the title of its app. */
function door(app, {open, shown, mounted}) {
    if (!app) return {door: "none"}
    if (open.has(app)) return {door: "open", appTitle: titleOf(open.get(app))}
    if (mounted.has(app) && !shown.has(app)) return {door: "garden"}
    // in neither: not installed, or shown to some users only
    if (!shown.has(app) && ec.screen.pathTarget("", "apps/" + app) !== "screen") return {door: "garden"}
    // a value that is neither show nor hide hides: a misspelled one tells nobody what is installed
    if (ec.factory.getConfValue("three@locked-doors") !== "show") return {door: "garden"}
    return {door: "shuttered", appTitle: shown.has(app) ? titleOf(shown.get(app)) : app}
}

;({apps, door, titleOf})
