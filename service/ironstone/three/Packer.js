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
// Arranges pieces in a box (docs/Viewers.md). Plain functions of whole numbers, of any small unit, with x along the box's length
// from its left side, y along its width from its back side and z up from its bottom. A piece is turned to one of its six
// straight positions and let down from above onto the highest thing under it, so no two pieces can meet, and none has to go
// under another. It stays only where it stands: on the bottom, or with its middle and four fifths of its base on other pieces.
// Finding nothing proves nothing: only `never` is a proof. The same pieces give the same answer.

// hemp: mr-three:process/MakePackView
const SUPPORT = 0.8
/** What a search may cost: PLACE for a place that is tried, and 1 for each piece that is in the box by then. A million is 25 ms. The
 *  try that uses it up is still ended. */
const WORK = 6e6
const PLACE = 60

// The six positions: which of a piece's sides, longest first, goes along x, y and z. The first two lie flat.
const TURNS = [
    [0, 1, 2],
    [1, 0, 2],
    [0, 2, 1],
    [2, 0, 1],
    [1, 2, 0],
    [2, 1, 0]
]
const FLATTEST = -1,
    LOWEST = -2
const sorted = size => size.slice().sort((a, b) => b - a)
const volumeOf = size => size[0] * size[1] * size[2]
const sum = values => values.reduce((total, value) => total + value, 0)

/**
 * Why the pieces cannot all be in the box, however they are turned or tilted: {piece} for one that is too large, {space: true} when
 * together they are more than the box, or null when that is not certain. A box inside another has no larger smallest side, sum of
 * sides or diagonal. Each side may be rounded by less than one: a piece as large as the box is not too large.
 */
function never(inside, outsides) {
    const box = inside.map(side => side + 1)
    const sizes = outsides.map(size => size.map(side => side - 1))
    const least = size => Math.min(...size)
    const across = size => size[0] * size[0] + size[1] * size[1] + size[2] * size[2]
    const piece = sizes.findIndex(size => least(size) > least(box) || sum(size) > sum(box) || across(size) > across(box))
    if (piece >= 0) return {piece}
    return sum(sizes.map(volumeOf)) > volumeOf(box) ? {space: true} : null
}

// the different positions in which a piece fits in the box
function turnsOf(box, size) {
    const sides = sorted(size)
    const known = new Set()
    const turns = []
    TURNS.forEach((order, turn) => {
        const turned = order.map(at => sides[at])
        if (known.has(turned.join()) || turned.some((side, at) => side > box[at])) return
        known.add(turned.join())
        turns.push({turn, size: turned})
    })
    return turns
}

/**
 * Puts the pieces in one after the other, each at the best place there is for it. `way` says what is best among places equally
 * low: FLATTEST the lowest top, a number from 0 to 5 that position. LOWEST looks at the top first. Answers {placed, left}, or null
 * when `whole` and one found no place.
 */
function fill([length, width, height], pieces, way, whole, spent) {
    const placed = [],
        left = []
    // of each piece in the box: its two ends along x and along y, and its top
    const x0 = [],
        x1 = [],
        y0 = [],
        y1 = [],
        tops = []
    const points = [[0, 0]],
        known = new Set([0])
    const point = (x, y) => {
        const key = y * (length + 1) + x
        if (x >= length || y >= width || known.has(key)) return
        known.add(key)
        points.push([x, y])
    }
    for (const piece of pieces) {
        let best = null
        for (const [x, y] of points) {
            for (const {turn, size} of piece.turns) {
                const [across, deep, high] = size
                const right = x + across,
                    front = y + deep
                if (right > length || front > width) continue
                // it comes down onto the highest top under it
                const most = best && way !== LOWEST ? Math.min(best.z, height - high) : height - high
                let z = 0,
                    under = 0,
                    middle = false,
                    fits = true
                spent.work += PLACE + tops.length
                for (let at = 0; at < tops.length; at++) {
                    const top = tops[at]
                    if (top < z || x1[at] <= x || x0[at] >= right || y1[at] <= y || y0[at] >= front) continue
                    if (top > most) {
                        fits = false
                        break
                    }
                    if (top > z) {
                        z = top
                        under = 0
                        middle = false
                    }
                    under += (Math.min(right, x1[at]) - Math.max(x, x0[at])) * (Math.min(front, y1[at]) - Math.max(y, y0[at]))
                    middle =
                        middle ||
                        (2 * x0[at] <= x + right && x + right <= 2 * x1[at] && 2 * y0[at] <= y + front && y + front <= 2 * y1[at])
                }
                if (!fits || (z > 0 && (!middle || under < SUPPORT * across * deep))) continue
                const [first, second] = way === LOWEST ? [z + high, z] : [z, way === FLATTEST ? high : turn === way ? 0 : 1]
                const order = best ? first - best.first || second - best.second || y - best.y || x - best.x : -1
                if (order < 0) best = {first, second, x, y, z, size}
            }
        }
        if (!best) {
            if (whole) return null
            left.push(piece.at)
            continue
        }
        const {x, y, z, size} = best
        const right = x + size[0],
            front = y + size[1]
        placed.push({piece: piece.at, at: [x, y, z], size})
        // the places it makes: beside it and before it, there and slid along it until something stands in the way
        let [back, side] = [0, 0]
        for (let at = 0; at < tops.length; at++) {
            if (x0[at] <= right && right < x1[at] && y1[at] <= y) back = Math.max(back, y1[at])
            if (y0[at] <= front && front < y1[at] && x1[at] <= x) side = Math.max(side, x1[at])
        }
        point(right, y)
        point(x, front)
        point(right, back)
        point(side, front)
        x0.push(x)
        x1.push(right)
        y0.push(y)
        y1.push(front)
        tops.push(z + size[2])
    }
    return {placed, left}
}

