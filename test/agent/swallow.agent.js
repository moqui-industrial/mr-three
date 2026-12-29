// A live question to the Brass Swallow (mod/cast/swallow): they answer from the screens of their brief and change nothing. The answer is read by a person:
// no check here says whether it is good.
//   moqui test mr-three --agents --spec swallow --llm-profile claude-sonnet
agentSpec({
    agent: "three-swallow",
    surface: "drawer",
    user: "john.doe",
    tasks: [
        {
            name: "where a supplier bill goes",
            start: {path: "/apps/village/Directory", parameters: {}},
            say: "Where do I take a supplier bill?",
            expect: {
                called: [{tool: "screen"}],
                noWrite: true,
                noInvented: true,
                maxToolCalls: 8,
                answer: /payables/i
            }
        }
    ]
})
