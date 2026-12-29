/*
 * This software is in the public domain under CC0 1.0 Universal plus a
 * Grant of Patent License.
 *
 * To the extent possible under law, the author(s) have dedicated all
 * copyright and related and neighboring rights to this software to the
 * public domain worldwide. This software is distributed without any
 * warranty.
 *
 * You should have received a copy of the CC0 Public Domain Dedication
 * along with this software (see the LICENSE.md file). If not, see
 * <http://creativecommons.org/publicdomain/zero/1.0/>.
 */
// What waits at a house, on the corner of its name on the map and in the town (Map.qvue, Town.qvue): the number, which is a link where
// one list waits and opens the lists where there are more; "?" where something is to be chosen first, and a tool where nothing could be
// read. Styles: css/three-map.css. The rules of what is shown are markOf's (pure/map.mjs).
import {markOf} from "./pure/map.mjs"

const t = (text, values) => window.moqui.t(text, values)

/** A count as the person's language writes it. */
export const countText = count => window.moqui.l10n.format(count, "#,##0")

/** The words for a mark: "3 waiting", what is to be chosen, or that it could not be read. */
export const waitsText = ({count, failed, unchosen}) =>
    failed ? t("Reading unavailable") : unchosen || t("{count} waiting", {count: countText(count)})

/** A count where there is no room for a long one, as on a mark; the whole is in its words. */
export const shortCount = count => (count > 999 ? "999+" : String(count))

/** A basket (get#Baskets) as it is shown: its mark with the address of each list, and `only`, the one there is. hrefOf(path, parameters)
 *  makes an address. */
export function shownMark(basket, hrefOf, stale = false) {
    const found = markOf(basket)
    if (!found) return {mark: null, only: null}
    const parcels = found.parcels.map(parcel => ({
        ...parcel,
        href: parcel.state === "failed" ? "" : hrefOf(parcel.path, parcel.parameters)
    }))
    return {
        mark: {...found, asOf: basket.asOf, stale: found.stale || stale, parcels},
        only: parcels.length === 1 && parcels[0].href ? parcels[0] : null
    }
}

/** An address of the shell for a path under the apps and its parameters. */
export function addressOf(apps, path, parameters) {
    const query = new URLSearchParams()
    for (const [name, value] of Object.entries(parameters || {}))
        for (const one of [].concat(value)) if (one !== null && one !== undefined && one !== "") query.append(name, one)
    const text = String(query)
    return apps + "/" + path + (text ? "?" + text : "")
}

export const Basket = {
    name: "ThreeBasket",
    // house: {lines, spokenName, mark, only}; go is sent with the click and the address, for the page to follow
    props: {house: {type: Object, required: true}},
    emits: ["go"],
    methods: {
        t,
        waitsText,
        countText,
        shortCount,
        timeText: time => window.moqui.l10n.formatZoned(time, {hour: "numeric", minute: "2-digit"})
    },
    template: `
<a v-if="house.only" class="m-town-basket" :class="{ 'is-stale': house.mark.stale, 'is-unchosen': house.mark.unchosen, 'is-long': house.mark.count > 99 }" :href="house.only.href"
    :aria-label="house.lines[0] + t(', ##Town') + waitsText(house.mark) + (house.mark.unchosen ? '' : ': ' + house.only.label)" :title="house.only.label + (house.only.note ? ' · ' + house.only.note : '')"
    draggable="false" @click="$emit('go', $event, house.only.href)">{{ house.mark.unchosen ? '?' : shortCount(house.mark.count) }}</a>
<button v-else type="button" class="m-town-basket" :class="{ 'is-stale': house.mark.stale, 'is-failed': house.mark.failed, 'is-long': house.mark.count > 99 }" aria-haspopup="menu"
        :aria-label="house.lines[0] + t(', ##Town') + waitsText(house.mark)" :title="waitsText(house.mark)">
    <q-icon v-if="house.mark.failed" name="sym_o_build" size="1em"></q-icon>
    <template v-else>{{ shortCount(house.mark.count) }}</template>
    <q-menu anchor="bottom middle" self="top middle" class="m-town-parcels">
        <q-list>
            <q-item-label header>{{ house.spokenName }}</q-item-label>
            <template v-for="parcel in house.mark.parcels" :key="parcel.key">
                <q-item v-if="parcel.href" clickable v-close-popup tag="a" :href="parcel.href" @click="$emit('go', $event, parcel.href)">
                    <q-item-section><q-item-label>{{ parcel.label }}</q-item-label><q-item-label v-if="parcel.note" caption>{{ parcel.note }}</q-item-label></q-item-section>
                    <q-item-section side class="m-town-count">{{ countText(parcel.value) }}</q-item-section>
                </q-item>
                <q-item v-else>
                    <q-item-section><q-item-label>{{ parcel.label }}</q-item-label><q-item-label caption>{{ t('Reading unavailable') }}</q-item-label></q-item-section>
                    <q-item-section side><q-icon name="sym_o_build" size="xs"></q-icon></q-item-section>
                </q-item>
            </template>
            <q-item v-if="!house.mark.parcels.length"><q-item-section>{{ t('Reading unavailable') }}</q-item-section></q-item>
            <q-item-label v-if="house.mark.stale && house.mark.asOf" caption class="q-px-md q-pb-sm">{{ t('As of {time}', { time: timeText(house.mark.asOf) }) }}</q-item-label>
        </q-list>
    </q-menu>
</button>`
}
