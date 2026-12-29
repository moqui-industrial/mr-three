// What a visitor from outside asks Grok at the help counter, and the words that go with it: on his card in the town, in the room as text, and in the
// terminal. The framework counts the question, finds the articles by service/ironstone/three/VisitorHelp.js, asks the model and checks what it says
// (docs/ai/Outside-Answers.md of mr-moqui). Who may ask is its to say as well. It is off as shipped, and then nothing here says that there could be one.

// hemp: mr-three:outline/HouseRoom#ehelp
const town = ec.resource.script("component://mr-three/script/Town.js"),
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

/** Asks. shownHost is the host in the notice that the user saw. Answers {state, text, answer, links: [{title, url}], host}, as ask#Question does, with what is
 *  said of the state; null where they may not ask, and the errors are its own. */
function ask({question, shownHost}) {
    const out = ec.service
        .sync()
        .name(ASK)
        .parameters({question: question || "", shownHost: shownHost || ""})
        .call()
    if (ec.message.hasError() || !out?.state) return null
    const {state, answer, links, host} = out
    return {
        ...{state, text: words.say(SAID[state] ?? SAID.unavailable, town.WORLD), answer: answer || "", host: host || ""},
        links: Array.from(links || [], ({title, url}) => ({title, url}))
    }
}

// ----- On a page that is loaded again -----

const ANSWER = "villageAnswer"
/** Asks from the form of a page: what came of it waits in the session for the next time the page is shown, and nowhere else. */
function askOnPage({question, shownHost}) {
    const told = ask({question, shownHost})
    if (!told) return
    const again = ENDED.includes(told.state) ? "" : String(question || "").slice(0, LONGEST)
    ec.web.sessionAttributes[ANSWER] = JSON.stringify({...told, question: again, userId: ec.user.userId})
}
/** What waits, which is shown once: ask's answer with the question where it is to be asked again; or null. */
function taken() {
    const session = ec.web?.sessionAttributes,
        kept = session?.get(ANSWER)
    if (!kept) return null
    session.remove(ANSWER)
    const told = JSON.parse(kept)
    return told.userId === ec.user.userId ? told : null
}

;({AT, isAt, offer, ask, askOnPage, taken})
