// A live question to Hai Ikthiss (mod/cast/hai-ikthiss): they answer from the screens of their brief and change nothing. The answer is read by a person:
// no check here says whether it is good.
//   moqui test mr-three --agents --spec hai-ikthiss --llm-profile claude-sonnet
agentSpec({
    agent: "three-hai-ikthiss",
    surface: "drawer",
    user: "john.doe",
    tasks: [
        {
            name: "where a matter is discussed",
            start: {path: "/apps/village/Directory", parameters: {}},
            say: "Where is this discussed: the shared team calendar",
            expect: {
                called: [{tool: "screen"}],
                noWrite: true,
                noInvented: true,
                maxToolCalls: 8
            }
        }
    ]
})
