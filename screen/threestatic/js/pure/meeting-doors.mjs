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
// The meeting doors of the town: where one stands at a house whose door a chat room meets behind, what it looks like, and what is said of it. A door
// says as much as the server did (script/Meetings.js doors): which meeting it is, and whether it goes on, to who may join it, and to anybody else that
// there is a meeting room. It looks shut to them whatever goes on behind it. No page and no engine here.
// hemp: mr-three:outline/MeetingRooms#edoor
import {reachFrom} from "./layout.mjs"
import {nearestFree} from "./walk.mjs"

/** Its width and depth and how far before it one stands, in metres; how near one is at it. */
const SIZE = [1.3, 0.5],
    BEFORE = 1.1
export const AT_DOOR = 1.3
/** The least between where one stands at it and at the door of its house, so that each has its prompt. */
const APART = 1.5

/** The doors as things of the street: {id, kind, house, at, turn, out, size, goal, names, ...what is said of it}. Each is at the front of its house, beside
 *  the way in, where one can walk up to it; where a front has no room for it, before its corner. */
export function placeDoors(town, grid, doors, t = text => text) {
    const reach = reachFrom(grid, town.anchors.find(({id}) => id === "gate").at),
        isFree = at => {
            const [column, row] = grid.cellOf(at)
            return grid.isFree(column, row) && reach[row * grid.columns + column] >= 0
        }
    return doors
        .map(door => {
            const house = town.houseOf(door.house)
            if (!house) return null
            const {doorAt, out, step} = house,
                [sin, cos] = [Math.sin(out), Math.cos(out)],
                spotOf = (side, far) => [doorAt[0] + sin * far + cos * side, doorAt[1] + cos * far - sin * side],
                sides = [2.2, 2.7, 3.2, 3.8, 4.5, 5.3, 6.2, 7.2].flatMap(side => [side, -side])
            for (const far of [0.95, 1.4, 2.2])
                for (const side of sides) {
                    const at = spotOf(side, far),
                        goal = spotOf(side, far + SIZE[1] / 2 + BEFORE)
                    // nothing else stands there, and one can stand before the whole width of it
                    const isOpen = [-0.5, 0, 0.5].every(by => isFree(spotOf(side + by, far + SIZE[1] / 2 + BEFORE)))
                    if (!isOpen || isTaken(town, at) || Math.hypot(goal[0] - step[0], goal[1] - step[1]) < APART) continue
                    return {...describe(door, t), at, goal, turn: out, out, size: SIZE}
                }
            // nowhere at its front: where one can stand nearest to it
            const goal = nearestFree(grid, spotOf(2.2, 1.6))
            return {...describe(door, t), at: [goal[0] - sin * BEFORE, goal[1] - cos * BEFORE], goal, turn: out, out, size: SIZE}
        })
        .filter(Boolean)
}
const isTaken = ({objects = []}, [x, z]) =>
    objects.some(({at, size, kind}) => kind !== KIND && Math.abs(at[0] - x) < size[0] / 2 + 0.7 && Math.abs(at[1] - z) < size[1] / 2 + 0.7) // prettier-ignore
export const KIND = "meeting-door"

/** What is said of a door, and nothing that the server did not say. */
export function describe({house, chatRoomId = "", callSessionId = null, inCount = 0, title = ""}, t = text => text) {
    const isTheirs = !!chatRoomId,
        text = !isTheirs ? "" : !callSessionId ? t("Free") : inCount === 1 ? t("In session, 1 inside") : t("In session, {count} inside", {count: inCount}) // prettier-ignore
    return {
        ...{
            id: `meeting-${house}`,
            kind: KIND,
            house,
            isTheirs,
            chatRoomId,
            isOn: isTheirs && !!callSessionId,
            title: isTheirs ? title : "",
            text
        },
        names: isTheirs ? [title, text] : [t("Meeting room")]
    }
}

/** A door in its own narrow porch, about the middle of its foot, its front to +z: shut, with a dark lamp, or ajar with a light behind it. */
export function drawDoor(mesh, {isOn = false} = {}) {
    const wood = ["oakDark", 4.4]
    // back to the wall of the house, over its bed of flowers
    for (const side of [-1, 1]) mesh.box(side * 0.58, 0, -0.35, 0.14, 2.3, 1.14, wood)
    mesh.box(0, 2.3, -0.33, 1.44, 0.14, 1.22, wood)
    mesh.gable(0, 2.44, -0.3, 1.6, 0.42, 1.36, ["roofSlate", 4.6], {ends: wood})
    mesh.box(0, 0, 0.02, 1.3, 0.07, 0.6, ["stone", 5])
    // what is behind it: light, or the shut leaf alone
    mesh.panel(-0.51, 0.51, 0.07, 2.3, -0.1, isOn ? ["straw", 7] : ["charcoal", 3])
    mesh.group(() => {
        mesh.translate(-0.5, 0.07, 0.06)
        if (isOn) mesh.rotateY(-0.7)
        mesh.box(0.5, 0, 0, 0.98, 2.2, 0.07, ["doorBlue", 4.6])
        for (const [low, high] of [[0.18, 0.95], [1.12, 2.02]]) mesh.box(0.5, low, 0.045, 0.68, high - low, 0.03, ["doorBlue", 5.4], {skip: "back"}) // prettier-ignore
        mesh.box(0.88, 1, 0.07, 0.06, 0.12, 0.06, ["brass", 5.6])
    })
    // the lamp over it
    mesh.box(0, 2.02, 0.4, 0.2, 0.26, 0.2, isOn ? ["straw", 7.6] : ["iron", 3.4])
    mesh.box(0, 2.28, 0.34, 0.26, 0.05, 0.32, ["iron", 4])
}
