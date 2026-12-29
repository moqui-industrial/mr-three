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
// What stands in the street, in words (get#StreetState): the lists that the map shows beside itself, and the card of each thing in the town.
// The sentences are the server's, as each app says its own; here is only which of them belong together. No page here: this runs in Node too.
// hemp: mr-three:outline/TownStreet
import {asWritten} from "./places.mjs"

const line = ({text, label, note, path, parameters, asOf, state}, more = {}) => ({
    text: text || label,
    note: note || "",
    path: path || "",
    parameters: parameters || {},
    asOf: asOf || "",
    isFailed: state === "failed",
    ...more
})
/** A list of the job board, as "Unassigned cases: 3". `format` writes a number. */
const listLine = (list, t, format) =>
    line(list, {
        text:
            list.state === "failed"
                ? t("{list}: Reading unavailable", {list: list.title})
                : `${list.title}: ${format(list.count)}`
    })
const slipLine = ({title, note, late, path, parameters, act, record}, t) =>
    line(
        {text: title, note: [note, late && t("late##Town")].filter(Boolean).join(" · "), path, parameters},
        {act: act ? {title: t("Take it##Town"), ...act} : null, record: record || null}
    )
/** The house whose act a line has: that of the app its page is of. */
export const houseOf = ({path}, houses) => (houses.find(({app}) => app === path.split("/")[0]) || {}).id
const signLine = sign =>
    line(sign, {text: sign.figure == null ? sign.title : `${sign.title}: ${sign.figure}`, note: sign.source, isTimed: true})

/**
 * All of it as lists, [{id, title, lines: [{text, note, path, parameters, asOf, isTimed, isFailed}], more}]; one with nothing to say is not
 * there. `paths` are the town's, for the name of the path that a handcart is of. t translates and format writes a number.
 */
export function sectionsOf(street, paths = [], t = asWritten, format = String) {
    if (!street) return []
    const {handoffs = [], jobs, day = {}, terrace = {}, signs = []} = street,
        titleOf = id => paths.find(path => path.id === id)?.title || ""
    return [
        {
            id: "carts",
            title: t("Handcarts"),
            lines: handoffs.map(one => line(one, {note: [titleOf(one.way), one.note].filter(Boolean).join(" · ")}))
        },
        {
            id: "jobs",
            title: t("Job board"),
            lines: jobs
                ? [...jobs.lists.map(list => listLine(list, t, format)), ...jobs.slips.map(slip => slipLine(slip, t))]
                : [],
            more: jobs?.more || 0
        },
        {id: "day", title: t("Today"), lines: dayLines(day, t)},
        {id: "ridge", title: t("Ridge terrace"), lines: [terrace.organization, terrace.month, terrace.checks].filter(Boolean).map(one => line(one))}, // prettier-ignore
        {id: "signs", title: t("Signs"), lines: signs.map(signLine)}
    ].filter(({lines}) => lines.length)
}
const dayLines = ({holiday, events = []}, t) => [
    ...(holiday ? [line(holiday, {text: t("Your holiday: {name}", {name: holiday.title})})] : []),
    ...events.map(event => line(event, {text: event.title}))
]

const ICONS = {
    handcart: "sym_o_trolley",
    "job-board": "sym_o_assignment",
    "notice-board": "sym_o_campaign",
    sign: "sym_o_signpost",
    banner: "sym_o_flag",
    hourglass: "sym_o_hourglass_bottom",
    beacon: "sym_o_local_fire_department"
}
/** The kinds of things in the layout that say something of the street. */
export const SAYS = Object.keys(ICONS)
/** What each of the ridge has of the terrace. */
const RIDGE = {banner: "organization", hourglass: "month", beacon: "checks"}

/** The card of a thing, {title, icon, text, isLong, links: the lines as of sectionsOf, more}, isLong where it is a list, or null where it has nothing to say to this person. */
export function toldAt(street, {id, kind}, t = asWritten, format = String) {
    const icon = ICONS[kind],
        told = icon && street && cards[RIDGE[kind] ? "ridge" : kind](street, {id, kind}, t, format)
    return told ? {icon, more: 0, links: [], text: "", ...told} : null
}
const cards = {
    handcart({handoffs = []}, {id}, t) {
        const one = handoffs.find(({cart}) => cart === id)
        return one && readingCard(one, t)
    },
    "job-board"(street, _, t, format) {
        const jobs = sectionsOf(street, [], t, format).find(section => section.id === "jobs")
        return (
            jobs && {
                title: jobs.title,
                isLong: true,
                text: t("Work of your own queues that nobody has taken."),
                links: jobs.lines,
                more: jobs.more
            }
        )
    },
    // what is over the square and on the ridge is here for who does not get there by the pointer
    "notice-board"(street, _, t, format) {
        const links = sectionsOf(street, [], t, format)
            .filter(section => ["day", "ridge", "signs"].includes(section.id))
            .flatMap(({lines}) => lines)
        return links.length ? {title: t("Notice board"), isLong: true, links} : null
    },
    sign({signs = []}, {id}) {
        const one = signs.find(({place}) => place === id)
        return (
            one && {title: one.title, text: one.figure ?? one.note ?? "", links: [{...signLine(one), text: one.source, note: ""}]}
        )
    },
    ridge({terrace = {}}, {kind}, t) {
        const one = terrace[RIDGE[kind]]
        return one && (kind === "banner" ? {title: one.name || t("Your organizations"), text: one.text} : readingCard(one, t))
    }
}
/** Those of a reading that are late, as the list that has them alone. */
const lateLines = ({rows = []}) => rows.map(row => line({...row, text: row.title}))
/** The card of one reading: its sentence and whose it is, and the list or the page it opens; where something is to be chosen first, that alone. */
const readingCard = (one, t) => ({
    title: one.label,
    text: one.state === "missing" ? "" : [one.text, one.note].filter(Boolean).join(" · "),
    links: one.path ? [line(one, {text: one.open || t("Open the list"), note: ""}), ...lateLines(one)] : []
})
