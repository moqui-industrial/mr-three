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
// The browser takes the graphics away now and then, as when a laptop slept, and gives them back. Twice in a short time it does so again and again, and
// what is drawn gives way to what says the same in words; twice in a day it does not.

/** Two losses within so many milliseconds are more than one that happens. */
export const TOGETHER = 120000

export class Losses {
    /** One more: whether it came soon after the last. By the clock, since the time of a page stands still while the device sleeps. */
    isAgain(now = Date.now()) {
        const {at = -Infinity} = this
        this.at = now
        return now - at < TOGETHER
    }
}
