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
// What lies over the town of the person's own work: whose work they see, the first of what is due, and the records in their satchel
// (get#HudState), with the parts of the page that show them. The waypoint is the way to one of the lines that is tracked, or to the
// stop of a guided walk (way.mjs). Styles: css/three-hud.css.
// hemp: mr-three:outline/TownWalk#etrak
import {ASKED, Reader, pauseOf} from "./reader.mjs"

const t = (text, values) => window.moqui.t(text, values)
export const PINS = 5

/** Asked for by the town while it is seen, and at once as one of the shell's own counts of the day changes; the last answer stays in the page. */
export class HudData extends Reader {
    /** changed() is called with each answer. `hud` is get#HudState's, or null. */
    constructor({shell, base = (shell.linkBasePath || "/qapps") + "/village/Town", changed = () => {}}) {
        super(shell)
        const kept = window.moqui.threeHud
        Object.assign(this, {base, changed, hud: kept && kept.user === this.user ? kept.hud : null})
        this.isThere = false
    }
    ask() {
        const {today, overdue} = this.shell.shellCounts || {},
            params = {counts: [today, overdue].map(count => Number(count) || 0).join("."), ...(this.anew ? {anew: "Y"} : {})}
        this.anew = false
        return window.moqui.request(this.base + "/hud", {params})
    }
    /** Asks for it now, and from then on when it is due. anew: they come from a page, where they may have done what was due. */
    load(anew = false) {
        Object.assign(this, {isThere: true, asleep: false})
        this.anew = this.anew || anew
        if (this.due !== ASKED) this.due = 0
        return this.goOn()
    }
    take(json) {
        this.show(json && json.scope ? json : null)
    }
    show(hud) {
        window.moqui.threeHud = hud && {user: this.user, hud}
        this.hud = hud
        this.changed()
    }
    missed(err) {
        console.info("What is due was not read", err && err.status)
        // the village is not theirs any more, which the town itself says
        const isRefused = !!err && err.status === 403
        this.stale = !isRefused
        if (isRefused) this.show(null)
        else this.changed()
    }
    get every() {
        return pauseOf(this.hud && this.hud.refreshSeconds)
    }
    get satchel() {
        return this.hud && this.hud.satchel
    }
    isPinned(record) {
        return !!record && (this.satchel || []).some(({entity, id}) => entity === record.entity && id === record.id)
    }
    /** Puts a record into the satchel, or takes it out where it is in it. Resolves to what is to be said: that, or why not. */
    async pin(record) {
        const isPinned = !this.isPinned(record),
            {entity, id} = record
        try {
            // a page is asked for under the shell's address, and what is sent goes to the apps' own
            const {json} = await window.moqui.request((this.shell.basePath || "/apps") + "/village/Town/pin", {
                method: "POST",
                params: {entity, id, isPinned: isPinned ? "Y" : "N"}
            })
            if (this.hud) this.show({...this.hud, satchel: json.satchel || []})
            // an answer that is still on its way may have been made before this
            if (this.due === ASKED) {
                this.turn++
                this.hurry()
            }
            return {text: isPinned ? t("It is in your satchel") : t("It is out of your satchel")}
        } catch (err) {
            const errors = err && err.json && err.json.errors
            return {text: [].concat(errors || t("That did not come through. Try again.")).join(" "), isRefused: true}
        }
    }
}

/** "Tasks: 2 overdue, 3 due today" and "Others: 4", the events and what waits in the apps: together all that the day has, of which the first are
 *  the lines below. */
export function dayWords({overdue, today, others}) {
    const said = count => window.moqui.l10n.format(count, "#,##0"),
        tasks = [
            overdue ? t("{count} overdue", {count: said(overdue)}) : "",
            today ? t("{count} due today", {count: said(today)}) : ""
        ].filter(Boolean)
    return [
        tasks.length ? t("Tasks: {counts}", {counts: tasks.join(t(", ##Town"))}) : "",
        others ? t("Others: {count}", {count: said(others)}) : ""
    ].filter(Boolean)
}

