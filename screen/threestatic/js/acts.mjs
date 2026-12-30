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
// What the person does from the village, on whichever of its pages they are (Town.qvue, Map.qvue): one act of an app by a button, what came of
// it in one line, and the way back while there is one. The act is the app's (do#Act), which may refuse it, and then says why in its
// own words. Nothing is done by walking into something. Styles: css/three-map.css.
// hemp: mr-three:outline/TownWalk#eacte
const t = (text, values) => window.moqui.t(text, values)

/** How long a line stays whatever they do, in milliseconds. */
const READ = 4000
/** How many seconds an act can be taken back, where that is less than until something else changes: a timer that ran for a minute has time on
 *  it, which nothing takes back. */
const GOOD = {"projects.act.discardTimer": 55}

export class Acts {
    /** shell: the page's root component. changed() is called as `notice` or `busy` is another; stale(houses) with the houses that are to be
     *  read anew. `notice` is {text, isRefused, undo, again} or null, again() what tries it once more, `heard` the last one that a page has said aloud, and `busy` the key of the act that is under way, or "". */
    constructor({shell, changed = () => {}, stale = () => {}}) {
        Object.assign(this, {shell, changed, stale, notice: null, heard: null, busy: ""})
    }
    /** offer: {act, parameters, title, confirm}, of the house it is done in. Resolves true once it is done. One at a time, and it is under way from
     *  the question on: whoever presses twice is asked once. */
    async run(offer, house) {
        if (this.busy) return false
        const {act, parameters} = offer
        this.busy = keyOf(offer)
        this.changed()
        if (offer.confirm && !(await this.isMeant(offer))) {
            this.busy = ""
            this.changed()
            return false
        }
        let isDone = false
        try {
            const {json} = await window.moqui.request((this.shell.basePath || "/apps") + "/village/act", {
                method: "POST",
                params: {act, house, parameters: JSON.stringify(parameters || {})}
            })
            isDone = true
            this.busy = ""
            this.tell({text: json.text, undo: json.undo ? {...json.undo, house} : null})
            this.stale(json.stale || [house])
        } catch (err) {
            this.busy = ""
            if (err && err.status === 401) window.moqui.handleAjaxError(err)
            this.tell({text: saidBy(err), isRefused: true})
            // what was offered may be done by someone else by now
            this.stale([house])
        }
        return isDone
    }
    /** Whether the person means it, for an act that asks first. */
    isMeant({title, confirm}) {
        return new Promise(done =>
            this.shell.$q
                .dialog({
                    title,
                    message: confirm,
                    ok: {label: title, noCaps: true, unelevated: true},
                    cancel: {label: t("Cancel"), noCaps: true, flat: true}
                })
                .onOk(() => done(true))
                .onCancel(() => done(false))
        )
    }
    undo() {
        const {undo} = this.notice || {}
        return undo ? this.run(undo, undo.house) : Promise.resolve(false)
    }
    tell(notice) {
        clearTimeout(this.timer)
        this.notice = notice
        this.toldAt = Date.now()
        const seconds = notice && notice.undo && GOOD[notice.undo.act]
        if (seconds)
            this.timer = setTimeout(() => {
                // the same words without the way back: nothing to be said again
                const rest = {...notice, undo: null}
                if (this.heard === notice) this.heard = rest
                this.tell(rest)
            }, seconds * 1000)
        this.changed()
    }
    close() {
        this.tell(null)
    }
    /** They turned to something else: what they have read is taken away, but not the way back. */
    leave() {
        const {notice} = this
        if (notice && !notice.undo && Date.now() - this.toldAt > READ) this.close()
    }
    stop() {
        clearTimeout(this.timer)
        this.stopped = true
    }
}

/** What tells one offer from another. */
export const keyOf = ({act, parameters}) => act + JSON.stringify(parameters || {})
/** Why it was refused: the server's own words, or that it did not come through. */
function saidBy(err) {
    const errors = err && err.json && err.json.errors,
        text = Array.isArray(errors) ? errors.join(" ") : errors
    return text || t("That did not come through. Try again.")
}

/** What came of the last act, with Undo while it can be taken back. What was refused is an alert; what was done the page says in the live region it
 *  has, as an element that comes with its words is often not read. */
export const ActNotice = {
    name: "ThreeActNotice",
    // notice: Acts.notice; hasKey, whether the page takes it back by a key too; undo, with the click, and close are sent as they are asked for
    props: {notice: {type: Object, required: true}, hasKey: Boolean},
    emits: ["undo", "close"],
    methods: {t},
    template: `
<div class="m-town-notice" :class="{ 'is-refused': notice.isRefused }" :role="notice.isRefused ? 'alert' : undefined">
    <q-icon :name="notice.isRefused ? 'sym_o_block' : 'sym_o_check_circle'" size="1.3em"></q-icon>
    <span>{{ notice.text }}</span>
    <button v-if="notice.undo" type="button" class="m-town-do" :aria-keyshortcuts="hasKey ? 'Z' : undefined" @click="$emit('undo', $event)">{{ t('Undo') }}</button>
    <button v-if="notice.again" type="button" class="m-town-do" @click="notice.again()">{{ t('Try again') }}</button>
    <q-btn flat round dense size="sm" icon="sym_o_close" :aria-label="t('Close')" @click="$emit('close')"></q-btn>
</div>`
}
