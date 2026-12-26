// The packing plan (docs/Viewers.md): what the packer may answer, held to its rules on boxes and pieces made by chance from fixed
// seeds; what the plan says of a shipment, for each of its answers; and Warehouse's Pack, which shows it in words in every output.
const {asUser, page} = ec.resource.script("component://mr-boss/test/Warehouse/WarehouseSpecLib.js")
const {pack, never, volumeOf} = ec.resource.script("component://mr-three/service/ironstone/three/Packer.js")

// numbers from 0 to 1, the same for the same seed
function chance(seed) {
    let state = seed * 48271 + 11
    return () => (state = (state * 48271) % 2147483647) / 2147483647
}
const between = (next, low, high) => low + Math.floor(next() * (high - low + 1))
// a box cut into `count` pieces, each then made smaller by up to `less` of each side
function cut(next, box, count, less) {
    const parts = [box.slice()]
    while (parts.length < count) {
        parts.sort((a, b) => volumeOf(b) - volumeOf(a))
        const part = parts.shift()
        const along = part.indexOf(Math.max(...part))
        const at = Math.round(part[along] * (0.3 + 0.4 * next()))
        parts.push(
            part.map((side, axis) => (axis === along ? at : side)),
            part.map((side, axis) => (axis === along ? side - at : side))
        )
    }
    return parts.map(part => part.map(side => Math.max(1, Math.floor(side * (1 - less * next())))))
}
// what is wrong with an arrangement, by rules written here again and not taken from the packer
function faultsOf(box, pieces, {found, placed, left}) {
    const faults = []
    const ends = (one, axis) => one.at[axis] + one.size[axis]
    const shared = (a, b, axis) => Math.min(ends(a, axis), ends(b, axis)) - Math.max(a.at[axis], b.at[axis])
    const seen = placed.map(({piece}) => piece).concat(left)
    if (
        seen
            .slice()
            .sort((a, b) => a - b)
            .join() !== pieces.map((_, at) => at).join()
    )
        faults.push("a piece is lost or there twice")
    if (found !== !left.length) faults.push("found, with pieces left over")
    placed.forEach((one, step) => {
        const sorted = size =>
            size
                .slice()
                .sort((a, b) => a - b)
                .join()
        if (sorted(one.size) !== sorted(pieces[one.piece].size)) faults.push(step + " has another size")
        if ([0, 1, 2].some(axis => one.at[axis] < 0 || ends(one, axis) > box[axis])) faults.push(step + " is not inside")
        const before = placed.slice(0, step)
        if (step && placed[step - 1].at[2] > one.at[2]) faults.push(step + " is lower than the one before it")
        if (before.some(other => [0, 1, 2].every(axis => shared(one, other, axis) > 0))) faults.push(step + " is in another")
        // it comes from above, so nothing that is there may be over its place
        if (before.some(other => shared(one, other, 0) > 0 && shared(one, other, 1) > 0 && ends(other, 2) > one.at[2]))
            faults.push(step + " cannot be let down")
        if (one.at[2] === 0) return
        const under = before.filter(other => ends(other, 2) === one.at[2])
        const base = under.reduce(
            (area, other) => area + Math.max(0, shared(one, other, 0)) * Math.max(0, shared(one, other, 1)),
            0
        )
        if (base < 0.8 * one.size[0] * one.size[1]) faults.push(step + " hangs over")
        const middle = [0, 1].map(axis => one.at[axis] + one.size[axis] / 2)
        if (!under.some(other => [0, 1].every(axis => other.at[axis] <= middle[axis] && middle[axis] <= ends(other, axis))))
            faults.push(step + " has nothing under its middle")
    })
    return faults
}

// hemp: mr-three:scenario/PlanPacking
spec({
    setupSpec() {
        login("john.doe")
    }
})

