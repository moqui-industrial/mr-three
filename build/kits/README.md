# Kits

The art pipeline: it takes pieces out of CC0 packs, colors them by the roles of
[palette.json](../../screen/threestatic/kits/palette.json), scales them to metres and writes one compressed `.glb` per
kit with [index.json](../../screen/threestatic/kits/index.json). It is run by hand; the kits are committed, the packs
are not: they are kept in the framework's `target/three-art/<source id>/`.

| Kit | Holds |
| --- | --- |
| `street` | What stands outdoors and code does not make: two market stalls, a fence, a fountain and a well |
| `furniture` | Tables, seats, shelves, books, rugs and lights, and goods: crates, barrels, sacks |
| `people` | Five bodies and one of each for the distance, on one skeleton, with the clips they share. Looks are made of them by [figures.json](../../screen/threestatic/kits/figures.json) |

Houses, landmarks, trees, hedges, lanterns and carts are built in code, by `screen/threestatic/js/pure/`.

```sh
npm ci --ignore-scripts
node kits.mjs --fetch                 # download what is missing of the packs, then build
node kits.mjs --check                 # build again in memory and compare with the committed files
node kits.mjs --sheet /tmp/sheets     # also draw every piece to a PNG, to look at
node --test kits.test.mjs             # a pack is refused for another hash or license; needs no npm package or pack
```

What the finished kits must keep, the limits and the palette among it, is checked by
[VillageKits.spec.js](../../test/client/VillageKits.spec.js):
`./moq test-client mr-three --offline --spec VillageKits`.

- [sources.json](sources.json): the packs, each file with its SHA-256, and the license text that was read.
- [roles/](roles): for each pack, which role and shade its colors become.
- [pieces.json](pieces.json): what each kit holds.

## Add a pack

A pack is refused unless the license text inside it is CC0, whatever its creator's other packs say.

- **From GitHub:** `url` ends in a commit, and `files` lists each file by its path with its SHA-256. A `.gltf` needs its
  `.bin` and its image listed too.
- **One archive:** `archive` names the zip, `files` has its one hash, and `base` is the folder inside it.
- **By hand,** for a pack with no plain address, such as one on itch.io: the same without `url`. Put the zip at
  `target/three-art/<id>/<archive>`; `--fetch` says so while it is missing.

Read the license text, then record its name and SHA-256 under `license`, and add the creator to
[NOTICES.md](../../screen/threestatic/kits/NOTICES.md). `scale` is metres for one unit of the pack. Leave it out for a
pack whose files need different ones, and give each piece its own: the hexagon pack is drawn for a map, where a barrel
is as high as a door.

## Write a role table

A pack colors its meshes from one image of gradient cells. Its table gives each cell a palette role and says which shade
each color of the gradient becomes. The build stops at a cell or a color the table lacks. Always look at the sheets of
`--sheet` after a change; in the `-back` sheet, magenta shows a face seen from behind.

`islands` are rules for the connected pieces of a mesh that need other roles than their cells say: a rule matches by
`has` (a cell it uses), `only` (its one cell), `triangles` and `box`, and then has a `recolor` or a `drop`. A `recolor`
with `within`, a box, holds only for the triangles in that box, such as the hand of an arm.

## Write a piece

| Word | Means |
| --- | --- |
| `class` | `figure`, `figure-far` or `prop`: its triangle limit, 6,000, 1,500 or 500 |
| `why` | The reason a piece may be over its limit |
| `scale` | Metres for one unit, in place of the pack's. Look at a piece beside a person of 1.7 m |
| `turn` | Degrees about y. The front faces +z |
| `recolor` | Another role for a cell in this piece, with a shift of shade if wanted: `"3,0": "iron+1"` |
| `islands` | Rules of its own, tried before the table's |
| `parts` | The files it is put together from, each with `at`, `turn` and `scale`, in the pack's units |

A piece stands on the ground at the middle of its footprint.

A kit with `figures` has one skeleton (`rig`), its `clips`, and bodies made for that skeleton. A clip from another pack
is `{ "source": ..., "file": ..., "clip": ... }`, and its joints must have the same names.
`top` presses a figure's hair down to a height in metres, so that the hats of `js/pure/figures.mjs` fit over it.
