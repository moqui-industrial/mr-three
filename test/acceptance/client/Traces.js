// What of those of WalkPeople who meet is in the database, the server's log and spans in it included, for the specs that see whether being in a place leaves
// anything (TwoPeople, TwoVoices): new Function("rowsOf", files.read("test/acceptance/client/Traces.js"))(rowsOf), where rowsOf(sqlText) runs a
// statement. The statements are kept too, so what they look for is in halves.
const isPerson = "each::text ~ ('THREE_' || 'NEW_(WALKER|PORTER|HIRE)|new[.]' || '(walker|porter|hire)')",
    /** What is counted in a table: `place`, rows with a place as the rooms name it; `where`, rows of one of them with a place as a value of its
     *  own or as the room of the town's address; `person`, rows of one of them. */
    looks = [
        "each::text ~ ('three' || '/(str' || 'eet|coun' || 'ting)')",
        `${isPerson} AND each::text ~ ('(^|room=|[^[:alnum:]=/.-])(str' || 'eet|coun' || 'ting)($|[^[:alnum:]=/.-])')`,
        isPerson
    ],
    halved = text => `'${text.slice(0, text.length / 2)}' || '${text.slice(text.length / 2)}'`,
    countsOf = looks => looks.map(look => `count(*) FILTER (WHERE ${look})`)
/** The counts of each table that has any; words: more to look for, all in one count after the others. */
function traces(words = []) {
    const tables = rowsOf(`SELECT quote_ident(table_schema) || '.' || quote_ident(table_name) FROM information_schema.tables
            WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema')`).flat(),
        counts = countsOf([...looks, ...(words.length ? [`each::text ~ (${words.map(halved).join(" || '|' || ")})`] : [])]),
        all = {}
    for (let at = 0; at < tables.length; at += 100)
        for (const [name, ...found] of rowsOf(
            tables
                .slice(at, at + 100)
                .map(name => `SELECT '${name}', ${counts} FROM ${name} each`)
                .join(" UNION ALL ")
        ))
            if (found.some(Number)) all[name] = found.map(Number)
    return all
}
/** What a search finds in three made-up rows that each hold something: [1, 2, 2], or it would find nothing anywhere. */
const control = userId =>
    rowsOf(`SELECT ${countsOf(looks)} FROM (VALUES ('three' || '/street', 1), ('${userId} coun' || 'ting', 2), ('${userId} Town?room=coun' || 'ting', 3)) each`)[0].map(Number) // prettier-ignore
/** The tables with rows of theirs that are of their signing in, their pages and what they chose, of the right that was taken away and of this search. */
const OF_USE = [
    "public.database_audit",
    "public.entity_audit_log",
    "public.http_session",
    "public.notification_message",
    "public.notification_message_user",
    "public.secret_access_log",
    "public.user_login_history",
    "public.user_preference",
    "public.visit",
    "search.otel_logs",
    "search.otel_spans"
]
/** What is there at the end and was not before: {place, where, grown, words}, the tables with each; of: tables that may have grown besides. */
function left(before, {of = [], words} = {}) {
    const after = traces(words),
        having = index => Object.keys(after).filter(name => after[name][index]),
        grown = having(2).filter(name => after[name][2] > (before[name]?.[2] || 0) && ![...OF_USE, ...of].includes(name))
    return {place: having(0), where: having(1), grown, words: having(3), hasLog: !!after["search.otel_logs"]}
}
return {traces, control, left}