feature("in every arrangement the pieces are inside, apart, held up and let down in order, and the same is found again", {
    when() {
        const faults = []
        const count = {found: 0, partly: 0, never: 0, again: 0}
        for (let seed = 1; seed <= 90; seed++) {
            const next = chance(seed)
            const box = [0, 1, 2].map(() => between(next, 300, 4000))
            // pieces that came out of the box, or any
            const sizes =
                seed % 3
                    ? cut(next, box, between(next, 1, seed % 9 ? 14 : 60), seed % 2 ? 0.35 : 0.1)
                    : Array.from({length: between(next, 1, 25)}, () => [0, 1, 2].map(() => between(next, 40, 1800)))
            const pieces = sizes.map(size => ({size, weight: between(next, 0, 9)}))
            const answer = pack(box, pieces, 4e5)
            faultsOf(box, pieces, answer).forEach(fault => faults.push("seed " + seed + ": " + fault))
            const no = never(box, sizes)
            if (answer.found && no) faults.push("seed " + seed + ": found what is said never to go in")
            if (seed % 3 && no) faults.push("seed " + seed + ": pieces cut from the box are said never to go in")
            count[answer.found ? "found" : no ? "never" : "partly"]++
            if (seed % 10 === 0) {
                const same = JSON.stringify(pack(box, pieces, 4e5)) === JSON.stringify(answer)
                if (same) count.again++
                else faults.push("seed " + seed + ": another answer the second time")
            }
        }
        return {faults, count}
    },
    then({faults, count}) {
        assert.deepEqual(faults, [])
        // each kind of answer was there to be checked, and most of what was cut from a box went back in
        ec.logger.info("Packed by chance: " + JSON.stringify(count))
        count.found >= 40
        count.partly >= 5
        count.never >= 5
        count.again == 9
    }
})

feature("#what", {
    where: [
        {what: "eight cubes fill a cube", box: [20, 20, 20], sizes: Array(8).fill([10, 10, 10]), placed: 8},
        {
            what: "twelve that fit only on their edges fill the box",
            box: [60, 40, 50],
            sizes: Array(12).fill([40, 10, 25]),
            placed: 12
        },
        {what: "sixty of one kind go in", box: [500, 400, 300], sizes: Array(60).fill([100, 100, 100]), placed: 60},
        {
            what: "what is wider than what it would stand on goes under it",
            box: [100, 100, 60],
            sizes: [
                [60, 60, 30],
                [100, 100, 20]
            ],
            placed: 2
        },
        {
            what: "one that would hang over stays out",
            box: [100, 100, 100],
            sizes: [
                [70, 70, 60],
                [100, 100, 41],
                [10, 10, 10]
            ],
            placed: 2
        },
        {
            what: "a lid does not lie over a gap in its middle",
            box: [13, 9, 8],
            sizes: [
                [6, 9, 7],
                [1, 9, 6],
                [6, 9, 7],
                [13, 9, 1]
            ],
            placed: 4
        },
        {
            what: "three that go in no order of size fill the box",
            box: [5, 5, 4],
            sizes: [
                [5, 3, 2],
                [5, 3, 2],
                [5, 2, 4]
            ],
            placed: 3
        },
        {
            what: "a plate too wide for a long box never goes in, though it is shorter across",
            box: [100, 10, 10],
            sizes: [[60, 60, 10]],
            placed: 0,
            no: {piece: 0}
        },
        {
            what: "a rod longer than the box may go in tilted, so nobody says never",
            box: [100, 80, 60],
            sizes: [[110, 5, 5]],
            placed: 0
        },
        {
            what: "a rod longer than the box is across never goes in",
            box: [100, 80, 60],
            sizes: [[146, 3, 3]],
            placed: 0,
            no: {piece: 0}
        },
        {
            what: "a cube thicker than the box never goes in",
            box: [100, 80, 60],
            sizes: [
                [1, 1, 1],
                [63, 63, 63]
            ],
            placed: 1,
            no: {piece: 1}
        },
        {
            what: "more than the box holds never goes in",
            box: [100, 100, 100],
            sizes: Array(3).fill([100, 100, 40]),
            placed: 2,
            no: {space: true}
        }
    ],
    expect({box, sizes, placed, no}) {
        const pieces = sizes.map(size => ({size}))
        const answer = pack(box, pieces, 1e6)
        assert.deepEqual(faultsOf(box, pieces, answer), [])
        assert.equal(answer.placed.length, placed)
        assert.deepEqual(never(box, sizes), no || null)
    }
})

