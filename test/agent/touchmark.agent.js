// A live question to Touchmark (mod/cast/touchmark): they answer from the screens of their brief and change nothing. The answer is read by a person:
// no check here says whether it is good.
//   moqui test mr-three --agents --spec touchmark --llm-profile claude-sonnet
agentSpec({
    agent: "three-touchmark",
    surface: "drawer",
    user: "john.doe",
    tasks: [
        {
            name: "my reviews",
            start: {path: "/apps/village/Room", parameters: {house: "proofyard"}},
            say: "What waits for my review?",
            expect: {
                called: [{tool: "screen"}],
                noWrite: true,
                noInvented: true,
                maxToolCalls: 8
            }
        }
    ]
})