/** The column at the left of the town: scope, work, way and satchel. On a phone it is one line, and a drawer with all of it. */
export const TownSide = {
    name: "ThreeTownSide",
    // hud: get#HudState's answer; day: {overdue, today}; way: what way.mjs says of where they are led, or null; tracked: the key of the line that is tracked;
    // hrefOf(path, parameters) makes an address
    props: {
        hud: {type: Object, default: null},
        day: {type: Object, default: () => ({})},
        // the last time it was asked for it could not be read
        isStale: Boolean,
        way: {type: Object, default: null},
        tracked: {type: String, default: ""},
        hrefOf: {type: Function, required: true},
        // one line, and the rest in a drawer: on a phone, and in a room, whose walls the column would hide
        isBrief: Boolean,
        // mods have something in one of its two places (mod-hud.mjs)
        hasMore: Boolean
    },
    // go: the click, the address, the line of the day it is of and the scope that is chosen there, for the page to follow; track, a line or null; more: the whole list; unpin, a record; open: whether
    // the drawer is; again: it is to be asked for once more
    emits: ["go", "track", "more", "unpin", "open", "again"],
    data: () => ({isOpen: false}),
    computed: {
        lines() {
            return (this.hud && this.hud.tracker && this.hud.tracker.lines) || []
        },
        words() {
            return dayWords(this.day).join(" \u00b7 ")
        },
        scopes() {
            const {organization, facility} = (this.hud && this.hud.scope) || {}
            return [
                organization && {
                    ...organization,
                    id: "organization",
                    icon: "sym_o_flag",
                    label: t("Organization: {name}", {name: organization.text})
                },
                facility && {
                    ...facility,
                    id: "facility",
                    icon: "sym_o_warehouse",
                    label: t("Facility: {name}", {name: facility.text})
                }
            ]
                .filter(Boolean)
                .map(one => ({...one, choose: one.path ? (one.isChosen ? t("Choose another") : t("Choose one")) : ""}))
        },
        pins() {
            return (this.hud && this.hud.satchel) || []
        },
        /** What the one line of a phone says: where they are led, else the first of what is due, else that nothing is. */
        first() {
            const {hud, way, lines} = this,
                {overdue = 0, today = 0, others = 0} = this.day,
                all = overdue + today + others
            if (way) return {icon: "sym_o_near_me", text: way.title, note: way.words.split(t(", ##Town"))[0]}
            const [one] = lines
            return one
                ? {
                      icon: one.icon,
                      text: one.title,
                      note: all > 1 ? t("1 of {count}", {count: all}) : "",
                      line: one,
                      late: one.late
                  }
                : hud && hud.tracker && hud.tracker.isFailed
                  ? {icon: "sym_o_error", text: t("What is due could not be read.")}
                  : hud && hud.tracker
                    ? {icon: "sym_o_task_alt", text: this.words || t("Nothing is due today")}
                    : this.isUnread
                      ? {icon: "sym_o_error", text: t("What is due could not be read.")}
                      : {icon: "sym_o_backpack", text: t("Your work and your satchel")}
        },
        /** Nothing of it could be read, so there is no more to say than that. */
        isUnread() {
            return this.isStale && !this.hud
        },
        /** What is said over it where the last answer did not come: that, or how old it is. */
        unread() {
            const {isStale, hud} = this,
                {asOf} = (hud && hud.tracker) || {}
            if (!isStale) return ""
            return asOf
                ? t("What is due is as of {time}.", {
                      time: window.moqui.l10n.formatZoned(asOf, {hour: "numeric", minute: "2-digit"})
                  })
                : t("What is due could not be read.")
        },
        /** Whether there is anything to show: an empty column is a line across the town. */
        hasParts() {
            const {unread, scopes, way, hasWork, hasMore, pins, hud} = this
            return !!(
                unread ||
                scopes.length ||
                way ||
                hasWork ||
                hasMore ||
                pins.length ||
                (hud && (hud.isSatchelUnread || (this.isBrief && hud.satchel)))
            )
        },
        hasWork() {
            return !!(this.hud && this.hud.tracker)
        }
    },
    watch: {
        isOpen(open) {
            this.$emit("open", open)
        },
        isBrief() {
            this.isOpen = false
        }
    },
    methods: {
        t,
        address({path, parameters}) {
            return path ? this.hrefOf(path, parameters) : undefined
        },
        go(event, one, line = null, scope = "") {
            this.isOpen = false
            this.$emit("go", event, this.address(one), line, scope)
        },
        close() {
            this.isOpen = false
        },
        /** The line that was pressed is below then, so who pressed it goes on at the button that closes. */
        openAll() {
            this.isOpen = true
            this.$nextTick(() => this.$refs.toggle && this.$refs.toggle.focus({preventScroll: true}))
        }
    },
    template: `
<div class="m-three-side" :class="{ 'is-brief': isBrief, 'is-drawer': isBrief && isOpen }" data-three-cover>
    <div v-if="isBrief" class="m-three-brief" data-three-controls>
        <span v-if="isOpen" class="m-three-first"><span>{{ t('Your work and your satchel') }}</span></span>
        <component v-else :is="!way && first.line && first.line.path ? 'a' : 'button'" :type="way || !first.line || !first.line.path ? 'button' : undefined" class="m-three-first" :href="!way && first.line ? address(first.line) : undefined"
                @click="!way && first.line && first.line.path ? go($event, first.line, first.line) : openAll()">
            <q-icon :name="first.icon" size="1.25rem"></q-icon><span>{{ first.text }}</span><small v-if="first.note" :class="{ 'is-late': first.late }">{{ first.note }}</small></component>
        <button ref="toggle" type="button" class="m-three-open-side" :aria-expanded="isOpen ? 'true' : 'false'" aria-controls="TownSide" :aria-label="t('Your work and your satchel')" @click="isOpen = !isOpen">
            <q-icon :name="isOpen ? 'sym_o_close' : 'sym_o_backpack'" size="1.4rem"></q-icon><span v-if="pins.length && !isOpen" class="m-three-few" aria-hidden="true">{{ pins.length }}</span></button>
    </div>
    <div v-if="(!isBrief || isOpen) && hasParts" id="TownSide" class="m-three-parts" data-three-controls>
        <p v-if="unread" class="m-three-unread"><q-icon name="sym_o_schedule" size="1.1rem"></q-icon><span>{{ unread }}</span><button type="button" class="m-three-all" @click="$emit('again')">{{ t('Try again') }}</button></p>
        <!-- hemp: mr-three:outline/TownWalk#escop -->
        <ul v-if="scopes.length" class="m-three-scopes" :aria-label="t('Where you work')"><li v-for="one in scopes" :key="one.icon">
            <component :is="one.path ? 'a' : 'span'" :data-scope="one.id" :href="address(one)" :aria-label="[one.label, one.choose].filter(Boolean).join(t('. ##Town'))" :title="one.choose || undefined" @click="one.path && go($event, one, null, one.id)">
                <q-icon :name="one.icon" size="1.1rem"></q-icon><span>{{ one.text }}</span><q-icon v-if="one.path" class="m-three-go" name="sym_o_unfold_more" size="1.1rem"></q-icon></component></li></ul>
        <!-- hemp: mr-three:outline/TownWalk#ewayp -->
        <div v-if="way" class="m-three-way" role="group" :aria-label="t('Your way')">
            <q-icon :name="way.isHere ? 'sym_o_location_on' : 'sym_o_navigation'" size="1.4rem" :style="way.isHere ? null : { transform: 'rotate(' + way.turn + 'rad)' }"></q-icon>
            <p><b>{{ way.title }}</b><small>{{ [way.place, way.words].filter(Boolean).join(' · ') }}</small></p>
            <button v-if="!way.isHere" type="button" class="m-three-open" @click="$emit('go', null, '', null)">{{ t('Go there') }}</button>
            <q-btn flat round dense size="sm" icon="sym_o_close" :aria-label="t('Stop leading me there')" @click="$emit('track', null)"></q-btn>
        </div>
        <!-- hemp: mr-three:outline/TownWalk#emods -->
        <slot name="tracker"></slot>
        <section v-if="hasWork" class="m-three-work" aria-labelledby="TownWork">
            <header><h2 id="TownWork">{{ t('Your day') }}</h2><p v-if="words" :class="{ 'is-late': day.overdue }">{{ words }}</p>
                <button type="button" class="m-three-all" @click="close(); $emit('more', $event)">{{ t('More') }}</button></header>
            <ul v-if="lines.length"><li v-for="line in lines" :key="line.key" :class="{ 'is-tracked': line.key === tracked }">
                <component :is="line.path ? 'a' : 'span'" class="m-three-item" :href="address(line)" @click="line.path && go($event, line, line)">
                    <q-icon :name="line.icon" size="1.2rem"></q-icon><span>{{ line.title }}<small v-if="line.note" :class="{ 'is-late': line.late }">{{ line.note }}</small></span></component>
                <button v-if="line.house" type="button" class="m-three-lead" :aria-pressed="line.key === tracked ? 'true' : 'false'" :aria-label="t('Show the way: {title}', { title: line.title })" :title="t('Show the way')" @click="$emit('track', line.key === tracked ? null : line)"><q-icon name="sym_o_near_me" size="1.15rem"></q-icon></button>
            </li></ul>
            <p v-else class="m-three-soft">{{ hud.tracker.isFailed ? t('What is due could not be read.') : t('Nothing is due today') }}</p>
        </section>
        <!-- what mods have there (mod-hud.mjs) -->
        <slot name="satchel"></slot>
        <!-- hemp: mr-three:outline/TownWalk#esatc -->
        <section v-if="hud && (hud.isSatchelUnread || pins.length || (isBrief && hud.satchel))" class="m-three-satchel" aria-labelledby="TownSatchel">
            <header><h2 id="TownSatchel">{{ t('Satchel') }}</h2></header>
            <ol v-if="pins.length"><li v-for="(pin, at) in pins" :key="pin.entity + pin.id">
                <a class="m-three-item" :href="address(pin)" :aria-keyshortcuts="String(at + 1)" @click="go($event, pin)">
                    <span class="m-kbd" aria-hidden="true">{{ at + 1 }}</span><span>{{ pin.title }}<small v-if="pin.kind">{{ pin.kind }}</small></span></a>
                <button type="button" class="m-three-lead" :aria-label="t('Take out: {title}', { title: pin.title })" :title="t('Take out of the satchel')" @click="$emit('unpin', pin)"><q-icon name="sym_o_close" size="1.1rem"></q-icon></button>
            </li></ol>
            <p v-else-if="hud.isSatchelUnread" class="m-three-soft">{{ t('What is in it could not be read.') }}</p>
            <p v-else class="m-three-soft">{{ t('It is empty. Put a record in from its page over the town, or from a slip of the job board.') }}</p>
        </section>
    </div>
</div>`
}