// ===== what the plan says =====
const box = (id, sides, more) => ({
    shipmentBoxTypeId: id,
    description: id + " box",
    offered: true,
    length: sides[0],
    width: sides[1],
    height: sides[2],
    dimensionUomId: "LEN_cm",
    boxWeight: "0.5",
    maxWeight: "10",
    weightUomId: "WT_kg",
    ...more
})
const product = (id, sides, more) => ({
    productId: id,
    productName: id + " thing",
    sizeKind: "shipping",
    width: sides[0],
    depth: sides[1],
    height: sides[2],
    widthUomId: "LEN_cm",
    depthUomId: "LEN_cm",
    heightUomId: "LEN_cm",
    weight: "1",
    weightUomId: "WT_kg",
    byPiece: true,
    ...more
})
const BOXES = [box("Large", ["40", "30", "20"]), box("Small", ["20", "10", "10"])]
const GOODS = [
    product("Flat", ["18", "9", "3"]),
    product("Cube", ["6", "6", "6"], {weight: "500", weightUomId: "WT_g", sizeKind: "product"}),
    product("Dice", ["6", "6", "6"], {weight: "0.5"}),
    product("Rod", ["45", "2", "2"]),
    product("Slab", ["41", "31", "21"]),
    product("Pole", ["60", "4", "4"]),
    product("Lead", ["5", "5", "5"], {weight: "20", weightUomId: "WT_lb"}),
    product("Anvil", ["30", "20", "15"], {weight: "15"}),
    product("Light", ["5", "5", "5"], {weight: null, weightUomId: null}),
    product("Bare", ["10", null, null]),
    product("Cloth", ["10", "10", "1"], {byPiece: false})
]
const line = (id, left) => ({productId: id, left})
const packed = (number, boxId, ...contentRows) => ({
    shipmentPackageSeqId: "0" + number,
    packageNumber: number,
    shipmentBoxTypeId: boxId,
    boxText: boxId ? boxId + " box" : "No box type",
    contentRows
})
const inside = (id, quantity) => ({productId: id, quantity})
const ODD = box("Odd", ["20", null, "10"])
const planOf = (openLines, more) =>
    call("ironstone.three.PackServices.get#PackView", {
        shipmentId: "S",
        packages: [],
        openLines,
        canPack: true,
        boxes: BOXES,
        products: GOODS,
        ...more
    }).view

