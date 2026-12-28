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
// Who is in a meeting, by the call's own view of it (org.moqui.call get#Call), without a page: one entry a leg and not a person, since each has a camera, a
// microphone, a hand and a seat of its own, what it is called where one person has two, and which figure of the room is whose.
import {nameOf} from "./people.mjs"

/** A leg that brings something to look at, and nobody. */
const SHOWS = ["screen", "browser"]
/** One that is a phone, and one that is a page of a browser: only a page can walk in a room. */
const PHONES = ["sipDevice", "pstn"],
    PAGES = ["web", "guest"]

/**
 * Those who are in the call, {legId, personId, userId, tab, isMe, isOwn, isPage, name, called} each: isMe is this page's own leg and isOwn one of the user's others;
 * isPage says that it is a browser's, and no phone or agent. tab, four digits, tells the legs of one person apart where the call says it. myLegId: this page's leg; me: the user's id.
 */
export function rosterOf(view, {myLegId = null, me = null} = {}, t = text => text) {
    const all = view?.participants || [],
        // a view from before this page joined has not its leg: the user is it meanwhile
        isKnown = all.some(({legs = []}) => (legs || []).some(({callLegId}) => callLegId === myLegId))
    return all
        .filter(({inCall}) => inCall)
        .flatMap(one => {
            const there = (one.legs || []).filter(
                    ({status, type}) => (!status || status === "answered") && !SHOWS.includes(type)
                ),
                // on the way to another device there are two for a moment, and the new one is it, but on the page of the old one
                moved = new Set(there.map(({movedFromLegId}) => movedFromLegId)),
                legs = there.filter(({callLegId}) => callLegId === myLegId || !moved.has(callLegId)),
                isUser = !!one.userId && one.userId === me
            return legs.map(({callLegId, tab = "", type}, at) => {
                const isMe = callLegId === myLegId || (isUser && !isKnown && !at),
                    isOwn = isUser && !isMe,
                    isPhone = legs.length > 1 && PHONES.includes(type),
                    called = one.displayName || t("Someone")
                return {
                    // the name without what tells the tabs apart, for its letters
                    ...{
                        called,
                        legId: callLegId,
                        personId: one.callParticipantId || callLegId,
                        userId: one.userId || null,
                        tab: tab || "",
                        isMe,
                        isOwn,
                        isPage: !type || PAGES.includes(type)
                    },
                    name: isPhone ? t("{name} (phone)", {name: called}) : nameOf({name: called, tab, isOwn}, t)
                }
            })
        })
}
/** How many people that are: whoever has two legs is one. */
export const countOf = roster => new Set(roster.map(({personId, legId}) => personId || legId)).size

/**
 * Which figure is whose, legId → the figure's id: people, each {legId, userId, tab, isMe, isPage}, and figures, each {id, userId, tab}, of the others in the place. By
 * the tab where both have one, and else by the user; a figure is one leg's and a leg has one. A phone has none. own: the id of the person's own, or null.
 */
export function figuresOf(people, figures, own = null) {
    const all = new Map(),
        free = new Map(figures.map(({id, userId, tab}) => [id, {id, userId, tab}]))
    const give = (legId, {id}) => {
        all.set(legId, id)
        free.delete(id)
    }
    for (const {legId, isMe} of people) if (isMe && own) all.set(legId, own)
    const wanting = () => people.filter(({legId, userId, isMe, isPage}) => userId && isPage && !isMe && !all.has(legId)),
        find = (userId, isIt) => [...free.values()].find(one => one.userId === userId && isIt(one))
    for (const {legId, userId, tab} of wanting()) {
        const found = tab && find(userId, one => one.tab === tab)
        if (found) give(legId, found)
    }
    // where both say which tab they are and it is not the same they are two
    for (const {legId, userId, tab} of wanting()) {
        const found = find(userId, one => !tab || !one.tab)
        if (found) give(legId, found)
    }
    return all
}