// numbers from 0 to 1 that look like chance and are the same each time
function chance(seed) {
    let state = seed
    return () => {
        state = (state + 0x6d2b79f5) | 0
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
    }
}

/**
 * Looks for a place for every piece, {size, weight}, in the box. Answers {found, placed, left, work}: placed is a list of
 * {piece (its index), at: [x, y, z], size: [along x, along y, up]} in an order in which they can be put in, from the bottom up and
 * from the back to the front, and left has the indexes of those without a place. When not all are placed it is the try that
 * placed the most volume. One try is made whatever `work` is.
 */
function pack(box, pieces, work = WORK) {
    const all = pieces.map(({size, weight}, at) => {
        const [long, middle] = sorted(size)
        return {at, weight: weight || 0, volume: volumeOf(size), base: long * middle, long, turns: turnsOf(box, size)}
    })
    const by = (...keys) => all.slice().sort((a, b) => keys.reduce((order, key) => order || b[key] - a[key], 0) || a.at - b.at)
    const spent = {work: 0}
    let best = null
    const held = ({placed}) => sum(placed.map(({piece}) => all[piece].volume))
    // answers whether all have a place
    const keep = tried => {
        if (tried && (!best || held(tried) > held(best))) best = tried
        return !!tried && !tried.left.length
    }
    // the largest first, which a person would do too; then other orders and positions
    const [volume, base, long] = [by("volume", "base", "weight"), by("base", "volume", "weight"), by("long", "volume", "weight")]
    const tries = [
        [volume, FLATTEST],
        ...TURNS.map((_, turn) => [volume, turn]),
        [base, FLATTEST],
        [long, FLATTEST],
        [volume, LOWEST]
    ]
    let found = tries.some(([order, way], at) => (!at || spent.work < work) && keep(fill(box, order, way, false, spent)))
    // then orders and positions by chance, as long as the search may go on; none of them helps a piece that has no position
    const next = chance(1)
    if (all.every(({turns}) => turns.length))
        while (!found && spent.work < work) {
            const spread = 0.4 + next() * 2.4,
                fixed = next()
            const order = all
                .map(piece => ({
                    ...piece,
                    volume: piece.volume * Math.exp(spread * (next() - 0.5)),
                    turns: next() < fixed ? [piece.turns[Math.floor(next() * piece.turns.length)]] : piece.turns
                }))
                .sort((a, b) => b.volume - a.volume || a.at - b.at)
            const way = next() < 0.6 ? FLATTEST : next() < 0.5 ? LOWEST : Math.floor(next() * 6)
            found = keep(fill(box, order, way, true, spent))
        }
    // what a piece stands on is lower than it, and nothing over a place is, so this order can be put in as well
    best.placed.sort((a, b) => a.at[2] - b.at[2] || a.at[1] - b.at[1] || a.at[0] - b.at[0])
    return {found, placed: best.placed, left: best.left.sort((a, b) => a - b), work: spent.work}
}

;({pack, never, volumeOf})
