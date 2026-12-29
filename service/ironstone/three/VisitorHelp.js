// The published help articles that may answer what a visitor asks Grok (script/Help.js), and the way to Support: the source of
// OutsideServices.ask#Question (docs/ai/Outside-Answers.md of mr-moqui). It runs as the visitor, and Mantle says what is theirs to read, as on the
// pages of the public site: articles for everybody, and those for customers where they act for one. It is asked twice, for the list and for each article.
//
// - Which articles a question finds, and in which order, is Mantle's to say too (helpSearch of its Knowledge.js): by title and text.
//   It counts for the limits of a question alone, not as a search on the Support page.
// - From a long article the part around the question's words is given.
// - Nothing of the question, and no title, is in an error or in the log.

// hemp: mr-three:outline/HouseRoom#ehelp
const {probe} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {plain} = ec.resource.script("component://mr-mantle/service/mantle/request/Knowledge.js"),
    {passage} = ec.resource.script("component://mr-mantle/service/mantle/request/ArticleSearch.js"),
    {mayVisit} = ec.resource.script("component://mr-three/script/Entry.js"),
    {ways} = ec.resource.script("component://mr-three/script/Help.js")

const ARTICLES = 3,
    LONGEST = 3000

/** What a customer's service of Mantle answers, or null where it refuses or fails: an error of its own would be one of the question. */
function read(name, input) {
    try {
        return probe(name, {input}).result || null
    } catch (error) {
        ec.logger.warn(`Help for a visitor: ${name} gave nothing (${error.moquiErrorKind || "failed"})`)
        return null
    }
}
/** An article as it is published, as text, or null for one without a text or a page of the site. */
function articleOf(siteId, question, {wikiPageId, localeLanguage}) {
    const {title, body, url} = read("mantle.request.KnowledgeServices.get#CustomerArticle", {siteId, wikiPageId})?.article || {},
        text = plain(body)
    return url && text ? {id: wikiPageId, title, text: passage(text, question, localeLanguage, LONGEST), url} : null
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
        links = ways().map(way => ({id: "support", ...way}))
    if (!links.length || !String(question || "").trim()) return {articles: [], links}
    const found = read("mantle.request.SupportCaseServices.find#HelpArticles", {siteId, query: question})
    return {
        articles: Array.from(found?.articleList || [])
            .slice(0, ARTICLES)
            .map(one => articleOf(siteId, question, one))
            .filter(Boolean),
        links
    }
}

;({find})
