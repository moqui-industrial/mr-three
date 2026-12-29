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
// the person chose. Where somebody is, is in no answer of this and is written nowhere; that they were in a meeting is kept by its call, as of every call.

// hemp: mr-three:outline/TownWalk
const seen = ec.resource.script("component://mr-three/script/Seen.js"),
    town = ec.resource.script("component://mr-three/script/Town.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js"),
    {mayEnter, mayVisit, isThemselves} = ec.resource.script("component://mr-three/script/Entry.js"),
    {meetingOf, inside} = ec.resource.script("component://mr-three/script/Meetings.js"),
    {asked} = ec.resource.script("component://mr-three/script/Doors.js"),
    {lookOf} = ec.resource.script("component://mr-three/script/Figures.js")
const CHAT = "org.moqui.chat.ChatServices.",
    STREET = "street",
    // before the chat room of a meeting, whose people are in a place of its own (docs/Village.md, Meetings)
    MEETING = /^meet\.([\w.:-]+)$/
/** The ground of a meeting whose room is not there: who is in it is drawn nowhere. */
const NO_ROOM = [8, 8]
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

/** The ground of a place and its zones as the framework has them, or null for one that is not there for the person. A zone with a `sound` is one whose
 *  people can talk to each other, if they turn that on: the streets, and in a room each zone they may enter for itself, so nothing is heard from the front to
 *  the back or through a door. */
function groundOf(name) {
    if (name === STREET) {
        const {min, max} = town.layout().extent,
            bounds = [...min, ...max]
        return {bounds, zones: [{id: STREET, boxes: [bounds], sees: "full", enters: true, sound: STREET}], hasFront: false}
    }
    // only a house of the plan is asked for
    const file = town.told().house(name) && town.room(name),
        found = file && asked("zones", {house: name}).room
    if (!found) return null
    // a bay the person is not told of is one still: who is in it is not behind the glass to them
    const untold = file.json.zones
        .filter(({id, access}) => access === "bay" && !found.zones.some(zone => zone.id === id))
        .map(({id, area}) => ({id, area, sees: "none", enters: false}))
    return {
        bounds: [0, 0, ...found.size],
        zones: [...untold, ...found.zones].map(({id, area: [x, z, wide, deep], sees, enters, seen}) => ({
            ...{id, sees, enters, ...(seen ? {seen} : {}), ...(enters ? {sound: id} : {})},
            boxes: [[x, z, x + wide, z + deep]]
        })),
        hasFront: found.zones.some(({access}) => access === "front")
    }
}

/** The ground of a meeting, all of it one zone, without a sound as it has its call, or null where the person is not in it: the right is that of the chat room's call
 *  (script/Meetings.js), and whoever stands there is in that call, by whose names everybody in it is known. */
function meetingGround(chatRoomId) {
    const meeting = meetingOf({chatRoomId})
    if (!meeting || !inside(chatRoomId).includes(ec.user.userId)) return null
    const [wide, deep] = town.meetingRoom(meeting.row)?.json.size || NO_ROOM,
        bounds = [0, 0, wide, deep]
    return {bounds, zones: [{id: "room", boxes: [bounds], sees: "full", enters: true}], hasFront: false}
}

/** What a person may say there with a word: at a counter also its bell, which those behind the glass hear without learning whose it is, and what the
 *  mods say to each other in this space; none do in a meeting's, for which space is null. */
const saysAt = ({hasFront}, space) => ({
    ...(space ? mods.words(town.WORLD, space, id => town.told().hasMod(id)) : {}),
    ...{wave: {}, nod: {}, shrug: {}, point: {}, follow: {}, unfollow: {}},
    ...(hasFront ? {knock: {seconds: 5}, bell: {crosses: true, seconds: 10}} : {})
})

