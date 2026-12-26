// The village engine's own rules, in a page of its own: no server and no shell (the test browser draws in software).
spec({server: false, timeout: 60})

const AT = "/files/component/mr-three/screen/threestatic/js/pure/"
function inPage(body, args) {
    const page = browser.newPage()
    page.setContent("<!doctype html><html><body></body></html>")
    return page.evaluate(body, Object.assign({at: AT}, args))
}

feature("the camera sees the person past a building: closer in when there is room, else over the roof", {
    when() {
        return inPage(async ({at}) => {
            const {clearView, clearPart, cameraOf} = await import(at + "camera.mjs")
            const box = {min: [-4, 0, 9], max: [4, 8, 17]},
                view = {target: [0, 0, 0], distance: 14, yaw: 0}
            const sees = from => {
                const {position, look} = cameraOf({...from, ...clearView(from, [box])})
                return clearPart(look, position, [box]) === 1
            }
            const near = {...view, target: [0, 0, 5]}
            return {
                free: clearView(view, []),
                behind: clearView({...view, yaw: Math.PI}, [box]),
                room: clearView(view, [box]),
                over: clearView(near, [box]),
                sees: [sees(view), sees(near)]
            }
        })
    },
    then({free, behind, room, over, sees}) {
        assert.deepEqual(behind, free, "a building behind the person changes nothing")
        assert.ok(room.distance < free.distance && room.distance >= 6 && room.pitch === free.pitch)
        assert.ok(over.pitch > free.pitch && over.distance === free.distance)
        assert.deepEqual(sees, [true, true])
    }
})

feature("arriving at a door turns the view to its front the short way round", {
    expect() {
        const [same, back, far] = inPage(async ({at}) => {
            const {facing} = await import(at + "camera.mjs")
            return [facing(Math.PI, 3 * Math.PI), facing(0, Math.PI / 4), facing(Math.PI, -2)]
        })
        assert.ok(Math.abs(same - 3 * Math.PI) < 1e-9)
        assert.ok(Math.abs(back) < 1e-9)
        assert.ok(Math.abs(far + Math.PI) < 1e-9)
    }
})

feature("the test browser has WebGL 2, so what the engine draws can be checked", {
    expect() {
        assert.equal(
            inPage(async () => !!document.createElement("canvas").getContext("webgl2")),
            true
        )
    }
})
