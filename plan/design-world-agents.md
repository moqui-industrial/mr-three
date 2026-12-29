# The specialists of Millrace

A book with no speech mark opens a screen. A book with the scalloped speech mark can be asked a question. In the directory the distinction is spelled out: **Open My invoices** and **Ask Counterfoil**. NPCs are local specialists a person addresses deliberately. The town does not send a model a prompt every time someone strolls past a desk.

All seven stand at their places, two outdoors and five in their rooms, and answer staff in Assist. For who may not ask them they are landmarks with a card of ordinary links. A visitor from outside
can put a question to Grok in another way, without Assist and off as shipped ([design](impl-visitors-specialist.md)).

## The cast

| Place | Character at rest and in conversation | First useful question | Curated instructions |
| --- | --- | --- | --- |
| 01 · Gatehouse map table, exterior | **Brass Swallow**, a small brass bird with half-open wings on the edge of the table. When offering a route it turns its beak toward that street. | “Where do I take a supplier bill?” It tells the Supplier counter from the customer's cashier. | [swallow/AGENT.md](../mod/cast/swallow/AGENT.md) |
| 02 · Forum steps, exterior reading desk | **Hai Ikthiss**, the rooted Ceiba shading the desk. From the road it looks like the neighboring trees. At the desk a reader can see kind eyes and a slight smile in the grain. | “I see this differently. How can I join the discussion?” Hai helps the reader find the topic and put their view into words. The desk offers **Open Forum**. | [hai-ikthiss/AGENT.md](../mod/cast/hai-ikthiss/AGENT.md) |
| 06 · Billing counter, front | **Counterfoil**, a little book tied to the slope by its green ribbon. It hops to look over the edge and is held back. Its ordinary invoice-book neighbor lies still. | “Does everything in this book still need paying?” It checks the selected invoice's own reading or points to its page. | [counterfoil/AGENT.md](../mod/cast/counterfoil/AGENT.md) |
| 09 · Mending porch, front Help counter | **Grok the Rock**, a small limestone figure with a tuft of moss, on the counter. Now and then he turns up the palm of one hand, as he does when asked. | “Something arrived broken. Where do I start?” Grok helps the visitor choose an article, case or return. The counter offers **Open Support**. | [grok-the-rock/AGENT.md](../mod/cast/grok-the-rock/AGENT.md) |
| 12 · Warehouse receiving floor, staff | **Tallystick**, a long notched stick on a peg beside the sling. On reply it swings once and settles with one notch level with the reader's eye. | “Which of these receipts are late?” It names the facility and separates the two counts. | [tallystick/AGENT.md](../mod/cast/tallystick/AGENT.md) |
| 16 · Smithy proof bench, front | **Touchmark**, a proof stamp resting on the anvil. Now and then it strikes the slip before it and jumps. In conversation one mark says that the reply is ready. A failed check never starts it hammering. | “Did a required check fail, or has nobody reported one yet?” It reads the selected head and opens Checks. | [touchmark/AGENT.md](../mod/cast/touchmark/AGENT.md) |
| 17 · Insights survey loft, staff | **Survey Glass**, a tilting telescope mirror with maker's marks engraved around its rim. It turns to point at the source card. Its polished surface reflects only painted sky. | “Can I add these two queues?” It explains the owners, units and possible overlap. | [survey-glass/AGENT.md](../mod/cast/survey-glass/AGENT.md) |

No character is shaped like a neighboring building's emblem ([emblem register](design-world-buildings.md#emblem-register)).

All seven use a settled pose plus text in the still world and in reduced-motion mode. Nearby people see each station at rest. A person's question, record selection, activity indicator and reply are private to their Assist surface. Characters never join presence counts, speak into a room call or impersonate its members.

## The cast is a mod

