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
// The names over the buildings: ordinary buttons over the canvas, so they stay sharp, are read by a screen reader and take the
// keyboard. The nearest are placed first; one that would lie over another shrinks to its number, and hides if that does not fit.
import {THREE} from "./kit.mjs"

const GAP = 4,
    DOT = 26

export class Labels {
    /** items: {id, number, title, at: [x, y, z]}; the element goes to the body, below the page as the canvas is. */
    constructor(items, onSelect) {
        this.host = document.createElement("nav")
        this.host.className = "m-three-labels"
        this.host.setAttribute("aria-label", "Buildings")
        this.point = new THREE.Vector3()
        this.items = items.map(item => {
            const button = document.createElement("button")
            button.type = "button"
            button.className = "m-three-label"
            button.title = item.title
            button.innerHTML = '<span class="m-three-label-number"></span><span class="m-three-label-text"></span>'
            button.firstChild.textContent = item.number
            button.lastChild.textContent = item.title
            button.addEventListener("click", () => onSelect(item))
            this.host.appendChild(button)
            return {...item, button, width: 0, form: ""}
        })
        document.body.appendChild(this.host)
    }
    place(camera) {
        const width = window.innerWidth,
            height = window.innerHeight,
            placed = []
        for (const item of this.items) if (!item.width) item.width = item.button.offsetWidth || 0
        for (const item of this.items) {
            const point = this.point.set(...item.at)
            item.distance = point.distanceTo(camera.position)
            point.project(camera)
            item.x = ((point.x + 1) / 2) * width
            item.y = ((1 - point.y) / 2) * height
            item.seen = point.z < 1 && item.x > 0 && item.x < width && item.y > 40 && item.y < height
        }
        const fits = (x, y, w, h) =>
            !placed.some(
                box =>
                    x - w / 2 - GAP < box.x + box.w / 2 &&
                    x + w / 2 + GAP > box.x - box.w / 2 &&
                    Math.abs(y - box.y) < (h + box.h) / 2 + GAP
            )
        for (const item of [...this.items].sort((a, b) => a.distance - b.distance)) {
            let form = "none"
            if (item.seen && fits(item.x, item.y, item.width, DOT)) form = "full"
            else if (item.seen && fits(item.x, item.y, DOT, DOT)) form = "dot"
            if (form !== "none") {
                placed.push({x: item.x, y: item.y, w: form === "full" ? item.width : DOT, h: DOT})
                item.button.style.transform = `translate(-50%, -50%) translate(${Math.round(item.x)}px, ${Math.round(item.y)}px)`
            }
            if (form !== item.form) {
                item.button.dataset.form = form
                item.form = form
            }
        }
        this.counts = {full: 0, dot: 0, none: 0}
        this.items.forEach(item => this.counts[item.form]++)
    }
    dispose() {
        this.host.remove()
    }
}
