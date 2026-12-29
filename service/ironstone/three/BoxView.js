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
// The box viewer's view (docs/Viewers.md): boxView makes it of rows with a length, a width, a height and a unit, and html and
// tui write its facts for a page without the picture.
const {L, say, held, numberText, unitReader, measure, volumeOf, volumeText} = ec.resource.script(
    "component://mr-three/service/ironstone/three/Sizes.js"
)

// hemp: mr-three:process/MakeBoxView
const PERSON_HEIGHT = 1.7

// ===== a box =====
function itemOf(box, index, unitOf) {
    const sides = ["length", "width", "height"].map(key => ({key, value: box[key], uomId: box.uomId}))
    const {metres, sizeText, metricText, problems} = measure(sides, unitOf)
    return {
        id: String(box.id ?? index + 1),
        label: String(box.label || box.id || ""),
        size: metres && metres.map(length => length.toNumber()),
        sizeText,
        metricText,
        volumeText: metres ? held(() => volumeText(volumeOf(metres))) || "" : "",
        note: problems.join(L(". ##Town"))
    }
}

function boxView({boxes, title, limit}) {
    const rows = Array.from(boxes || [])
    const shown = rows.slice(0, Math.max(0, limit ?? 60))
    const unitOf = unitReader()
    return {
        preset: "box",
        title: L(title || "Boxes to scale"),
        items: shown.map((box, index) => itemOf(box || {}, index, unitOf)),
        reference: {
            height: PERSON_HEIGHT,
            label: say("A person, ${personHeight} m tall", {personHeight: numberText(PERSON_HEIGHT, 1)})
        },
        more: rows.length - shown.length
    }
}

// ===== the view without the picture =====
const moreText = view => (view.more > 0 ? say("${moreCount} more not shown", {moreCount: numberText(view.more, 1)}) : "")

// the styles are in the cells, since a print has no style sheet of the shell's; form-list is the print's own look of a table
function html(view) {
    const text = value => WebUtilities.encodeHtml(value)
    const cell = (tag, value, more = "") =>
        `<${tag}${more} style="text-align:left;padding:2px 11px 2px 5px${tag === "caption" ? ";font-weight:bold" : ""}">${text(value)}</${tag}>`
    const row = item =>
        cell("td", item.label) +
        cell("td", item.sizeText) +
        (item.note ? cell("td", item.note, ' colspan="2"') : cell("td", item.metricText) + cell("td", item.volumeText))
    const heads = ["Box", "Size as recorded", "Metric size", "Volume##Town"].map(head => cell("th", L(head), ' scope="col"'))
    return (
        `<table class="table form-list" style="margin:6px 0">${cell("caption", view.title)}<thead><tr>${heads.join("")}</tr></thead>` +
        `<tbody>${view.items.map(item => `<tr>${row(item)}</tr>`).join("")}</tbody></table>` +
        (view.more > 0 ? `<p>${text(moreText(view))}</p>` : "")
    )
}

// one line a box: its name, then what is known of it
function tui(view) {
    const line = item => [item.label, item.sizeText, item.metricText, item.volumeText, item.note].filter(Boolean).join(" · ")
    return {
        t: "container",
        id: "BoxViewerText",
        c: [
            {t: "text", id: "BoxViewerTitle", style: "h6", text: view.title},
            ...view.items.map((item, index) => ({t: "text", id: "BoxViewerItem" + index, text: line(item)})),
            ...(view.more > 0 ? [{t: "text", id: "BoxViewerMore", text: moreText(view)}] : [])
        ]
    }
}

;({boxView, html, tui})
