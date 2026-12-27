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
// What is done from the village's text pages (screen/village/Directory.xml, Room.xml): the acts of the town by a button on a page that is loaded again
// after each. The way back is kept in the session until it is taken, and comes from nowhere else: a request says only that it is wanted.

// hemp: mr-three:outline/TownWalk
const UNDO = "villageUndo"
/** As js/acts.mjs has it: for how many seconds an act can be taken back, where that is not until something else changes. */
const GOOD = {"projects.act.discardTimer": 55}
const nowMillis = () => Number(String(ec.user.nowTimestamp)) || Date.now()

/** The last act that can still be taken back, {text, act, house, parameters}, or null. */
function undo() {
    let kept = null
    try {
        kept = JSON.parse(ec.web?.sessionAttributes?.get(UNDO) || "null")
    } catch (error) {
        ec.logger.warn(`The village's last act was not read: ${error.message}`)
    }
    if (!kept || kept.userId !== ec.user.userId) return null
    const seconds = GOOD[kept.act]
    return seconds && nowMillis() - kept.at > seconds * 1000 ? null : kept
}

/** Does one act and tells what came of it; the errors of one that is refused are its own. */
function run({act, house, parameters}) {
    const done = ec.service
            .sync()
            .name("ironstone.three.SpaceServices.do#Act")
            .parameters({act, house, parameters})
            .call(),
        session = ec.web.sessionAttributes
    if (ec.message.hasError() || !done?.done) return
    ec.message.addMessage(done.text, "success")
    if (done.undo)
        session[UNDO] = JSON.stringify({
            text: done.text,
            house,
            act: done.undo.act,
            parameters: Object.fromEntries(Object.entries(done.undo.parameters)),
            at: nowMillis(),
            userId: ec.user.userId
        })
    else session.remove(UNDO)
}

/** Takes the last act back. It is offered once: where it is refused, that says why. */
function takeBack() {
    const kept = undo()
    ec.web.sessionAttributes.remove(UNDO)
    if (kept) run(kept)
    else ec.message.addError(ec.l10n.localize("There is nothing to take back any more"))
}

;({run, undo, takeBack})
