/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */
// Talking to who is near: how loud somebody is by how far away they stand, whose voice is heard at all as far as this page knows, and what is said
// of it (voices.mjs, talk-page.mjs). No page and no engine here. Who hears whom is the server's (docs/tools/Comms.md of mr-moqui, Rooms): a volume
// is no privacy, and the words say so.

/** So near somebody is as loud as they are, and so far away they are not to be heard, in metres. */
export const NEAR = 3,
    FAR = 15

/** 1 for somebody near, 0 for somebody far or whose place is not known, and between them less the farther they are. */
export function volumeAt(metres) {
    if (!(metres < FAR)) return 0
    return metres <= NEAR ? 1 : ((FAR - metres) / (FAR - NEAR)) ** 2
}

/** The volume of each who has the microphone on, by their id: {people: those of the place (pure/people.mjs), at: [x, z] of the person, placeOf(id): {x, z}
 *  of another, zoneOf([x, z]): the id of the zone by the layout}. Whoever stands in another zone is silent, and so are the person's own other tabs. */
export function volumesOf(people, {at, placeOf, zoneOf}) {
    const zone = zoneOf(at),
        out = {}
    for (const {id, speaks, isOwn} of people) {
        if (!speaks || isOwn) continue
        const place = placeOf(id),
            isHere = !!place && !!zone && zoneOf([place.x, place.z]) === zone
        out[id] = isHere ? volumeAt(Math.hypot(place.x - at[0], place.z - at[1])) : 0
    }
    return out
}

/** What is beside the name of who listens and of who has the microphone on, told by its shape and in words. */
const SIGNS = {
    hears: {what: "hears", icon: "sym_o_hearing", text: "listens"},
    speaks: {what: "speaks", icon: "sym_o_mic", text: "microphone on"}
}
export const signsOf = person => ["hears", "speaks"].filter(what => person && person[what]).map(what => SIGNS[what])

/** "Others here: 3 listen, 1 has the microphone on", from the cards the page has. The person's own other tabs are no others. */
export function countText(people, t) {
    const [hears, speaks] = ["hears", "speaks"].map(what => people.filter(one => one[what] && !one.isOwn).length),
        listen = !hears ? t("nobody listens") : hears === 1 ? t("1 listens") : t("{count} listen", {count: hears}),
        speak = !speaks ? t("nobody has the microphone on") : speaks === 1 ? t("1 has the microphone on") : t("{count} have the microphone on", {count: speaks}) // prettier-ignore
    return t("Others here: {listen}, {speak}", {listen, speak})
}

// ---- where one is, {house, zone}: the titles of the house and of the part of it, if it has more than one; without a house the streets ----

export const whereText = ({house, zone}, t) =>
    !house ? t("In the streets") : zone ? t("In the {zone} of the {house}", {zone, house}) : t("In the {house}", {house})
/** The line that stays while the microphone is on, and while it is to go on again by itself. */
export const openText = ({house, zone}, t) =>
    !house
        ? t("Your microphone is on. Anybody in the streets can hear you.")
        : zone
          ? t("Your microphone is on. Anybody in the {zone} of the {house} can hear you.", {zone, house})
          : t("Your microphone is on. Anybody in the {house} can hear you.", {house})
export const returnText = t =>
    t("The connection was lost. Your microphone goes on again by itself if it is back within ten seconds.")

// ---- why it is silent, by the codes of moqui.voice (docs/ui/Qvt-Client.md of mr-moqui, Talking in a place) ----

const WAITS = {
    notShown: "Who is not seen here hears nobody and is not heard. Choose under People who sees you.",
    noSound: "There is no sound where you are now.",
    crossing: "You have only just come here. In a moment you hear who is near.",
    call: "A call comes first. You hear who is near again when it is over.",
    rest: "Nothing is heard while you look in at a meeting.",
    later: "There is no sound here just now. It is tried again."
}
/** Why nobody is heard though the person listens, or "" while somebody can be. nobody: why the page has none of the others, where that is so (whyNobody
 *  of seen.mjs). */
export function waitText({state, why, isSilent}, t, nobody = null) {
    if (state === "on") return isSilent ? t("Your browser plays nothing yet. Press anywhere on the page.") : ""
    if (state === "joining") return t("Connecting…")
    if (nobody && (why === "notShown" || why === "noSound")) {
        if (nobody.isComing) return t(WAITS.crossing)
        return nobody.isUnseen ? nobody.text + " " + t("Who is not seen here hears nobody and is not heard.") : nobody.text
    }
    return t(WAITS[why] || WAITS.later)
}

const OFF = {
    door: "Your microphone went off as you came to another place.",
    elsewhere: "Your microphone went off here, as you turned it on in another tab.",
    lost: "The connection was lost, and your microphone went off with it.",
    call: "Your microphone went off for a call.",
    rest: "Your microphone went off as you looked in at a meeting.",
    hidden: "Your microphone went off as this page was hidden.",
    device: "Your microphone went off, as it or what you listen with was unplugged or changed.",
    app: "Your microphone went off as you opened a page.",
    notShown: "Your microphone went off, as nobody sees you here.",
    noSound: "Your microphone went off, as there is no sound where you are now.",
    later: "Your microphone went off, as there is no sound here just now.",
    unknown: "Your microphone went off."
}
/** Why the microphone that was on is off, or "" where it is off because they want it so. */
export const offText = (why, t) => (why ? t(OFF[why] || OFF.unknown) : "")

const STAYED = {
    call: "A call comes first, so your microphone stayed off.",
    rest: "Your microphone stays off while you look in at a meeting.",
    hidden: "This page was hidden, so your microphone stayed off.",
    refused: "Your browser does not let this page use the microphone. You can allow it in the browser's settings for this page.",
    noDevice: "The microphone was not found. Which one is used is chosen in the settings of calls.",
    moved: "You were in another place before the microphone was on, so it stayed off.",
    notShown: "Who is not seen here is not heard, so your microphone stayed off.",
    noSound: "There is no sound where you are now, so your microphone stayed off.",
    later: "There is no sound here just now, so your microphone stayed off."
}
/** Why the microphone did not go on though the person pressed for it. isChoice: they have chosen themselves not to be seen there. */
export const stayedText = (why, t, isChoice = false) =>
    t(STAYED[why] || STAYED.later) + (why === "notShown" && isChoice ? " " + t("Choose under People who sees you.") : "")
