// A live question to Tallystick (mod/cast/tallystick): they answer from the screens of their brief and change nothing. The answer is read by a person:
// no check here says whether it is good.
//   moqui test mr-three --agents --spec tallystick --llm-profile claude-sonnet
agentSpec({
    agent: "three-tallystick",
    surface: "drawer",
    user: "john.doe",
    tasks: [
        {
            name: "late receipts",
            start: {path: "/apps/village/Room", parameters: {house: "barn"}},
            say: "Which receipts are late?",
            // their brief has them ask where none is chosen
            answers: ["Biziwork Retail Warehouse (ZIRET_WH)"],
            expect: {
                called: [{tool: "screen"}],
                noWrite: true,
                noInvented: true,
                maxToolCalls: 8
            }
        }
    ]
})
