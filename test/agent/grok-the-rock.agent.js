// A live question to Grok (mod/cast/grok-the-rock): they answer from the screens of their brief and change nothing. The answer is read by a person:
// no check here says whether it is good.
//   moqui test mr-three --agents --spec grok-the-rock --llm-profile claude-sonnet
agentSpec({
    agent: "three-grok-the-rock",
    surface: "drawer",
    user: "john.doe",
    tasks: [
        {
            name: "cases that need a reply",
            start: {path: "/apps/village/Room", parameters: {house: "mending"}},
            say: "Which cases need a response?",
            expect: {
                called: [{tool: "screen"}],
                noWrite: true,
                noInvented: true,
                maxToolCalls: 8
            }
        }
    ]
})
