// The published help articles that may answer what a visitor asks Grok (script/Help.js), and the way to Support: the source of
// OutsideServices.ask#Question (docs/ai/Outside-Answers.md of mr-moqui). It runs as the visitor, and Mantle says what is theirs to read, as on the
// pages of the public site: articles for everybody, and those for customers where they act for one. It is asked twice, for the list and for each article.
//
// - An article is found by its title alone, in Latin letters. A folder's name finds none.
// - Nothing of the question, and no title, is in an error or in the log.

// hemp: mr-three:outline/HouseRoom#ehelp
const {probe} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {plain} = ec.resource.script("component://mr-mantle/service/mantle/request/Knowledge.js"),
    {mayVisit} = ec.resource.script("component://mr-three/script/Entry.js"),
    {AT} = ec.resource.script("component://mr-three/script/Help.js"),
    {countersOf} = ec.resource.script("component://mr-three/script/Room.js"),
    town = ec.resource.script("component://mr-three/script/Town.js")

const WORDS = 8,
    ARTICLES = 3,
    LONGEST = 3000
/** Words that find nothing: those of Mantle's search (stopWords of its Knowledge.js), and what is said in any question to a help counter. */
const PLAIN_WORDS = new Set(
    (
        "the and for with that this from have has had not are was were you your our can cant does doesnt dont how what when why who where wont will " +
        "into out about after before help support please need want question article"
    ).split(" ")
)
/** The words of a text, in small letters and without accents. */
const wordsOf = text => [
    ...new Set(
        String(text || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .split(/[^a-z0-9]+/)
            .filter(word => word.length >= 3 && !PLAIN_WORDS.has(word))
    )
]
/** The words an article is looked for by: the longest, which say most. */
const askedOf = question =>
    wordsOf(question)
        .sort((a, b) => b.length - a.length)
        .slice(0, WORDS)
/** Whether two words are the same but for an ending: refund, refunds. */
const isLike = (one, other) => {
    const [short, long] = one.length < other.length ? [one, other] : [other, one]
    return short === long || (short.length >= 4 && long.startsWith(short))
}
const isOf = (title, asked) => wordsOf(title).some(word => asked.some(one => isLike(word, one)))

/** What a customer's service of Mantle answers, or null where it refuses or fails: an error of its own would be one of the question. */
function read(name, input) {
    try {
        return probe(name, {input}).result || null
    } catch (error) {
        ec.logger.warn(`Help for a visitor: ${name} gave nothing (${error.moquiErrorKind || "failed"})`)
        return null
    }
}
const cut = text => {
    const letters = Array.from(text)
    return letters.length > LONGEST ? letters.slice(0, LONGEST).join("") + " (cut)" : text
}
/** An article as it is published, as text, or null for one without a text or a page of the site. */
function articleOf(siteId, {wikiPageId}) {
    const {title, body, url} = read("mantle.request.KnowledgeServices.get#CustomerArticle", {siteId, wikiPageId})?.article || {},
        text = plain(body)
    return url && text ? {id: wikiPageId, title, text: cut(text), url} : null
}
/** The page of the counter where they are asked, as the way to somebody who can decide. */
function supportOf() {
    const {app} = town.layout().houses.find(({id}) => id === AT.house),
        {characters, counters} = town.room(AT.house).json,
        {station} = characters.find(({id}) => id === AT.character)
    return countersOf(
        app,
        counters.filter(one => one.station === station)
    ).map(({label, url}) => ({id: "support", title: label, url}))
}

/** find#HelpSources: the articles for a question, the best first, and the way to Support. */
function find({question}) {
    if (!mayVisit()) {
        const refusal = new Error("This account may not ask at the help counter")
        refusal.moquiErrorKind = "Unauthorized"
        throw refusal
    }
    const siteId = ec.factory.getConfValue("three@pass-site"),
        // none where no site is named, or it is not published or has no Support
        links = supportOf(),
        asked = askedOf(question)
    if (!links.length || !asked.length) return {articles: [], links}
    // Mantle looks for a word anywhere in a page's path: without its plural s it finds both
    const query = asked.map(word => (word.length > 4 ? word.replace(/s$/, "") : word)).join(" "),
        found = read("mantle.request.SupportCaseServices.get#SupportHome", {siteId, query})
    return {
        articles: Array.from(found?.articleList || [])
            .filter(({title}) => isOf(title, asked))
            .slice(0, ARTICLES)
            .map(one => articleOf(siteId, one))
            .filter(Boolean),
        links
    }
}

;({find})
