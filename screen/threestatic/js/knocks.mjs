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
// A knock at a meeting door, on the page that is in that meeting, and the answer on the page of who knocked (service/ironstone/three/MeetingKnocks.js).
// To answer is all that is done by it: whoever is to come in is added to the chat room, in Chat and by who may add members there, whose page is one of
// the answers' next step. three-view.js brings this with the first knock.
// hemp: mr-three:outline/MeetingRooms#eknoc

const t = (text, values) => window.moqui.t(text, values)
/** What is answered, by its word (WORDS of MeetingKnocks.js). */
const WORDS = () => ({moment: t("One moment"), soon: t("I will add you to the chat room"), busy: t("We are busy just now")})
/** Milliseconds a knock waits on the page. */
const WAITS = 60000

/** message: {kind: "knock", chatRoomId, knockId, name} or {kind: "answer", name, answer}. */
export function heard(message) {
    const notify = window.moqui.webrootVue?.$q?.notify
    if (!notify || !message) return null
    if (message.kind === "answer") {
        const {name, answer} = message
        return WORDS()[answer] ? notify({message: t("{name} answers: {words}", {name, words: WORDS()[answer]}), icon: "sym_o_door_open", timeout: 12000}) : null // prettier-ignore
    }
    const {chatRoomId, knockId, name} = message,
        {state} = window.moqui.call || {}
    // one of the person's pages answers: the one that is in the meeting
    if (message.kind !== "knock" || state?.calls[state.current]?.chatRoomId !== chatRoomId) return null
    const answer = async word => {
        try {
            const {json} = await window.moqui.request("/apps/venue/answerKnock", {
                method: "POST",
                params: {chatRoomId, knockId, answer: word}
            })
            if (json?.errors) throw Object.assign(new Error("refused"), {json})
            // the members of the chat room are Chat's
            if (word === "soon" && json?.chatUrl)
                notify({message: t("{name} comes in once they are a member of the chat room.", {name}), timeout: 20000, actions: [{label: t("Open the chat room"), noCaps: true, color: "white", handler: () => window.moqui.webrootVue.setUrl(json.chatUrl)}]}) // prettier-ignore
        } catch (err) {
            window.moqui.notifyMessages?.(
                [],
                [].concat(err?.json?.errors || t("That did not come through. Try again.")).join(" ")
            )
        }
    }
    return notify({
        message: t("{name} knocks at the meeting's door", {name}),
        ...{icon: "sym_o_door_front", timeout: WAITS, multiLine: true},
        actions: Object.entries(WORDS()).map(([word, label]) => ({
            label,
            noCaps: true,
            color: "white",
            handler: () => answer(word)
        }))
    })
}
