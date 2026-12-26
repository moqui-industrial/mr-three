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
// The one door to three.js: every drawing module takes THREE from here, and nothing else imports it. three.json is asked for
// again on each load and names the build's files, whose names change with their content.
const LIBS = "/threestatic/libs/"
const NAME = /^[\w.-]+\.min\.js$/

const answer = await fetch(LIBS + "three.json", {cache: "no-cache", credentials: "same-origin"})
if (!answer.ok) throw new Error("HTTP " + answer.status + " for " + LIBS + "three.json")
const files = await answer.json()
if (!NAME.test(files.main || "") || !NAME.test(files.models || ""))
    throw new Error(LIBS + "three.json does not name the build's files")

export const THREE = await import(LIBS + files.main)

// What reads a model, loaded with the first one: {GLTFLoader, MeshoptDecoder, cloneSkinned}. A failure is not kept.
let reading = null
export function models() {
    return (
        reading ||
        (reading = import(LIBS + files.models).catch(err => {
            reading = null
            throw err
        }))
    )
}
