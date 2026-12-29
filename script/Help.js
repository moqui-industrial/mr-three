// What a visitor from outside asks Grok at the help counter, and the words that go with it: on his card in the town, in the room as text, and in the
// terminal. The framework counts the question, finds the articles by service/ironstone/three/VisitorHelp.js, asks the model and checks what it says
// (docs/ai/Outside-Answers.md of mr-moqui). Who may ask is its to say as well. It is off as shipped, and then nothing here says that there could be one.

// hemp: mr-three:outline/HouseRoom#ehelp
const {nowMillis} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    town = ec.resource.script("component://mr-three/script/Town.js"),
    words = ec.resource.script("component://mr-three/script/Words.js")
const ASK = "org.moqui.agent.OutsideServices.ask#Question",
    /** Who answers a visitor, and where they stand. */
    AT = {house: "mending", character: "grok"},
    /** For how many days the framework keeps a question and its answer. It is no setting there either. */
    DAYS = 14,
    /** The most characters of a question. */
    LONGEST = 300
const setting = name => String(ec.factory.getConfValue(`llm-facade/outside-answers@${name}`) || "").trim()

/** What is said of how a question ended; an answer speaks for itself. */
const SAID = {
    answered: "",
    notFound: "I found no article that answers this. Support can help.",
    noArticle: "I found no article that answers this. Support can help.",
    invalid: "Write a question of at most 300 characters.",
    notice: "Where questions are sent has changed. Read the notice, then ask again.",
    tooMany: "You have asked a lot of questions just now. Try again later.",
    busy: "Many people are asking just now. Try again in a minute.",
    unavailable: "Grok cannot answer now. The links here still work."
}
/** How a question ends that need not be written again. */
const ENDED = ["answered", "notFound", "noArticle"]

const isAt = (house, character) => house === AT.house && character === AT.character

/** The host outside this organization that questions are sent to, as ask#Question names it, or "". */
const hostOf = origin =>
    origin
        .toLowerCase()
        .replace(/^https:\/\//, "")
        .replace(/\/$/, "")
        .replace(/:443$/, "")
/** What the user is told before they ask, {days, host}, or null where they cannot. Whether a model is there is not looked up: with none the question
 *  ends as unavailable, and the server's log says why. */
const offer = () =>
    setting("enabled") === "true" && ec.user.hasPermission("AgentAskOutside")
        ? {days: DAYS, host: hostOf(setting("remote-origin"))}
        : null

/** The pages of the counter where they are asked, the way to somebody who can decide: [{title, url}], none where the site has none. */
function ways() {
    // Room.js reads this file
    const {countersOf} = ec.resource.script("component://mr-three/script/Room.js"),
        {app} = town.layout().houses.find(({id}) => id === AT.house),
        {characters, counters} = town.room(AT.house).json,
        {station} = characters.find(({id}) => id === AT.character)
    return countersOf(
        app,
        counters.filter(one => one.station === station)
    ).map(({label, url}) => ({title: label, url}))
}

/** Asks. shownHost is the host in the notice that the user saw. Answers {state, text, answer, articles, links, host}, as ask#Question does, with what is said of
 *  the state, and with the articles apart from the other links, each [{title, url}]; null where they may not ask, and the errors are its own. */
function ask({question, shownHost}) {
    const out = ec.service
        .sync()
        .name(ASK)
        .parameters({question: question || "", shownHost: shownHost || ""})
        .call()
    if (ec.message.hasError() || !out?.state) return null
    const {state, answer, host} = out,
        links = Array.from(out.links || [], ({title, url}) => ({title, url})),
        others = links.length ? ways().map(({url}) => url) : []
    return {
        ...{state, text: words.say(SAID[state] ?? SAID.unavailable, town.WORLD), answer: answer || "", host: host || ""},
        articles: links.filter(({url}) => !others.includes(url)),
        links: links.filter(({url}) => others.includes(url))
    }
}

// ----- On a page that is loaded again -----

const ANSWER = "villageAnswer",
    /** For how long an answer waits to be shown, in milliseconds: the page is loaded at once, and who comes back later is not told of it. */
    WAITS = 5 * 60 * 1000
/** Asks from the form of a page: what came of it waits in the session for the next time the page is shown. The row of the session has it until then. */
function askOnPage({question, shownHost}) {
    const told = ask({question, shownHost})
    if (!told) return
    const again = ENDED.includes(told.state) ? "" : String(question || "").slice(0, LONGEST)
    ec.web.sessionAttributes[ANSWER] = JSON.stringify({...told, question: again, userId: ec.user.userId, at: nowMillis()})
}
/** What waits, which is shown once, to who asked and not long after: ask's answer with the question where it is to be asked again; or null. */
function taken() {
    const session = ec.web?.sessionAttributes,
        kept = session?.get(ANSWER)
    if (!kept) return null
    session.remove(ANSWER)
    const told = JSON.parse(kept)
    return told.userId === ec.user.userId && nowMillis() - told.at < WAITS ? told : null
}

;({ways, isAt, offer, ask, askOnPage, taken})