feature("#what: the plan says so, and no more", {
    where: [
        {
            what: "the smallest box that holds all",
            lines: [line("Flat", 1), line("Cube", 2)],
            answer: "found",
            text: "Arrangement found: Small box holds everything left to pack.",
            facts: "Pieces: 3 · Space: 46 % · Weight: 2.5 kg of 10 kg, with the box",
            choice: "box.Small"
        },
        {
            what: "a thing as large as the box, in inches that are no whole tenths of a millimetre",
            lines: [line("Inch", 1)],
            more: {
                boxes: [box("Flat", ["8.69", "5.44", "1.75"], {dimensionUomId: "LEN_in"})],
                products: [
                    product("Inch", ["8.69", "1.75", "5.44"], {
                        widthUomId: "LEN_in",
                        depthUomId: "LEN_in",
                        heightUomId: "LEN_in"
                    })
                ]
            },
            answer: "found",
            text: "Arrangement found: Flat box holds everything left to pack."
        },
        {
            what: "one that is a hair larger than is reckoned, as the box is",
            lines: [line("Hair", 1)],
            more: {
                boxes: [box("Hair", ["10.00001", "10.00001", "10.00001"], {dimensionUomId: "LEN_in"})],
                products: [
                    product("Hair", ["10.00001", "10.00001", "10.00001"], {
                        widthUomId: "LEN_in",
                        depthUomId: "LEN_in",
                        heightUomId: "LEN_in"
                    })
                ]
            },
            answer: "none",
            text: "No arrangement found: one box may still hold everything left to pack."
        },
        {
            what: "no box that is not offered, and what the weights leave out",
            lines: [line("Flat", 1)],
            more: {boxes: [box("Large", ["40", "30", "20"], {boxWeight: null}), {...BOXES[1], offered: false}]},
            answer: "found",
            text: "Arrangement found: Large box holds everything left to pack.",
            facts: "Pieces: 1 · Space: 2 % · Weight: 1 kg of 10 kg, without the box"
        },
        {
            what: "a thing without a weight",
            lines: [line("Light", 1), line("Flat", 1)],
            answer: "found",
            text: "Arrangement found: Small box holds everything left to pack.",
            facts: "Pieces: 2 · Space: 31 % · Weight not checked, as none is recorded for Light thing"
        },
        {
            what: "another box that was chosen",
            lines: [line("Flat", 1)],
            more: {packIn: "box.Large"},
            answer: "found",
            text: "Arrangement found: Large box holds everything left to pack.",
            choice: "box.Large"
        },
        {
            what: "a choice that names no box and no package",
            lines: [line("Flat", 1)],
            more: {packIn: "<b>box.Large</b>"},
            answer: "found",
            text: "Arrangement found: Small box holds everything left to pack.",
            choice: "box.Small"
        },
        {
            what: "a rod that does not lie straight in any",
            lines: [line("Rod", 1), line("Cube", 1)],
            answer: "none",
            text: "No arrangement found: one box may still hold everything left to pack. This way 1 of 2 pieces go in Large box.",
            leftText: "Left over: 1 × Rod thing"
        },
        {
            what: "a slab that goes in none",
            lines: [line("Slab", 1)],
            answer: "cannot",
            text: "No box here can hold everything left to pack: Slab thing is too large for each."
        },
        {
            what: "a pole that goes in the long box alone, with a cube that does not",
            lines: [line("Pole", 1), line("Cube", 1)],
            more: {boxes: [BOXES[0], box("Long", ["62", "5", "5"])]},
            answer: "cannot",
            text:
                "No box here can hold everything left to pack: Pole thing is too large for Large box. " +
                "This way 1 of 2 pieces go in Large box.",
            leftText: "Left over: 1 × Pole thing"
        },
        {
            what: "too much for the box that was chosen",
            lines: [line("Flat", 5)],
            more: {packIn: "box.Small"},
            answer: "cannot",
            text: "Small box cannot hold everything left to pack: it would be 122 % full. This way 3 of 5 pieces go in Small box.",
            leftText: "Left over: 2 × Flat thing"
        },
        {
            what: "too heavy for every box, in pounds and kilograms",
            lines: [line("Lead", 2)],
            answer: "tooHeavy",
            text: "Too heavy for one box: 18.6 kg, and Large box takes 10 kg."
        },
        {
            what: "too heavy for the box that is large enough, and too large for the one without a limit",
            lines: [line("Anvil", 1)],
            more: {boxes: [BOXES[0], box("Small", ["20", "10", "10"], {maxWeight: null})]},
            answer: "tooHeavy",
            text: "Too heavy for Large box: 15.5 kg, and it takes 10 kg. No other box here can hold it."
        },
        {
            what: "no box with a size",
            lines: [line("Flat", 1)],
            more: {boxes: [ODD]},
            answer: "noSizes",
            text: "Nothing is arranged: no box type here has a full size recorded."
        },
        {
            what: "a side that is missing, and a quantity by weight",
            lines: [line("Bare", 1), line("Cloth", 2), line("Cube", 1), line("Flat", 1.5)],
            answer: "noSizes",
            text: "Nothing is arranged: these products cannot be placed.",
            missing: [
                "Bare thing: No depth recorded. No height recorded",
                "Cloth thing: Its quantity is a weight, a length or a volume, not a number of pieces",
                "Flat thing: 1.5 is no whole number of pieces"
            ]
        },
        {
            what: "more pieces than are arranged",
            lines: [line("Cube", 61)],
            answer: "tooMany",
            text: "Nothing is arranged: 61 pieces are too many, 60 are the most."
        },
        {
            what: "the open package with what is left",
            lines: [line("Flat", 1)],
            more: {packages: [packed(1, "Small", inside("Cube", 2))], activePackageSeqId: "01"},
            answer: "found",
            text: "Arrangement found: Small box holds everything left to pack with what is in package 1.",
            choice: "package.01"
        },
        {
            what: "the open package alone, where the rest does not go in",
            lines: [line("Flat", 5)],
            more: {packages: [packed(1, "Small", inside("Cube", 2))], activePackageSeqId: "01"},
            answer: "found",
            text: "Arrangement found: Small box holds what is in package 1.",
            note: "What is left to pack does not go in as well."
        },
        {
            what: "the open package with as much of the rest as goes in",
            lines: [line("Flat", 4)],
            more: {packages: [packed(1, "Small", inside("Flat", 1))], activePackageSeqId: "01"},
            answer: "cannot",
            text:
                "Small box cannot hold everything left to pack with what is in package 1: it would be 122 % full. " +
                "This way 3 of 5 pieces go in Small box.",
            leftText: "Left over: 2 × Flat thing"
        },
        {
            what: "a package in a box without a size",
            lines: [line("Flat", 1)],
            more: {boxes: [...BOXES, ODD], packages: [packed(1, "Odd", inside("Cube", 1))], activePackageSeqId: "01"},
            answer: "noSizes",
            text: "Nothing is arranged: Odd box has no full size recorded."
        },
        {
            what: "a package without a box type, once nothing may be packed",
            lines: [],
            more: {canPack: false, packages: [packed(1, null, inside("Cube", 1))], activePackageSeqId: "01"},
            answer: "noSizes",
            text: "Nothing is arranged: package 1 has no box type recorded."
        },
        {
            what: "an earlier package alone, with more left for the open one",
            lines: [line("Flat", 1)],
            more: {
                packages: [packed(1, "Small", inside("Cube", 1)), packed(2, "Large")],
                activePackageSeqId: "02",
                packIn: "package.01"
            },
            answer: "found",
            text: "Arrangement found: Small box holds what is in package 1.",
            choice: "package.01"
        },
        {
            what: "an empty package that was chosen, with what is left",
            lines: [line("Flat", 1)],
            more: {
                packages: [packed(1, "Small"), packed(2, "Large", inside("Cube", 1))],
                activePackageSeqId: "02",
                packIn: "package.01"
            },
            answer: "found",
            text: "Arrangement found: Small box holds everything left to pack.",
            choice: "package.01"
        },
        {
            what: "an empty package that was chosen, with nothing left",
            lines: [],
            more: {
                packages: [packed(1, "Small", inside("Cube", 1)), packed(2, "Large")],
                activePackageSeqId: "02",
                packIn: "package.02"
            },
            answer: "empty",
            text: "Package 2 is empty.",
            choice: "package.02"
        },
        {
            what: "the last package with something in it, where the open one is empty and nothing is left",
            lines: [],
            more: {packages: [packed(1, "Small", inside("Cube", 1)), packed(2, "Large")], activePackageSeqId: "02"},
            answer: "found",
            text: "Arrangement found: Small box holds what is in package 1.",
            choice: "package.01"
        },
        {
            what: "an earlier package, once nothing may be packed",
            lines: [],
            more: {
                canPack: false,
                packages: [packed(1, "Small", inside("Flat", 1)), packed(2, "Large", inside("Cube", 1))],
                activePackageSeqId: "02",
                packIn: "package.01"
            },
            answer: "found",
            text: "Arrangement found: Small box holds what is in package 1.",
            choice: "package.01"
        }
    ],
    expect({lines, more, answer, text, facts, leftText, missing, choice, note}) {
        const view = planOf(lines, more)
        assert.deepEqual([view.answer, view.text], [answer, text])
        if (facts) assert.equal(view.facts, facts)
        if (choice) assert.equal(view.choice, choice)
        if (note) assert.ok(view.notes.includes(note), "it lacks " + note)
        assert.equal(view.leftText, leftText || "")
        assert.deepEqual(
            view.missing.map(one => one.label + ": " + one.note),
            missing || []
        )
        assert.equal(view.items.length > 0, answer === "found" || /This way/.test(text))
    }
})

