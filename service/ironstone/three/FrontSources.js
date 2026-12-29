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
// What waits at the counters of a house for the person who is signed in, a customer or a supplier: numbers of their own on the public site, asked of Mantle
// and never of an app. It is a frame until the counters are built (plan/impl-cast-mods-visitors.md, 10.3): it says that there is nothing.

/** The longest a page is told to wait before it asks again. */
const LONGEST = 600

/** What waits for them at the counters of a house: {readings, refreshSeconds}. */
const read = house => ({readings: [], refreshSeconds: LONGEST})
/** The keys of what a station reads whose counter is open, before any of it is read. */
const keysAt = (house, station) => []
/** The ids of the town's own houses that have an open counter, the same for everybody. */
const workingHouses = () => new Set()
/** The page of the village that a counter's page opens in, {path, parameters}, or null where it opens in a tab of its own. */
const pageOf = (house, counter, key) => null
/** What that page shows, {title, url, isFramed}, or null where there is no such counter. */
const windowOf = (house, counter, key) => null

;({read, keysAt, workingHouses, pageOf, windowOf})
