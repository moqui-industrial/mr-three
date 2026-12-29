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
// A script of a mod that can be run, and fails as it says what it read. The source is that of the Example yard, as a source is of a screen.
const sources = {"exampleyard.room.open": {screen: "exampleYard/Work", readings: [{key: "open", kind: "stack"}]}}
const none = () => {
    throw new Error("nothing is said here")
}

;({sources, words: {open: ["On the bench", none]}})
