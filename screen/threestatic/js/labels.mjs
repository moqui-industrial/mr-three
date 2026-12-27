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
// The names over the town: ordinary links and buttons of the page (screen/village/Town.qvue makes them), which this puts over their
// houses after each frame that is drawn. Which of them show and where is worked out in pure/places.mjs. A name that does not show is
// still there for the keyboard and a screen reader, and shows as it is come to.
import {crosses} from "./pure/camera.mjs"
import {arrange, arrangeInside, project} from "./pure/places.mjs"

/** How far the number of what waits stands out past the corner of its name (.m-three-card > .m-town-basket), and how far the numbers of its
 *  stops stand over its left end (.m-three-card > .m-three-stops), for text of a size (1 where a rem is 16 pixels). */
const overOf = (waits, stops, text) => ({right: waits ? 18 * text : 0, top: stops ? 22.4 * text - 3 : 13 * text})
/** How far under the spot of its name something of a house has to be seen for the name to show, in metres. */
const UNDER = 1.5
/** The stem of a name that is over what it names: in its middle, and no longer than it is drawn. */
const STILL = [0, 0]
/** How high a person is, in metres. */
const TALL = 1.8
/** How far from the middle of a roof its name may stand, as a part of the house's width, where the middle is hidden. */
const ASIDE = [0, 0.3, -0.3]

