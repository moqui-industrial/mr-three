// A live question to Counterfoil (mod/cast/counterfoil): they answer from the screens of their brief and change nothing. The answer is read by a person:
// no check here says whether it is good.
//   moqui test mr-three --agents --spec counterfoil --llm-profile claude-sonnet
agentSpec({
    agent: "three-counterfoil",
    surface: "drawer",
    user: "john.doe",
    tasks: [
        {
            name: "overdue invoices",
            start: {path: "/apps/village/Room", parameters: {house: "counting"}},
            say: "Which invoices are overdue?",
            // their brief has them ask where none is chosen
            answers: ["Biziwork Retail & Wholesale"],
            expect: {
                called: [{tool: "screen"}],
                noWrite: true,
                noInvented: true,
                maxToolCalls: 8
            }
        }
    ]
})
