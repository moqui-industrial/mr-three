// Every text of mr-three that a person may read, as it is written, which is the key of its translation (moqui.basic.LocalizedMessage.original): for who
// writes the rows of a language, and to see after a change which are new.
//     node build/texts.mjs             the texts, one a line, in the order of the alphabet
//     node build/texts.mjs --where     each with the first place it stands in
//     node build/texts.mjs --left      what no translation can reach: a text of a template that is not asked for with t(), and one longer than a key may be
//     node build/texts.mjs --new <file>  those that are not in a list that was made before
//
// They are read out of the sources, so what counts as one is a rule and not a proof: what is given to a function that localizes, what stands in an attribute that the
// renderer localizes, the members of a JSON file that are said, and in a table of a script whatever reads as a text there. The names of trades
// (`houses` of the town's layout) are among them, though they stay as they are. What an administrator reads of a file that is wrong (ModCheck.js, ThemeCheck.js,
// the checks of the drawing) is for who writes that file, and stays in English; so does the log. LongTexts.spec.js shows the pages with longer texts: one
// without an accent there is one that no row can reach.
import {readFileSync, readdirSync} from "node:fs"
import {dirname, join, relative, resolve} from "node:path"
import {fileURLToPath, pathToFileURL} from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."),
    /** The most letters of a key: LocalizedMessage.original. */
    LONGEST = 255
/** The functions that localize their first argument, or hand it to one that does. */
const SAYS = new Set(["t", "L", "localize", "expand", "say", "said", "fill", "refuse", "button"]),
    /** Whose texts are the log's, a developer's or the browser's. */
    QUIET = new Set(["error", "warn", "info", "debug", "Error", "report", "tell", "fail", "amount", "leaveOut", "check", "matchMedia", "randomOf", "querySelector", "querySelectorAll", "putAway", "pressed", "startsWith", "endsWith", "includes", "replace", "runRequireNew", "try"]), // prettier-ignore
    /** Members that are no text whatever stands there. */
    MUTE = new Set(["skip", "appRoot", "path", "d", "key", "id", "font", "className", "sections", "what", "icon", "name"]),
    /** Tables whose words are said one by one in the middle of a sentence, so in small letters, where nothing else shows that they are texts: by their
     *  file, and by the name each is written to. */
    TABLES = {
        "screen/threestatic/js/pure/places.mjs": ["WAYS"],
        "screen/threestatic/js/pure/earshot.mjs": ["SIGNS"],
        "script/Room.js": ["CHECKS"],
        "service/ironstone/three/PackView.js": ["PLACES", "TURNED"]
    },
    /** Files that say what is wrong with a file, or have made-up people. */
    CHECKS =
        /(?:^|\/)(ModCheck|ThemeCheck|RoomSources|ModPatch|theme-check|room-check|guided|layout|pack|theme|trade-styles|house|meeting-demo|people-demo|signs|figures|crowd|cast|decorations|keys)\.m?js$/,
    /** Attributes of a screen that are shown, and members of a JSON file. */
    SHOWN = /^(text|title|label|message|confirmation|tooltip|default-menu-title|menu-title|placeholder)$/,
    TOLD = new Set(["title", "about", "meeting", "say", "what", "waits", "text", "place", "label"])

const entities = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'"},
    plain = text => text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => entities[name])
/** A text without what is filled in, an expression with braces of its own included. */
const without = text => {
    const less = text.replace(/\$?\{[^{}]*\}/g, "")
    return less === text ? text : without(less)
}
/** Whether it is a key of the town's own: the words before the ## have another sense elsewhere, or are the mark between two phrases. The renderer, ec.l10n.localize and
 *  moqui.t show them without what follows. */