feature("sixty pieces and a dozen boxes that hold too little: the largest is tried however long the others took", {
    when() {
        const pieces = cut(chance(5), [400, 300, 200], 60, 0.03).map((size, at) => product("P" + at, size.map(String)))
        const boxes = Array.from({length: 11}, (_, at) => box("Like " + at, [String(400 + at), "300", "200"]))
        return planOf(
            pieces.map(({productId}) => line(productId, 1)),
            {products: pieces, boxes: [...boxes, box("Largest", ["600", "500", "400"])].map(one => ({...one, maxWeight: null}))}
        )
    },
    then({answer, text, items}) {
        assert.deepEqual([answer, text], ["found", "Arrangement found: Largest box holds everything left to pack."])
        items.length == 60
    }
})

feature("each step says where its piece goes and how it lies, and the plan stays the same while it is packed", {
    when() {
        const parts = {packages: [packed(1, "Small", inside("Flat", 1))], activePackageSeqId: "01"}
        return {
            whole: planOf([line("Flat", 1), line("Cube", 2)]),
            begun: planOf([line("Cube", 2)], parts),
            // a box recorded with its short side first is stood with its long side toward the packer all the same
            turned: planOf([line("Flat", 1), line("Cube", 2)], {boxes: [box("Small", ["10", "20", "10"])]}),
            // two products of one size and weight, which nothing but their order tells apart
            alike: [GOODS, GOODS.slice().reverse()].map(products => planOf([line("Dice", 1), line("Cube", 1)], {products}).items),
            nothing: planOf([])
        }
    },
    then({whole, begun, turned, alike, nothing}) {
        assert.deepEqual(
            whole.items.map(({step, label, sizeText, where, turn}) => [step, label, sizeText, where, turn]),
            [
                [1, "Flat thing", "18 × 9 × 3 cm", "On the bottom", "flat, long side left to right"],
                [2, "Cube thing", "6 × 6 × 6 cm", "On top of 1, back left", ""],
                [3, "Cube thing", "6 × 6 × 6 cm", "On top of 1, back, right of 2", ""]
            ]
        )
        assert.deepEqual(whole.items[2].at, [0.06, 0, 0.03])
        assert.deepEqual(begun.items, whole.items)
        assert.deepEqual(turned.items, whole.items)
        assert.deepEqual(alike[1], alike[0])
        whole.notes[0] == "Without a shipping size, so its own is used: Cube thing"
        nothing == null
    }
})

