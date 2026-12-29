// Longer texts: each text of mr-three gets a German message of its own that is about as much longer as German or Spanish would be, with
// accents, which PagePictures (client/PagePictures.spec.js) then shows with --param locale=de. No real translation is needed to see where
// a text is cut, or that one without an accent is written into a page and can never be translated. The messages are in this run's
// database alone. By hand, from the repository's root:
//   target/debug/moqui test mr-three --acceptance --spec LongTexts --db snapshot --serve 127.0.0.1:18090
//   target/debug/moqui test-client mr-three --acceptance --server http://127.0.0.1:18090 --spec PagePictures \
//     --param locale=de --param size=375x812 --out target/long-texts
const LOCALE = "de",
    // the files that have texts; what stands in quotes there and is no text of a page does no harm as a message
    TEXTS = /\.(xml|qvue|js|mjs|json)$/,
    PLACES = ["screen", "screen-extend", "script", "service", "template", "mod"].map(place => "component://mr-three/" + place),
    // the applications, their pages and what can be made there, whose names the houses, the books and the slips have
    APPS = ["mr-boss", "mr-marble", "tools", "dev", "webroot"].map(name => "component://" + name)

spec({
    dependsOn: ["WalkPeople"],
    setupSpec() {
        login("john.doe")
        ec.artifactExecution.disableAuthz()
    }
})

/** The files under a directory with texts in them, to a depth. */
const filesUnder = (place, depth = 9) =>
    Array.from(ec.resource.getLocationReference(place)?.getDirectoryEntries() || []).flatMap(entry =>
        !entry.isDirectory()
            ? TEXTS.test(entry.getFileName())
                ? [entry]
                : []
            : depth && entry.getFileName() !== "libs"
              ? filesUnder(entry.getLocation(), depth - 1)
              : []
    )
const titlesOf = file => [...file.getText().matchAll(/(?:menu-title| label)="([^"$]+)"/g)].map(([, title]) => title)

const ENTITIES = {"&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'"}
/** What stands in quotes in a file, or between two tags, that could be a text: it starts with a word, a number or a value, and has a word. */
function textsOf(file) {
    const source = file.getText()
    // each kind of quotes by itself, as one kind stands within another
    return [/"((?:[^"\\\n]|\\.)*)"/g, /'((?:[^'\\\n]|\\.)*)'/g, /`([^`\n]*)`/g]
        .flatMap(quotes => [...source.matchAll(quotes)].map(([, text]) => text))
        .map(text =>
            text
                .replace(/\\u([0-9a-f]{4})/gi, (all, code) => String.fromCharCode(parseInt(code, 16)))
                .replace(/\\(['"\\])/g, "$1")
        )
        .map(text => text.replace(/&(amp|lt|gt|quot|apos);/g, entity => ENTITIES[entity]))
        .filter(text => /^[A-Z0-9$({]/.test(text) || /^[a-z]+(,? |$)/.test(text))
        .filter(
            text => /[A-Za-z]{2}/.test(text.replace(/\$?\{[^}]*\}/g, "")) && text.length < 256 && !/[=<>|\\]|\(\)|;$/.test(text)
        )
}

const ACCENTS = {a: "\u00e4", e: "\u00e9", i: "\u00ed", o: "\u00f6", u: "\u00fc", y: "\u00fd", A: "\u00c4", E: "\u00c9", I: "\u00cd", O: "\u00d6", U: "\u00dc", Y: "\u00dd"} // prettier-ignore
/** A text as long as a translation may be: the shorter it is, the more. Its values, {count} or ${count}, stay as they are. */
function longer(text) {
    const parts = text.split(/(\$?\{[^}]*\})/),
        words = parts.filter((part, at) => at % 2 === 0).join(""),
        vowels = (words.match(/[aeiouy]/gi) || []).length,
        wanted = Math.round(words.length * (words.length <= 6 ? 1 : words.length <= 14 ? 0.7 : 0.4))
    let given = 0,
        met = 0
    return parts
        .map((part, at) =>
            at % 2
                ? part
                : part.replace(/[aeiouy]/gi, vowel => {
                      // what is still to be given, shared out over the vowels to come
                      const more = Math.round((wanted * ++met) / vowels) - given
                      given += more
                      return ACCENTS[vowel] + vowel.toLowerCase().repeat(more)
                  })
        )
        .join("")
}

feature("each text of mr-three has a longer one in #locale", {
    where: [{locale: LOCALE}],
    when({locale}) {
        const own = PLACES.flatMap(place => filesUnder(place)).flatMap(textsOf),
            apps = APPS.flatMap(app => [...filesUnder(app, 0), ...filesUnder(app + "/screen", 1)]).flatMap(titlesOf),
            texts = new Set([...own, ...apps])
        for (const original of texts)
            ec.entity
                .makeValue("moqui.basic.LocalizedMessage")
                .setAll({original, locale, localized: longer(original)})
                .createOrUpdate()
        return {count: texts.size}
    },
    then({count}) {
        count > 400
        longer("{count} waiting").startsWith("{count} w\u00e4")
        longer("Directory").length == 15
    }
})
