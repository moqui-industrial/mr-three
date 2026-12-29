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
// Which addresses a mod and a theme pack may name: those of this site alone. A module of another would run as this one, and a link of a mod is held to
// what every link of the town is: a path under the apps.

/** The address of a file of this site that ends as it is to. Throws for any other. */
export function fileAddress(address, ending = ".mjs") {
    const url = new URL(String(address), location.origin)
    if (url.origin !== location.origin || !url.pathname.endsWith(ending))
        throw new Error(`${address} is no ${ending} of this site`)
    return url.pathname + url.search
}

/** The path of a page under the apps, "exampleYard/Example": of plain names, so that it leads nowhere else. Throws for any other. */
export function pagePath(path) {
    const text = String(path).replace(/^\/+(q?apps\/)?/, match => (match.startsWith("//") ? match : ""))
    if (!/^\w[\w-]*(\/[\w-][\w.-]*)*$/.test(text) || text.includes("..")) throw new Error(`${path} is no page of the apps`)
    return text
}
