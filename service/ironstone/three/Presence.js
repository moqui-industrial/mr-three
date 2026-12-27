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
// Who is seen in the village, by whom and how (PresenceServices.xml): what the framework's rooms are answered for a person in a place, and what
// the person chose. Where somebody is, is in no answer of this and is written nowhere.

// hemp: mr-three:outline/TownWalk
const seen = ec.resource.script("component://mr-three/script/Seen.js"),
    town = ec.resource.script("component://mr-three/script/Town.js"),
    {mayEnter} = ec.resource.script("component://mr-three/script/Entry.js"),
    {asked} = ec.resource.script("component://mr-three/script/Doors.js")
const CHAT = "org.moqui.chat.ChatServices.",
    STREET = "street"
/** The topic by which the pages of a person are told what they chose. */
const TOPIC = "ThreeSeen"

/** The chat's own word on the person, for their figure: in a call before busy before away. Null while they are invisible, and where it is not
 *  known: then nobody sees them. */
function statusOf() {
    // the chat's services are no part of the village's grant
    const {myStatus} =
        ec.service
            .sync()
            .name(CHAT + "get#UserStatuses")
            .parameter("userIdList", [ec.user.userId])
            .disableAuthz()
            .call() || {}
    if (!myStatus || myStatus.status === "invisible") return null
    return myStatus.inCall ? "call" : myStatus.status === "dnd" ? "busy" : myStatus.presence === "away" ? "away" : "available"
}

/** The ground of a place and its zones as the framework has them, or null for one that is not there for the person. */
function groundOf(name) {
    if (name === STREET) {
        const {min, max} = town.layout().extent,
            bounds = [...min, ...max]
        return {bounds, zones: [{id: STREET, boxes: [bounds], sees: "full", enters: true}], hasFront: false}
    }
    // only a house of the plan is asked for
    const found = town.room(name) && asked("zones", {house: name}).room
    if (!found) return null
    return {
        bounds: [0, 0, ...found.size],
        zones: found.zones.map(({id, area: [x, z, wide, deep], sees, enters}) => ({
            ...{id, sees, enters},
            boxes: [[x, z, x + wide, z + deep]]
        })),
        hasFront: found.zones.some(({access}) => access === "front")
    }
}

/** What a person may say there with a word: at a counter also its bell, which those behind the glass hear without learning whose it is. */
const saysAt = ({hasFront}) => ({
    ...{wave: {}, nod: {}, shrug: {}, point: {}, follow: {}, unfollow: {}},
    ...(hasFront ? {knock: {seconds: 5}, bell: {crosses: true, seconds: 10}} : {})
})

function admit({place, name}) {
    const no = {admitted: false, shown: false},
        {agentAtWork, loginKeyKind} = ec.user
    // an agent, and a key made for one use, walk nowhere, and mayEnter leaves out everyone from outside
    if (agentAtWork || ["token", "scoped"].includes(loginKeyKind) || !mayEnter()) return no
    const at = String(name || String(place || "").replace(/^three\//, "")),
        ground = groundOf(at)
    if (!ground) return no
    const {shown, figure} = seen.chosen(),
        status = statusOf()
    return {
        admitted: true,
        shown: !!status && seen.isShownIn(shown, at === STREET),
        sees: "shown",
        figure,
        status: status || "available",
        bounds: ground.bounds,
        zones: ground.zones,
        says: saysAt(ground),
        userIds: true
    }
}

function store({shown, figure}) {
    if (shown != null && !seen.SHOWN.includes(shown)) return void ec.message.addError(ec.l10n.localize("Choose who sees you"))
    if (shown != null) ec.user.setPreference("THREE_SHOWN", shown)
    if (figure != null) ec.user.setPreference("THREE_FIGURE", JSON.stringify(seen.figureOf(figure)))
    const now = seen.chosen()
    // to the person's own pages alone, and kept nowhere
    ec.makeNotificationMessage().topic(TOPIC).userIds([ec.user.userId]).message(now).persistOnSend(false).showAlert(false).send()
    return now
}

/** Whether the chat has the person invisible, for the settings to say what comes of it. */
const isInvisible = () => statusOf() === null

;({admit, store, isInvisible})
