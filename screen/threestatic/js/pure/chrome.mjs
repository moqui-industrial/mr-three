// The colors of the page over the town for who wears a theme pack: `chrome` of its theme.json, the names of css/three-map.css with a color each, by day,
// and under `dark` those of the dark theme. What is not named stays. A text that could not be read any more is worse than a pack that is not seen, so the
// colors of a scheme are taken together or, where one of its texts has too little contrast, not at all.
import {rgbOf} from "./palette.mjs"

/** What is there without a pack, by day and in the dark: with what a pack names it has to be readable too. */
const PLAIN = {
    day: {paper: "#fdf8ea", ink: "#22332f", soft: "#50635d", straw: "#f0c869", person: "#c0482f"},
    dark: {paper: "#1f2b29", ink: "#f3ead6", soft: "#b9c3b6", straw: "#e3b95a", person: "#ff8f6b"}
}
/** Those that a pack may name. The rest follow from these: the lines from the ink, and what stands round a name on the map from the paper. */
export const NAMES = [...Object.keys(PLAIN.day), "ground"]
/** What stands on what: a number is dark on its straw in both. */
const READ = [
    ["ink", "paper"],
    ["soft", "paper"],
    ["person", "paper"],
    ["number", "straw"]
]
const NUMBER = "#22302c",
    LEAST = 4.5

const light = hex =>
    rgbOf(hex)
        .map(value => value / 255)
        .map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
        .reduce((sum, value, at) => sum + value * [0.2126, 0.7152, 0.0722][at], 0)
/** How far two colors stand apart, 1 to 21, as WCAG measures it. */
export function contrastOf(a, b) {
    const [low, high] = [light(a), light(b)].sort((one, other) => one - other)
    return (high + 0.05) / (low + 0.05)
}

/** The colors of a pack for a scheme, {name: color}, and what is wrong with them: {colors, faults}. With a fault there are no colors. */
export function chromeOf(data, scheme) {
    const chrome = data?.chrome || {},
        said = Object.entries((scheme === "dark" ? chrome.dark : chrome) || {}).filter(([name]) => name !== "dark"),
        faults = [],
        colors = {}
    for (const [key, color] of said) {
        const name = /^--m-town-(\w+)$/.exec(key)?.[1]
        if (!NAMES.includes(name)) faults.push(`chrome: ${key} is not a color of the page`)
        else if (!/^#[0-9a-f]{6}$/i.test(color)) faults.push(`chrome: ${key} is not #RRGGBB: ${color}`)
        else colors[name] = color
    }
    if (faults.length || !said.length) return {colors: {}, faults}
    const all = {...PLAIN[scheme], number: NUMBER, ...colors}
    for (const [text, ground] of READ) {
        const apart = contrastOf(all[text], all[ground])
        if (apart < LEAST)
            faults.push(
                `chrome: ${text} on ${ground} has a contrast of ${(Math.floor(apart * 100) / 100).toFixed(2)} (${scheme}), and ${LEAST} is the least`
            )
    }
    return {colors: faults.length ? {} : colors, faults}
}

/** Where the colors are named in three-map.css: each of these has them anew, as it may stand outside the others. */
const HAVE = ":is(.m-town-map, .m-three-hud, .m-town-paths, .m-three-folk, .m-three-mods)"
/** The rules for a pack, or "" for one that names no color, and for none. */
export function chromeCss(data) {
    const css = ["day", "dark"]
        .map(scheme => {
            const {colors} = chromeOf(data, scheme),
                rgba = (hex, much) => `rgba(${rgbOf(hex).join(",")},${much})`,
                all = {
                    ...colors,
                    ...(colors.ink && {line: rgba(colors.ink, scheme === "dark" ? 0.24 : 0.22)}),
                    ...(colors.paper && {halo: rgba(colors.paper, 0.72)})
                },
                rules = Object.entries(all).map(([name, color]) => `--m-town-${name}:${color}`)
            return rules.length
                ? `body${scheme === "dark" ? ".body--dark" : ":not(.body--dark)"} ${HAVE}{${rules.join(";")}}`
                : ""
        })
        .join("")
    // paper is white, and has the colors of three-map.css for print
    return css && `@media screen{${css}}`
}
