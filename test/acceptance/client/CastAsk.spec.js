// Asking one of the cast in the live client (plan/impl-cast-mods-visitors.md, P11 "Usable when"): from the directory and from the card at the station the
// same person comes to the same specialist, in the real drawer, with its questions, and nothing is sent; the draft they had stays. The server
// has no model, so nobody answers here: that a run ends when its agent is no longer offered, and that a screen outside its list tells it
// nothing, are the framework's own tests. With --param shots=true it saves a picture of each step.
// name: as the button has it, less a "the" of its own
const CAST = [
    ["three-counterfoil", "Counterfoil"],
    ["three-grok-the-rock", "Grok"],
    ["three-hai-ikthiss", "Hai"],
    ["three-survey-glass", "Survey"],
    ["three-swallow", "Swallow"],
    ["three-tallystick", "Tallystick"],
    ["three-touchmark", "Touchmark"]
]
spec({timeout: 60})

function open(path) {
    const page = browser.newPage({user: "john.doe", viewport: {width: 1280, height: 860}, timeout: 30})
    page.allowProblems(/userPhoto\?userId=/)
    page.goto(path)
    page.waitFor(() => document.querySelector(".m-three-ask-one button") && window.moqui.assist?.state?.available)
    return page
}
function shot(page, name) {
    if (params.shots) page.screenshot(name)
}
/** What the drawer has after a press of the button of that name. */
function ask(page, name) {
    page.evaluate(
        name => [...document.querySelectorAll(".m-three-ask-one button")].find(one => one.innerText.includes(name)).click(),
        name
    )
    page.waitFor(() => window.moqui.assist.state.open)
    return page.evaluate(() => {
        const {state} = window.moqui.assist
        return {
            agent: state.agentId,
            draft: state.draft,
            sent: state.convo.items.length,
            // told with the first question
            place: state.convo.conversationId || null,
            questions: (state.bootstrap.agents.find(({agentId}) => agentId === state.agentId)?.prompts || []).length
        }
    })
}

feature("each of the seven is asked from the directory, in the real drawer, and nothing is sent", {
    when() {
        const page = open("/qapps/village/Directory"),
            names = page.evaluate(() =>
                [...document.querySelectorAll(".m-three-ask-one button")].map(one => one.innerText.trim())
            )
        const asked = CAST.map(([agentId, name]) => {
            const found = ask(page, name)
            page.evaluate(() => (window.moqui.assist.state.draft = "half a question"))
            return [agentId, found]
        })
        shot(page, "directory")
        const turns = page.evaluate(
            () => performance.getEntriesByType("resource").filter(({name}) => /assist\/.*turn/i.test(name)).length
        )
        return {names, asked, turns}
    },
    then({names, asked, turns}) {
        names.length === 7
        asked.forEach(([agentId, found], at) =>
            assert.deepEqual([agentId, found.agent, found.draft, found.sent], [agentId, agentId, at ? "half a question" : "", 0])
        )
        turns === 0
    }
})

feature("at the station the same specialist is asked as from the directory, and the general picker names none of them", {
    when() {
        const page = open("/qapps/village/Room?house=barn"),
            {agent} = ask(page, "Tallystick")
        shot(page, "barn")
        const listed = page.evaluate(() =>
            window.moqui.assist.state.bootstrap.agents.filter(one => one.listed !== false).map(({agentId}) => agentId)
        )
        return {agent, listed}
    },
    then({agent, listed}) {
        agent === "three-tallystick"
        listed.length > 0
        !listed.some(id => id.startsWith("three-"))
    }
})