/** What a visitor may say, each to nobody in particular: three signs, and at a counter its bell. No word of a mod. */
const signsAt = ({hasFront}) => ({
    ...Object.fromEntries(["wave", "nod", "shrug"].map(word => [word, {to: false}])),
    ...(hasFront ? {bell: {crosses: true, seconds: 10, to: false}} : {})
})
/** The answer for a visitor, of what is answered to staff: they hear nobody and are heard by nobody, and are told of nobody who it is by an id. By what name they
 *  are called themselves the framework tells the others, who asks itself whether the account is one from outside. */
const forVisitor = (answer, ground) => ({
    ...answer,
    publicName: seen.publicName(),
    zones: ground.zones.map(({sound, ...zone}) => zone),
    saysOnly: true,
    says: signsAt(ground),
    userIds: false,
    memberIds: false
})

function admit({place, name}) {
    const no = {admitted: false, shown: false}
    const at = String(name || String(place || "").replace(/^three\//, "")),
        [, chatRoomId] = MEETING.exec(at) || []
    // a meeting asks for the right to join it, which nobody from outside has, and all else for the village's grant, or for that of a visitor
    if (!isThemselves()) return no
    const isStaff = !chatRoomId && mayEnter(),
        isVisit = !chatRoomId && !isStaff && mayVisit()
    if (!chatRoomId && !isStaff && !isVisit) return no
    const ground = chatRoomId ? meetingGround(chatRoomId) : groundOf(at)
    if (!ground) return no
    const {shown, figure} = seen.chosen(),
        status = statusOf()
    const answer = {
        admitted: true,
        shown: !!status && seen.isShownIn(shown, at === STREET),
        sees: "shown",
        figure,
        status: status || "available",
        bounds: ground.bounds,
        zones: ground.zones,
        says: isVisit ? {} : saysAt(ground, chatRoomId ? null : at),
        userIds: true,
        // whoever is in a meeting's place is in its call, which has everybody by their user: so a figure is found in it
        memberIds: !!chatRoomId
    }
    return isVisit ? forVisitor(answer, ground) : answer
}

function store({shown, figure, showName}) {
    if (shown != null && !seen.SHOWN.includes(shown)) return void ec.message.addError(ec.l10n.localize("Choose who sees you"))
    // every part of a look there is, or none for by chance
    const look = figure && lookOf(figure)
    if (look && !look.body && Object.keys(figure).length) return void ec.message.addError(ec.l10n.localize("Choose how you look"))
    if (showName != null && !["Y", "N"].includes(showName)) return void ec.message.addError(ec.l10n.localize("Choose whether your name is shown"))
    // of anybody else the framework tells who may be told, by the chat's own rule
    if (showName != null && !mayVisit()) return void ec.message.addError(ec.l10n.localize("Only a visitor chooses whether their name is shown"))
    if (showName === "Y" && !seen.recordedName()) return void ec.message.addError(ec.l10n.localize("No name is recorded for you here"))
    try {
        if (shown != null) ec.user.setPreference("THREE_SHOWN", shown)
    } catch (error) {
        // to be seen nowhere may be asked for them; to be seen, by nobody but themselves (own-preference in MoquiConf.xml)
        return void ec.message.addError(ec.l10n.localize("Only you yourself can choose that others see you"))
    }
    try {
        if (look) ec.user.setPreference("THREE_FIGURE", look.body ? JSON.stringify(look) : "")
    } catch (error) {
        return void ec.message.addError(ec.l10n.localize("Only you yourself can choose how you look"))
    }
    try {
        if (showName != null) ec.user.setPreference("THREE_SHOW_NAME", showName)
    } catch (error) {
        return void ec.message.addError(ec.l10n.localize("Only you yourself can choose that your name is shown"))
    }
    const now = {...seen.chosen(), showsName: !!seen.publicName()}
    // to the person's own pages alone, and kept nowhere
    ec.makeNotificationMessage().topic(TOPIC).userIds([ec.user.userId]).message(now).persistOnSend(false).showAlert(false).send()
    return now
}

/** Whether the chat has the person invisible, for the settings to say what comes of it. */
const isInvisible = () => statusOf() === null

;({admit, store, isInvisible})
