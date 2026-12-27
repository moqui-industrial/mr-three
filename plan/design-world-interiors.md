# Three rooms at Millrace

These are the first three furnished interiors. Each is a layout, [barn.json](../mod/millrace/world/barn.json), [counting.json](../mod/millrace/world/counting.json) or [proofyard.json](../mod/millrace/world/proofyard.json), and its plate below follows it. North is up on each plate. Each room has its own axes, whichever way its house stands: the street portal is the door marked **IN**. A room is larger than its house on the plan and no larger than its stations need: a paired house is 16 × 15 m with a 4 m front strip, and the barn is 20 × 14 m. Every line of wall, including a glass partition, runs solid across the walk grid except at a portal. Each room has the index cabinet, the settings cupboard and the blank slips of the [shared plan](design-world.md#3-buildings-and-thresholds). A meeting door is added where an administrator binds a room, so the plates have none. [Going into a house](../docs/Village.md#going-into-a-house) · [The format of a room](../docs/Village.md#a-room-behind-a-door) · [Building register and station lists](design-world-buildings.md)

A number on a station is that of a list, and opens just those rows, or names the page where it shows more. The three steps of a pile and the six states are those of [the atlas](design-world.md#6-functional-decorations), and one reading that fails leaves the others and the books in place.

## 12 · Receiving barn

The big sling at the quay casts a fishhook shadow on the wall. Through the staff threshold there is a **second** sling, low enough to touch. A notched tally stick hangs from a peg beside it. The receipt book is on a waist-high stand. The middle of the floor stays clear enough to turn a handcart around.

```text
                    NORTH · rack wall
┌─────────────────────────────────────────────────────┐
│ Roped   Putaway    Rack wall · rack table   Counts  │
│ cage    barrow     Transfers                locker  │
│ Inspection table                      Picking rails │
│                                                     │
│ Receiving stand           ○ clear   Packing trestle │
│ working sling · tallystick  turning                 │
│                             floor     Shipping desk │
│ Returns bay                                         │
│ Handheld cradle    Facility board     Index cabinet │
│ Settings cupboard        staff IN / OUT             │
└───────────────────────────────╥─────────────────────┘
                          street porch
```

A 20 × 14 m staff hall holds the stations in the order goods move: in at the left wall, up to the racks on the north wall, and out down the right wall to the door. There is no front office here. Someone without Warehouse finds the street door shuttered and sees an empty sling on the quay.

| Object | Reading and working screen |
| --- | --- |
| **Working sling** | The purchase receipts expected at the facility. An empty cradle at zero, and one, two or three bales above it. A separate square, notched tag is for those overdue. The sling opens Receiving/Receipts with the rows counted, and a line of its card opens the overdue ones alone. The hoist on the quay shows it too. |
| **Tallystick** | It hangs from its peg on the hoist and is a landmark with a card, which leads to Receiving and Home. [Its conversation](design-world-agents.md) comes later: “Why are these different?” |
| **Packing trestle** | Flat folded cartons for the picked shipments to pack. The pile opens Shipping/Shipments with those. The book is Shipping/Pack, whose [packing plan](../docs/Viewers.md#the-packing-plan) carries the box preview. |
| **Queue stations** | Open inspections, items to put away, open picklists, packed shipments to send, approved returns, open transfers and open counts each have a pile, and a notched tag where the list knows what is overdue. For putaway the tag means since before today. The picking rails have tags of their own for the order lines short of stock. |
| **Roped cage** | Beside the inspection table, a place of its own because its page is Inventory/Assets. Two piles, crossed for goods in quarantine and plain for goods on hold. |
| **Rack table** | A tabletop miniature of the facility's aisles, each filled by its share, with a pennant on a full one. No more than 12 can be told apart there, so of more it has the fullest, and the card says of how many. Its sentence is that of the [rack viewer](../docs/Viewers.md#putting-the-rack-viewer-on-a-screen) on the facility's Locations tab, which it opens. |
| **Facility board** | Home. The facility is the one chosen in Warehouse. With none chosen the room reads nothing and says “Choose a facility”, with the way to Home. The handheld cradle has the book for the real Handheld. |

A corner of the sling catches now and then, and it bobs before it settles. [Warehouse Home](../../mr-boss/screen/Warehouse/Home.xml) · [What each station reads](../service/ironstone/three/RoomSources.js) · [Receipts](../../mr-boss/screen/Warehouse/Receiving/Receipts.xml) · [Packing](../../mr-boss/screen/Warehouse/Shipping/Pack.xml)

## 06 · Counting house

The roof pigeon has learned that the chimney on the left stays warm. Inside, the visitor's writing slope faces a green ribbon long enough to pull one small book within reach. Through the stippled pane the staff room has the outline of a long table. A staff member entering it can finally see the red ruling on its pages.

```text
┌───────────────┬─────────────────────────────────┐
│ Period Close  ⚿     Ledger table         Stores │
├───────────────┘                           shelf │
│ Banking desk                                    │
│ Payables desk        Home desk            index │
│ Receivables desk                       settings │
│                   STAFF PORTAL                  │
├──── stippled glass ──────╥───── solid wall ─────┤
│ cashier · Counterfoil               settle      │
│                         public IN / OUT         │
└──────────────────────────────╥──────────────────┘
```

The ledger table holds General ledger, Tax, Budgets and Reports, and the stores shelf Inventory and Fixed assets. The figures are of the organization chosen in Accounting and of its own currency. Each needs the permission that its Home or its list asks for. A desk or mark never authorizes posting, closing or payment.

| Object | Reading and working screen |
| --- | --- |
| **Cashier’s invoice book** | “My invoices” opens Billing/Invoices on the public site, in a tab of its own, where the site asks for its sign-in. The slope itself reads nothing. A later insert can show a folded corner for each of the first three invoices the signed-in contact sees at this site, with “Invoices shown” and the length of the list. It keeps an empty list, a missing invitation and a failed lookup apart, and never claims that every invoice is unpaid. |
| **Counterfoil** | The tethered book sits at the right end of the slope. Its card has the same link. Once [it can be asked](design-world-agents.md), it has a speech mark. |
| **Ruled receivables book** | What customers owe past its date. At nothing the book closes on an embossed zero. An amount raises a single tall ribbon, with the localized amount and currency on the card. A signed credit has its own marked tab. No “number of debts” is implied by the drawing. It opens Receivables/Collections, and a second ribbon, for all that is due, Reports/Aging. |
| **Loose-coin tray** | On the banking desk, a capped pile of coins for the bank lines not yet matched. It opens Banking/UnmatchedTransactions. |
| **Bills under a weight** | On the payables desk, the bills that await approval, for someone who may approve them. Bills on hold are in a clamp beside it. That pile counts the holds, as its list does, and a bill may have several. A ribbon stands for what is due to suppliers. |
| **Ledger table** | Loose pages for the journal entries not posted. A blotted page for the journal batches with entries that did not post. |
| **Close pegs** | Inside the Period Close bay, for someone who may close a period. One peg per check of the month that waits to be closed: home when it passes, standing out when it blocks, half out for a warning, and a bare hole with a cross when the check itself failed. The hourglass beside it has run out, because a month is named only once it is over. Both open the checklist. The checks take long, so they are read as someone goes in, and on the way back from a page. |
| **Banker's straightedge** | What the last statements of the bank accounts come to, and its sentence says so. It opens Banking/BankAccounts. No currency comparisons or division totals at the public desk. |

To someone without Accounting everything behind the glass is plain shapes: the browser is sent no title, section or reading of it. Counterfoil hops to look over the edge of the slope, and its ribbon holds it back. [Accounting Home](../../mr-boss/screen/Accounting/Home.xml) · [Collections](../../mr-boss/screen/Accounting/Receivables/Collections.xml) · [PASS invoices](../../mr-pass/screen/Billing/Invoices.xml)

## 16 · Proof yard

The public Smithy is a place for comparing two versions of a pattern. One leaf holds the old cut, one the new. A third board beside it holds check tags. All three hang within arm's reach under the pane, so someone can read without other visitors walking through the page.

```text
┌──────────────────────────────────────────────────┐
│   Trestle          Forge · anvil   Reports       │
│                                                  │
│ Work board                             Time desk │
│                          Home table        index │
│ Code rack                               settings │
│                   STAFF PORTAL                   │
├──── stippled glass ──────╥───── solid wall ──────┤
│ issue   two-leaf   check              repository │
│ slips   proof      tags · Touchmark        shelf │
│                         public IN / OUT          │
└──────────────────────────────╥───────────────────┘
```

The four counters open the public site's Smithy: the issue slips its search for issues, the proof and the check tags its search for merge requests, and the shelf Smithy itself. They read nothing, so the hooks for tags hang empty and one engraved tab says what they are for. The card of the tags adds that a merge request has its Checks. Touchmark rests on its anvil beside them and strikes a slip now and then.

Behind the glass is the person's own work. The work board has slips for their open items, the first five by name, stubs of candles for those overdue and tags for those due in the next seven days. The code rack has the reviews that wait for them, where the build hosts repositories, and opens Projects/Code/MergeRequests with list=waiting. The time desk has an hour candle burned to the hours logged of those expected this week, and a sandglass that runs while their timer does. A manager also finds milestone posts for the next fourteen days, a flag for projects at risk and a seal for weeks to approve. [Staff Home](../../mr-boss/screen/Projects/Home.xml) · [Waiting review list](../../mr-boss/screen/Projects/Code/MergeRequests.xml)

### The 0.1.0 review walk

The route is available to a repository that hosts this work in Smithy. “0.1.0” is the release the person chooses, using its real milestone or issue where one exists. The room does not assume the MR Moqui GitHub project, a CI service or an external tracker has been imported. Mounted page addresses come from Smithy. For example, within the selected repository, the request suffix is `/-/merge-requests/<number>/changes`. The evidence is read on Smithy's pages. The bench is to show some of it once it can read as the viewer.

| Stop and object | Evidence available at the bench | Action in the real screen |
| --- | --- | --- |
| **1 · Issue slip** | Open the repository's Issues, select the release issue and read its status, discussion and workItemKey if supplied. The listing uses findIssues, with the same filters and confidentiality rules. | Read or update the issue under ordinary capabilities. A Smithy issue represents its project's task. Keep its actual key for follow-up. [Issue list](../../mr-pass/screen/Smithy/RepositoryDetail/Issues.xml) · [Issue detail](../../mr-pass/screen/Smithy/IssueDetail.xml) · [Linked changes](../../mr-pass/screen/Smithy/SmithyIssues.js) |
| **2 · Two-leaf proof** | Use the issue’s Linked section when linkedMergeRequests contains the relevant request, following its actual repository path. Otherwise the contributor selects it from the repository’s real list. Do not infer an issue/request relationship from similar titles. | Open Changes to inspect the diff and line threads. A permitted reviewer may leave a line comment on its existing form. Overview holds the review summary and offers the allowed decisions. [Merge requests](../../mr-pass/screen/Smithy/RepositoryDetail/MergeRequests.xml) · [Changes](../../mr-pass/screen/Smithy/MergeRequestDetail/Changes.xml) · [Overview](../../mr-pass/screen/Smithy/MergeRequestDetail/Overview.xml) |
| **3 · Check tags** | The request's Checks, for its current head. A later tag for each visible check of getMergeRequest's checkList is stamped with the source's state and a separate required mark: pending a cutout hourglass, passed a punched tick, failed a split crosspiece. An empty list reads “No check reported on this head”. Preserve missing requirements. | Choose Checks. Follow the authorized run, job or evidence link rendered there. A stale head gets a dated tag and requires a refresh before being described as current. [Checks](../../mr-pass/screen/Smithy/MergeRequestDetail/Checks.xml) · [State and URL construction](../../mr-pass/screen/Smithy/SmithyReview.js) |
| **4 · Follow-up** | Return to the issue to record the disposition or revisit its existing task in staff Work Items. Choose any different follow-up task deliberately, creating it in Projects only if separate work is needed. A visitor can stay in Smithy for the whole review. | The room is still there in its own tab. Touchmark is to explain the evidence available to this viewer when asked. [Issues and work items](../../mr-pass/README.md) · [Staff work items](../../mr-boss/screen/Projects/WorkItems/List.xml) |

No run gets launched by touching a tag. Once the bench can read, it keeps the repository and request a person chose, for that person alone, and shows them again when they come back from a page. A withheld record disappears from that selection, a failed read shows the repair mark, and a reported failed check is a successful reading with a crosspiece. A shutter covers issues or reviews that a repository has turned off, where its policy lets that be known. An undiscoverable repository has no label, shelf entry or reading. Each insert goes through the PASS operation its page uses, and opening a particular record requires the page-resolved link for that selection.

### Four paper walks

| Person and route checked against the town plan | Result and access boundary |
| --- | --- |
| First-time visitor · Gatehouse 01 → north on Market Street → right on Fair Lane → left on Mill Lane → Counting house 06 on the left → Go in → cashier | “My invoices” opens the chosen site's Billing page in a new tab, and the first tab stays at the slope. The staff door says that it is not open. No amount and no name of a desk is sent. For now this visitor is one of the staff without Accounting, since only staff may enter the village. |
| Warehouse worker · square → Quay Street → landward door of 12 → Go in → working sling | One sentence gives what is expected and what is overdue, and opens those receipts at the chosen facility. Closing the list leads back to the stand. Without the Warehouse grant the street door is shuttered. |
| Contributor · gate → square → Proof yard 16 at its head → issue slips, proof, tags → staff door → code rack | Each counter opens its page of Smithy, under the site's own rules. A check that has never reported is told on the request's page. Work item follow-up can remain in Smithy. The staff side needs Projects access. |
| Keyboard-only user · directory → the room as text, or its door → Tab to a station → Enter → a sentence, a book or a counter | Every name, sentence and book is a link or a button. Closing a page leads back to the link that opened it, and Esc from the card to its station. The room as text has the same sentences, and says as plainly what is closed, empty or could not be read. |

Each of the four is to become a [guided walk](design-world.md#4-public-life-and-navigation) with these stops, so the same route a reviewer checked on paper is one a new person can follow in the town. The acceptance specs `TownWalks` and `RoomWalks` go them, to the doors and inside.
