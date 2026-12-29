// A live question to the Survey Glass (mod/cast/survey-glass): they answer from the screens of their brief and change nothing. The answer is read by a person:
// no check here says whether it is good.
//   moqui test mr-three --agents --spec survey-glass --llm-profile claude-sonnet
agentSpec({
    agent: "three-survey-glass",
    surface: "drawer",
    user: "john.doe",
    tasks: [
        {
            name: "what waits",
            start: {path: "/apps/village/Room", parameters: {house: "survey"}},
            say: "What needs attention, and in which app?",
            expect: {
                called: [{tool: "screen"}],
                noWrite: true,
                noInvented: true,
                maxToolCalls: 8
            }
        }
    ]
})