const isKeyed = text => /##Town\w*$/.test(text)
/** Whether it has a word that a translation could say otherwise. What fills in a key is a name: with code in it, it is none. */
const hasWords = text => isKeyed(text) || (/\p{L}{2}/u.test(without(text)) && !/\$\{[^}]*["(+]|\}px /.test(text))
/** Whether a literal that nothing says anything of reads as a text: it begins as a sentence or a name, or is a phrase. */
const readsAsText = text =>
    isKeyed(text) ||
    (hasWords(text) &&
        !/[=<>|\\_]|\(\)|;$|^[.#/]|\w\/\w|^\w+:|[a-z][A-Z]|\dpx /.test(without(text)) &&
        (/^[A-Z][a-z’']+$/.test(text) || (/^[A-Z0-9$]/.test(text) && / /.test(text) && /[a-z]{2}/.test(without(text)))))

// ----- the literals of a script -----

/** Each literal of a script: {text, line, member: the key it is the value of, calls: the functions it is given to, the innermost last, each with the place of the
 *  argument, tables: what the lists and maps around it are called, the innermost last}. What stands in a template literal is looked at too. */
export function literalsOf(source, first = 1) {
    const found = [],
        stack = []
    let at = 0,
        line = first,
        // what stood before: whether a / divides or begins a pattern, and the name before a bracket
        sign = "",
        word = ""
    const after = (next, name = "") => {
        sign = next
        word = name
    }
    /** One place further, or an end: a literal that was read wrongly has none. */
    const on = by => {
        at += by
        if (at > source.length) throw new Error(`A literal does not end, line ${line}`)
    }
    const keep = (text, startsAt, from) =>
        found.push({
            text,
            line: from,
            // a name and no text: what something is compared with, the kind of an error, or the key of a map
            isName: /([=!]==?|\bcase|\.moquiErrorKind =)\s*$/.test(source.slice(Math.max(0, startsAt - 24), startsAt)) || source.startsWith("]:", at), // prettier-ignore
            tables: stack.map(({table}) => table).filter(Boolean),
            member: /([\w$]+)\s*:\s*$/.exec(source.slice(Math.max(0, startsAt - 60), startsAt))?.[1] || "",
            calls: stack.filter(({name}) => name).map(({name, place}) => ({name, place}))
        })
    while (at < source.length) {
        const char = source[at],
            next = source[at + 1]
        if (char === "\n") line++
        if (/\s/.test(char)) at++
        else if (char === "/" && next === "/") while (at < source.length && source[at] !== "\n") at++
        else if (char === "/" && next === "*") {
            const end = source.indexOf("*/", at + 2)
            line += source.slice(at, end).split("\n").length - 1
            at = end + 2
        } else if (char === "/" && (!sign || "=(,:[!&|?{};>+-*%~^<".includes(sign))) {
            let isClass = false
            for (at++; source[at] !== "/" || isClass; on(1)) {
                if (source[at] === "\\") at++
                else if (source[at] === "[") isClass = true
                else if (source[at] === "]") isClass = false
            }
            while (/\w/.test(source[++at] || "")) continue
            after("x")
        } else if (char === '"' || char === "'") {
            const from = at++
            while (source[at] !== char) on(source[at] === "\\" ? 2 : 1)
            at++
            keep(new Function(`return ${source.slice(from, at)}`)(), from, line)
            after("x")
        } else if (char === "`") {
            const from = at++,
                begins = line
            while (source[at] !== "`") {
                if (source[at] === "\\") on(2)
                else if (source[at] === "$" && source[at + 1] === "{") {
                    const end = endOf(source, at + 2)
                    for (const one of literalsOf(source.slice(at + 2, end), line))
                        found.push({...one, calls: one.calls.length ? one.calls : [{name: "`", place: 0}]})
                    line += source.slice(at, end).split("\n").length - 1
                    at = end + 1
                } else {
                    if (source[at] === "\n") line++
                    on(1)
                }
            }
            keep(source.slice(from + 1, at++), from, begins)
            after("x")
        } else if (/[\w$]/.test(char)) {
            const from = at
            while (/[\w$]/.test(source[at] || "")) at++
            const name = source.slice(from, at)
            after(/^(return|typeof|case|in|of|await|else)$/.test(name) ? "=" : "x", name)
        } else {
            if (char === "(") stack.push({name: sign === "x" ? word : "", place: 0})
            else if (char === "[" || char === "{")
                stack.push({name: "", place: 0, isInner: true, table: /([\w$]+)\s*[=:]\s*$/.exec(source.slice(Math.max(0, at - 60), at))?.[1]}) // prettier-ignore
            else if (char === ")" || char === "]" || char === "}") stack.pop()
            else if (char === "," && stack.length) stack.at(-1).place++
            after(char === ")" || char === "]" ? "x" : char === "}" ? ";" : char)
            at++
        }
    }
    return found
}
/** Where the braces end that are open at a place of a script. */
function endOf(source, at) {
    for (let open = 1; ; at++) {
        if (at > source.length) throw new Error("A brace is not closed")
        if (source[at] === "`") {
            for (at++; source[at] !== "`"; at++) {
                if (at > source.length) throw new Error("A template literal does not end")
                if (source[at] === "\\") at++
                else if (source[at] === "$" && source[at + 1] === "{") at = endOf(source, at + 2)
            }
        } else if (source[at] === "{") open++
        else if (source[at] === "}" && !--open) return at
    }
}
/** Whether a literal is the template of a part of a page. */
const isMarkup = text => /<\/?[a-z][\w-]*[ >]/.test(text) && /\{\{|<\/|\/>/.test(text)
/** The texts among the literals of a script; isCheck: only what it says itself counts, not its tables. said: the tables of TABLES that it has. */
function textsOfScript(source, first, isCheck = false, said = []) {
    return literalsOf(source, first).flatMap(({text, line, member, tables, calls, isName}) => {
        const {name, place} = calls.at(-1) || {}
        if (isMarkup(text)) return textsOfTemplate(text, line)
        if (!hasWords(text) || /\n/.test(text) || isName) return []
        // the name of a source or a rule comes first with some that say the second
        if (SAYS.has(name) && !(isCheck && name === "say")) return place === 0 || readsAsText(text) ? [{text, line}] : []
        if (isCheck || QUIET.has(name) || MUTE.has(member) || tables.some(one => MUTE.has(one))) return []
        if (tables.some(one => said.includes(one))) return [{text, line}]
        return readsAsText(text) ? [{text, line}] : []
    })
}

// ----- the files -----

/** Without its comments, and the lines where they are. */
const withoutComments = source => source.replace(/<!--[^]*?-->/g, text => text.replace(/[^\n]/g, " "))
const lineOf = (source, at) => source.slice(0, at).split("\n").length
function textsOfScreen(source) {
    const found = [],
        // comments go, and the lines stay where they are
        clean = withoutComments(source)
    const markup = clean.replace(/<!\[CDATA\[([^]*?)\]\]>/g, (whole, inner, at) => {
        found.push(...(/^\s*</.test(inner) ? textsOfTemplate(inner, lineOf(clean, at)) : textsOfScript(inner, lineOf(clean, at))))
        return whole.replace(/[^\n]/g, " ")
    })
    for (const {1: tag, 2: attributes, index} of markup.matchAll(/<([\w-]+)((?:\s+[\w:-]+="[^"]*")*)\s*\/?>/g))
        for (const [, name, value] of attributes.matchAll(/([\w:-]+)="([^"]*)"/g)) {
            const text = plain(value),
                line = lineOf(markup, index)
            if (/^(description|parameter|service|entity|field|world-source|world-act)$/.test(tag) && name !== "title") continue
            if (SHOWN.test(name) && hasWords(text)) found.push({text, line})
            if (tag === "set" && name === "value" && readsAsText(text)) found.push({text, line})
            // what an expression has of its own: ${isIt ? localize('This') : localize('That')}
            const scripts = /^(from|in-map|parameter-map|value-from|list)$/.test(name) ? [text] : [...text.matchAll(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map(one => one[1]) // prettier-ignore
            for (const script of scripts) if (/['"`]/.test(script)) found.push(...textsOfScript(script, line))
        }
    for (const {1: text, index} of markup.matchAll(/<message\b[^>]*>([^<]*)<\/message>/g))
        if (hasWords(text)) found.push({text: plain(text).trim(), line: lineOf(markup, index)})
    for (const {1: script, index} of markup.matchAll(/<script>([^<]*)<\/script>/g))
        found.push(...textsOfScript(plain(script), lineOf(markup, index)))
    return found
}
/** The template of a .qvue, or the markup in a screen: what is asked for with t() or localize(). */
function textsOfTemplate(source, first = 1) {
    const found = []
    for (const {0: whole, index} of source.matchAll(/"[^"]*"|\{\{[^]*?\}\}|\$\{(?:[^{}]|\{[^{}]*\})*\}/g))
        if (/\b(t|localize|L)\(/.test(whole)) found.push(...textsOfScript(whole.startsWith('"') ? plain(whole.slice(1, -1)) : whole.replace(/^(\{\{|\$\{)|\}+$/g, " "), first + lineOf(source, index) - 1, true)) // prettier-ignore
    return found
}
const partOf = (source, tag) => {
    const from = source.indexOf(`<${tag}>`)
    return from < 0 ? ["", 1] : [source.slice(from + tag.length + 2, source.lastIndexOf(`</${tag}>`)), lineOf(source, from)]
}
function textsOfPage(source) {
    const [template, from] = partOf(withoutComments(source), "template"),
        [script, begins] = partOf(source, "script")
    return [...textsOfTemplate(template, from), ...textsOfScript(script, begins)]
}
function textsOfJson(source, isKit) {
    const found = [],
        walk = (value, name) => {
            if (typeof value === "string") {
                // an entry of `place` is a text where it is no id
                if (TOLD.has(name) && hasWords(value) && (name !== "place" || / /.test(value))) found.push({text: value, line: lineOf(source, source.indexOf(JSON.stringify(value)))}) // prettier-ignore
            } else if (value && typeof value === "object")
                for (const [key, one] of Object.entries(value)) walk(one, Array.isArray(value) ? name : key)
        }
    // what a file says of itself at its top is for who reads the file
    const {about, ...told} = JSON.parse(source)
    walk(isKit ? told : {about, ...told}, "")
    return found
}
const textsOfData = source =>
    [...source.matchAll(/<moqui\.basic\.Enumeration [^>]*description="([^"]*)"/g)].map(({1: text, index}) => ({text: plain(text), line: lineOf(source, index)})) // prettier-ignore

const filesIn = place =>
    readdirSync(join(ROOT, place), {withFileTypes: true}).flatMap(entry =>
        entry.isDirectory() ? (entry.name === "libs" ? [] : filesIn(join(place, entry.name))) : [join(place, entry.name)]
    )
/** Every text with its places: Map of text to ["file:line"]. */
export function allTexts() {
    const texts = new Map()
    for (const [file, names] of Object.entries(TABLES))
        for (const name of names)
            if (!new RegExp(`\\b${name} = [[{]`).test(readFileSync(join(ROOT, file), "utf8"))) throw new Error(`${file} has no table ${name}: name it anew in TABLES`) // prettier-ignore
    for (const file of ["screen", "screen-extend", "script", "service", "template", "mod", "data"].flatMap(filesIn).sort()) {
        const source = readFileSync(join(ROOT, file), "utf8"),
            found = file.startsWith("data")
                ? textsOfData(source)
                : file.endsWith(".xml")
                  ? textsOfScreen(source)
                  : file.endsWith(".qvue")
                    ? textsOfPage(source)
                    : /\.m?js$/.test(file)
                      ? textsOfScript(source, 1, CHECKS.test(file), TABLES[file.replaceAll("\\", "/")])
                      : (file.startsWith("mod") && file.endsWith(".json")) || file.endsWith("figures.json")
                        ? textsOfJson(source, file.endsWith("figures.json"))
                        : []
        for (const {text, line} of found) texts.set(text, [...(texts.get(text) || []), `${file}:${line}`])
    }
    return texts
}
/** What is written into a page and asked of nobody, and what is too long for a key: [{text, place, why}]. */
export function leftOut(texts = allTexts()) {
    const left = [...texts].filter(([text]) => [...text].length > LONGEST).map(([text, [place]]) => ({text, place, why: `it has ${[...text].length} letters, and ${LONGEST} are the most of a key`})) // prettier-ignore
    const look = (template, file, from) => {
        for (const {0: whole, index} of template.matchAll(
            /(?<=>)[^<>{}]*\p{L}{2}[^<>{}]*(?=<)|\s(?:label|title|placeholder|aria-label|alt)="[^"]*\p{L}{2}[^"]*"/gu
        ))
            // the names of keys stand as the shell's list of them has them, and the numbers of ?measure=1 are for who measures
            if (
                !/(m-kbd[^>]*|<kbd)>$/.test(template.slice(0, index)) &&
                !/m-three-numbers(?![^]*<\/section>)/.test(template.slice(0, index))
            )
                left.push({
                    text: whole.trim(),
                    place: `${file}:${from + lineOf(template, index) - 1}`,
                    why: "it is written into the page"
                })
    }
    const isHere = file => !/(-demo|theme-check|kits)\b/.test(file)
    for (const file of ["screen", "screen-extend", "template"].flatMap(filesIn).filter(isHere)) {
        const source = readFileSync(join(ROOT, file), "utf8")
        if (file.endsWith(".qvue")) look(...partOf(withoutComments(source), "template").toSpliced(1, 0, file))
        else if (file.endsWith(".xml"))
            for (const {1: markup, index} of withoutComments(source).matchAll(/<!\[CDATA\[(\s*<[^]*?)\]\]>/g))
                look(markup, file, lineOf(source, index))
        else if (/\.m?js$/.test(file))
            for (const {text, line} of literalsOf(source)) if (isMarkup(text)) look(withoutComments(text), file, line)
    }
    return left
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const [how, list] = process.argv.slice(2),
        texts = allTexts(),
        // the same order whatever language the machine speaks
        sorted = [...texts.keys()].sort((a, b) => (a < b ? -1 : 1))
    if (how === "--left") for (const {text, place, why} of leftOut(texts)) console.log(`${place}: ${why}: ${text}`)
    else {
        const known = new Set(how === "--new" ? readFileSync(list, "utf8").split("\n") : [])
        for (const text of sorted.filter(text => !known.has(text))) console.log(how === "--where" ? `${text}\t${relative(".", texts.get(text)[0])}` : text) // prettier-ignore
    }
}
