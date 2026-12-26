// What the walks (client/suite.js) stand on: the demo data, with the people they sign in as. The suite names this spec for its server,
// as it has to name one, and a regression spec it named would be left out of every plain run of the component.
spec({})

feature("#name of the demo data can sign in", {
    where: [{name: "john.doe"}, {name: "warehouse.admin"}, {name: "joe.developer"}],
    expect({name}) {
        login(name)
        ec.user.username == name
    }
})