export class Labels {
    /** host: the element the names are in, as large as the part of the window the town is seen in. */
    constructor(host) {
        this.host = host
        this.items = []
        this.was = {}
        this.sizes = new Map()
        // a name says more or less as what waits there changes, or the size of the person's text
        this.watch = new ResizeObserver(entries => {
            for (const {target} of entries) this.sizes.delete(target)
            if (this.again) this.again()
        })
        this.measure()
    }
    /** The part of the window the names may take, and what lies over it. */
    measure(covers = []) {
        const rect = this.host.getBoundingClientRect()
        this.edge = {left: rect.left, top: rect.top, width: rect.width, height: rect.height}
        this.text = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16
        this.covers = covers
            .map(element => element.getBoundingClientRect())
            .filter(({width}) => width)
            .map(({left, top, width, height}) => ({x: left - rect.left, y: top - rect.top, width, height}))
    }
    /** The names as the page has them, each {id, element, card (what is in it, which has its size whether it shows or not), at: [x, y, z] above its
     *  house, middle: that of what it names, in a room, and what arrange() goes by}. */
    set(items) {
        const before = new Set(this.items.map(({card}) => card))
        this.items = items
        for (const {card} of items) if (!before.delete(card)) this.watch.observe(card)
        for (const card of before) {
            this.watch.unobserve(card)
            this.sizes.delete(card)
        }
        this.was = Object.fromEntries(items.filter(({id}) => this.was[id]).map(({id}) => [id, this.was[id]]))
    }
    /** What the names, their dots and numbers and what lies over the town take of the window by now: rectangles, for what is written after them. */
    get taken() {
        const rooms = [...this.covers]
        for (const {id, card, marked, stops} of this.items) {
            const {form = "out", x, y} = this.was[id] || {}
            if (form === "out") continue
            if (form === "full") {
                const {width, height} = this.sizeOf(card),
                    {right = 0, top = 0} = marked || stops ? overOf(marked, stops, this.text) : {}
                // with the stem under it
                rooms.push({x: x - width / 2, y: y - height - top, width: width + right, height: height + top + 7})
            } else {
                const side = 24 * this.text,
                    row = form === "stops" ? stops * side : 0
                rooms.push({x: x - row - side / 2, y: y - side / 2, width: row + side, height: side})
            }
        }
        return rooms
    }
    /** The part of the window that something of the town takes, from its feet to its height, for one so wide. */
    roomOf(camera, [x, z], wide, high) {
        const {left, top} = this.edge,
            [view, projection] = [camera.matrixWorldInverse.elements, camera.projectionMatrix.elements],
            size = {width: window.innerWidth, height: window.innerHeight},
            [foot, head] = [0, high].map(y => project([x, y, z], view, projection, size)),
            height = foot.y - head.y,
            width = (height * wide) / high
        return foot.deep > 1 ? {x: foot.x - left - width / 2, y: head.y - top, width, height} : null
    }
    sizeOf(card) {
        if (!this.sizes.has(card)) this.sizes.set(card, {width: card.offsetWidth, height: card.offsetHeight})
        return this.sizes.get(card)
    }
    /** Puts the names over the town as the camera sees it. person: where the person is, here: the house they are at. asked: the name with
     *  the focus or the pointer. houses: the stage's, which hide what is behind them; faded: those that are seen through. isWhole: a room, all of
     *  which is before the camera, wherever the person is in it. finger: it is touched, and not pointed at. */
    place(camera, {person, here, asked, most, houses = [], faded = [], isWhole = false, finger = false}) {
        const {text} = this,
            {width, height, left, top} = this.edge
        if (!width) return
        const window_ = {width: window.innerWidth, height: window.innerHeight},
            [view, projection] = [camera.matrixWorldInverse.elements, camera.projectionMatrix.elements]
        // what stands between the camera and the person has its name over the person's back: it is left out
        const nearest = isWhole ? 0.5 : project([person[0], 1, person[1]], view, projection, window_).deep * 0.75
        const {x: ex, y: ey, z: ez} = camera.position,
            // the window's right, in the town
            right = [view[0], view[8]],
            solid = houses.filter(({id, blocks}) => blocks && !faded.includes(id)),
            byId = new Map(houses.map(house => [house.id, house]))
        // the spot of a name: over the middle of its roof, else over a part of it that no other house hides, or null
        const spotOf = ({id, at: [x, y, z]}) => {
            const {box} = byId.get(id) || {},
                wide = box ? Math.abs(right[0]) * (box.max[0] - box.min[0]) + Math.abs(right[1]) * (box.max[2] - box.min[2]) : 0
            for (const part of wide ? ASIDE : [0]) {
                const spot = [x + right[0] * wide * part, y, z + right[1] * wide * part],
                    under = [spot[0], y - UNDER, spot[2]]
                if (!solid.some(house => house.id !== id && house.blocks.some(block => crosses([ex, ey, ez], under, block))))
                    return spot
            }
            return null
        }
        const pixelOf = spot => {
            const {x, y} = project(spot, view, projection, window_)
            return {x: x - left, y: y - top}
        }
        const items = this.items.map(item => {
            const isAsked = item.id === asked,
                {deep} = project(item.at, view, projection, window_),
                // the house the person is at may be behind the camera, or between it and them when they turned round
                isThere = isAsked ? deep > 0.5 : deep > (item.id === here ? 0.5 : nearest) && !faded.includes(item.id),
                spot = isThere && spotOf(item),
                before = isAsked ? isThere : !!spot
            return {
                ...item,
                ...this.sizeOf(item.card),
                ...pixelOf(spot || item.at),
                foot: pixelOf([item.at[0], 1.2, item.at[2]]).y,
                body: isWhole && item.middle ? pixelOf(item.middle) : null,
                before,
                far: Math.hypot(item.goal[0] - person[0], item.goal[1] - person[1]),
                over: item.marked || item.stops ? overOf(item.marked, item.stops, text) : undefined,
                here: item.id === here,
                asked: isAsked
            }
        })
        const {covers, was} = this,
            now = isWhole
                ? arrangeInside(items, {width, height}, {covers, most, was, text, finger, person: this.figureAt(person, pixelOf)})
                : arrange(items, {width, height}, {covers, most, was, text})
        for (const item of this.items) {
            const {id, element} = item,
                {form, x, y, stem = STILL} = now[id],
                last = this.was[id] || {}
            if (form !== "out" && (x !== last.x || y !== last.y || form !== last.form))
                element.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
            if (form !== last.form) element.dataset.form = form
            if (form === "full" && String(stem) !== item.stem) {
                item.stem = String(stem)
                element.classList.toggle("is-off", !stem)
                for (const [axis, name] of ["--m-stem", "--m-rise"].entries())
                    element.style.setProperty(name, Math.round((stem || STILL)[axis]) + "px")
            }
            const isAsked = id === asked ? "Y" : undefined
            if (element.dataset.asked !== isAsked) isAsked ? (element.dataset.asked = "Y") : delete element.dataset.asked
        }
        this.was = now
    }
    /** The part of the window the person themselves takes. */
    figureAt([x, z], pixelOf) {
        const [head, feet] = [TALL, 0].map(height => pixelOf([x, height, z])),
            height = feet.y - head.y,
            width = height * 0.45
        return {x: feet.x - width / 2, y: head.y, width, height}
    }
    dispose() {
        this.watch.disconnect()
    }
}
