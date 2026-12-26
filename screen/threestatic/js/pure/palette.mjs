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
// The one palette every piece of scenery and every figure is colored from: a grid of roles (columns) and shades (rows).
// Geometry holds only a texture coordinate that points at a cell, so kit pieces and code-built houses share one material
// and a theme recolors the town by changing kits/palette.json (impl-initial C6). No three.js here: this runs in Node too.

/** Columns of the grid. Fixed, so a coordinate stays right when a role is added. */
export const COLUMNS = 32
/** Rows of the grid: 0 is the darkest, BASE_SHADE the role's own color, SHADES - 1 the lightest. */
export const SHADES = 8
export const BASE_SHADE = 4

/** The roles in column order. A new role goes at the end; none is moved or removed while a kit uses it. */
export const ROLES = [
    "ironstone",
    "limewash",
    "oak",
    "oakDark",
    "riverGreen",
    "ink",
    "roofOchre",
    "roofSlate",
    "stone",
    "road",
    "grass",
    "leaf",
    "leafDark",
    "bark",
    "water",
    "foam",
    "doorBlue",
    "brass",
    "iron",
    "glass",
    "skinLight",
    "skinMid",
    "skinDark",
    "hairDark",
    "hairLight",
    "clothRed",
    "clothBlue",
    "clothGreen",
    "straw",
    "paper",
    "charcoal",
    "ochre"
]
const COLUMN = new Map(ROLES.map((role, column) => [role, column]))

/** The texture coordinate [u, v] of a role's shade, at the middle of its cell. v runs up from shade 0. */
export function uvOf(role, shade = BASE_SHADE) {
    const column = COLUMN.get(role)
    if (column === undefined) throw new Error(`palette has no role ${role}`)
    const row = Math.max(0, Math.min(SHADES - 1, Math.round(shade)))
    return [(column + 0.5) / COLUMNS, (row + 0.5) / SHADES]
}

const channel = (hex, at) => parseInt(hex.slice(at, at + 2), 16)
/** #RRGGBB to [r, g, b], 0 to 255. */
export function rgbOf(hex) {
    if (!/^#[0-9a-f]{6}$/i.test(hex || "")) throw new Error(`not a #RRGGBB color: ${hex}`)
    return [channel(hex, 1), channel(hex, 3), channel(hex, 5)]
}

/** One shade of a color: below BASE_SHADE toward a warm dark, above it toward a warm light. */
export function shadeOf(rgb, shade) {
    const step = shade - BASE_SHADE
    const target = step < 0 ? [38, 28, 34] : [255, 248, 230]
    const amount = Math.abs(step) * (step < 0 ? 0.13 : 0.12)
    return rgb.map((value, at) => Math.round(value + (target[at] - value) * amount))
}

/** The grid as RGBA bytes, row 0 first, from the roles of palette.json. A role the file lacks is magenta, so it shows. */
export function paletteBytes(roles) {
    const bytes = new Uint8Array(COLUMNS * SHADES * 4)
    ROLES.forEach((role, column) => {
        const rgb = roles[role] ? rgbOf(roles[role]) : [255, 0, 255]
        for (let row = 0; row < SHADES; row++) {
            const at = (row * COLUMNS + column) * 4
            bytes.set([...shadeOf(rgb, row), 255], at)
        }
    })
    return bytes
}