The seven briefs live in `mod/cast/<name>/` of mr-three, each with a `station.json` that names its place, its agent and the app it reads ([who can be asked](../docs/Village.md#who-can-be-asked)). The five bodies are part of the layouts ([how one is added](../docs/Village.md#a-room-behind-a-door)), and not of the `station.json`, as was first meant. A component contributes a specialist by the same convention ([Mods](../docs/Mods.md#a-walk-and-somebody-to-ask)).

## Assist binding

**The agent.** Each specialist is an agent of Assist with an id of its own, `three-touchmark` and so on (`data/ThreeAgentData.xml`), whose instructions are its `AGENT.md`. It is offered to who may enter the village and may use Assist's agents, and is in no list of agents: it is reached from its place, by its name. The caller cannot select an instructions path, and no `AGENT.md` is served to a browser.

**What it may do.** It reads screens as the person who asks, with their grants and filters, and only those below its `screenPaths`. Its tools are at read level and nothing else, so it has no way to save, send, approve or pay ([who of the cast can be asked](../docs/security/Attack-Surface-Apps-THREE.md#who-of-the-cast-can-be-asked)). The world's grant confers none of this.

**Asking.** *Ask* is there for who has the app that is read, on the card, in the room as text and in the directory. It opens a new conversation with that specialist in the drawer, the chat or the terminal, with some questions offered and nothing sent; other conversations stay in the history. Where Assist does not open, the card says so and has the page to read instead. It never silently substitutes the generic agent.

**Constitution.** A specialist's run resolves the active organization's document as any run of Assist does. The role files supply each specialist's voice and decisions. [Constitution and agent runs](../../../../../docs/ai/Constitution.md#agent-runs)

**Paper check.** In Smithy, a contributor asks Touchmark about a request with no reported check. The reply names that state and offers Checks. A staff reviewer can independently ask about a different request, with a different conversation. At the quay somebody without Warehouse sees the hoist and cannot ask Tallystick, nor find it in the directory. There a permitted warehouse worker can ask Tallystick the same question as at its peg, with no animation or audio.

## Story and art sources

The two book-derived roles and their visual references come from the [CC0 1.0 edition](https://github.com/jonesde/grok-the-rock/blob/1a61fc11a35a186685e699c2934fe51f3c844cc4/LICENSE) at revision `1a61fc11a35a186685e699c2934fe51f3c844cc4`.

- Grok offers Pip a digging stick on pp. 14–15 and tries the two basket designs on pp. 21–23 of *Three Quiet Stories*. His counter figure takes its shape and moss from the limestone portrait. [Mending](https://github.com/jonesde/grok-the-rock/blob/1a61fc11a35a186685e699c2934fe51f3c844cc4/GrokTheRock-ThreeQuietStories.md#page-14) · [Seeing](https://github.com/jonesde/grok-the-rock/blob/1a61fc11a35a186685e699c2934fe51f3c844cc4/GrokTheRock-ThreeQuietStories.md#page-21) · [Portrait](https://github.com/jonesde/grok-the-rock/blob/1a61fc11a35a186685e699c2934fe51f3c844cc4/images/reference/grok-the-rock-grok-34c7a359-c9e5-4628-9d11-88bd5ecd2600.jpg)
- Hai listens to the spring and waters the smallest roots on pp. 6–9 of *Three Tall Tales*. He shares the view with Pip and waits for the macaw on pp. 23–24. His Forum tree uses the rooted-crown portrait, with the face worked into the trunk. [Being](https://github.com/jonesde/grok-the-rock/blob/1a61fc11a35a186685e699c2934fe51f3c844cc4/HaiIkthiss-ThreeTallTales.md#page-6) · [Seeing](https://github.com/jonesde/grok-the-rock/blob/1a61fc11a35a186685e699c2934fe51f3c844cc4/HaiIkthiss-ThreeTallTales.md#page-23) · [Rooted Ceiba](https://github.com/jonesde/grok-the-rock/blob/1a61fc11a35a186685e699c2934fe51f3c844cc4/images/hai/reference/hai-main-grok-a713ded3-bad3-44e6-a9db-c07d23f140d3.jpg)
