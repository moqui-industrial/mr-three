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
// What everything drawn here is made of: one palette, one material over it, and geometry from the arrays of js/pure. The town
// and the viewers each have a renderer of their own and share these.
import {THREE} from "./kit.mjs"
import {COLUMNS, SHADES, glowBytes, paletteBytes} from "./pure/palette.mjs"

const PALETTE = "/threestatic/kits/palette.json"

// The palette's colors by role, asked for once; a failure is not kept.
let palette = null
export function paletteRoles() {
    return (
        palette ||
        (palette = fetch(PALETTE, {cache: "no-cache", credentials: "same-origin"})
            .then(async answer => {
                if (!answer.ok) throw new Error("HTTP " + answer.status + " for the palette")
                return (await answer.json()).roles
            })
            .catch(err => {
                palette = null
                throw err
            }))
    )
}

export const paletteTexture = roles => gridTexture(paletteBytes(roles))
/** What gives light in the evening, for the same coordinates. */
export const glowTexture = () => gridTexture(glowBytes())

function gridTexture(bytes) {
    const texture = new THREE.DataTexture(bytes, COLUMNS, SHADES, THREE.RGBAFormat, THREE.UnsignedByteType)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.magFilter = texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
}

/** The arrays a builder returns, as a geometry. What is not lit has `colors` (red, green, blue and how solid it is) and no more. */
export function geometryOf(arrays) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(arrays.positions, 3))
    if (arrays.normals) geometry.setAttribute("normal", new THREE.BufferAttribute(arrays.normals, 3))
    if (arrays.uvs) geometry.setAttribute("uv", new THREE.BufferAttribute(arrays.uvs, 2))
    if (arrays.colors) geometry.setAttribute("color", new THREE.BufferAttribute(arrays.colors, 4))
    geometry.setIndex(new THREE.BufferAttribute(arrays.indices, 1))
    return geometry
}
