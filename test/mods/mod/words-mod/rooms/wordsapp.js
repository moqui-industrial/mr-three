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
// What the readings of an app are called that only the specs know (service/ironstone/three/RoomSources.js has the shape).
const sources = {"wordsapp.room.open": {screen: "wordsApp/Work", readings: [{key: "open", kind: "stack"}]}}
const words = {open: ["On the bench", "Nothing is open", "1 piece is open", "${count} pieces are open"]}

;({sources, words})
