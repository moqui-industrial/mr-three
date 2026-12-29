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
// The theme pack that the user has a world in: what it looks like, sounds like and how its houses are called. By now there is none but Millrace, which is
// built in, so nobody has another (plan/impl-cast-mods-visitors.md, P12).

/** The pack of the user as `theme` of the town, {id, data, modules}, or null for the look that is built in: data is its theme.json, and modules the
 *  addresses of its builders, {town, rooms}. */
function forUser(sri, worldId) {
    if (!worldId) throw new Error("A theme is asked for with the world it is of")
    return null
}

;({forUser})