feature("Warehouse's Pack has the plan in the browser and in the terminal, with the picture's view as plain text", {
    when() {
        const shown = (mode, more) =>
            asUser("warehouse.pack", () => page("Shipping/Pack", {shipmentId: "BOSS_WH_SHIP_BOXES", ...more}, mode))
        // the browser's with the box chosen that the terminal's comes to by itself
        return {qvt: shown("qvt", {packIn: "box.BOSS_WH_BOX_M"}), tui: shown("tui")}
    },
    then({qvt, tui}) {
        for (const [mode, {errors, output}] of Object.entries({qvt, tui})) {
            assert.deepEqual(errors, [], mode)
            for (const text of ["Arrangement found: Medium carton holds everything left to pack.", "On the bottom, back left"])
                assert.ok(output.includes(text), mode + " lacks: " + text)
        }
        const [, attribute] = qvt.output.match(/<m-three-view\s+view="([^"]*)" height="360px"><\/m-three-view>/)
        assert.doesNotMatch(attribute, /[<{]/, "a record's text could be markup or an expression")
        const view = JSON.parse(attribute.replaceAll("&quot;", '"').replaceAll("&#123;", "{").replaceAll("&amp;", "&"))
        assert.deepEqual([view.preset, view.items.length, view.box.size], ["packing", 8, [0.4064, 0.3048, 0.254]])
        !tui.output.includes("m-three-view")
    }
})
