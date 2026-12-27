# Millrace building sheets

Use the [site plan](design-world.md#1-town-plan) numbers for wayfinding. Each house below has a face, an arrival object, a front meeting place and a set of stations. A person selects a station first, and its card has its readings, its books and its blank slips. With a mouse a book can be picked itself. Section names in code are exact path segments beneath the linked root. The books are the app’s own menu as this viewer has it, each with its localized title. A section that needs a record first, such as a saved Dashboard or a Playlist, is no book: one gets to it from its list. The seating recess, street meeting entrance and return portal use the [shared floor plan](design-world.md#3-buildings-and-thresholds).

Every house with an app can be [gone into](../docs/Village.md#going-into-a-house). The [Receiving barn, the Counting house and the Proof yard](design-world-interiors.md) were furnished by hand, and the others are made from what they [are to hold](../docs/Village.md#a-room-behind-a-door).

## Street directory

| Plan | Street sign | Emblem | Staff app under /qapps | PASS counter on the configured site | Meeting place |
| ---: | --- | --- | --- | --- | --- |
| 01 | Gatehouse | Two towers and a fingerpost | — | Account, Members, Sites | Travellers’ table |
| 02 | Forum steps | Stone semicircle | — | Forum | Speakers’ room |
| 03 | Clock house | Clock face and day tiles | [Commons](../../mr-boss/screen/Commons.xml) | Staff entrance | Bell loft |
| 04 | Post loft | Dovecote | [Comms](../../mr-boss/screen/Comms.xml) | Staff entrance | Pigeon loft |
| 05 | Market hall | Awning on timber posts | [Commerce](../../mr-boss/screen/Commerce.xml) | Shop | Market chamber |
| 06 | Counting house | Brass coin and black shutters | [Accounting](../../mr-boss/screen/Accounting.xml) | Billing | Reckoning room |
| 07 | Bargain hall | Two facing gables | [Sales](../../mr-boss/screen/Sales.xml) | Sales | Handshake room |
| 08 | Print yard | Drying broadsides | [Marketing](../../mr-boss/screen/Marketing.xml) | Marketing | Paper room |
| 09 | Mending porch | Darned sleeve, over a darned awning | [CustomerService](../../mr-boss/screen/CustomerService.xml) | Support | Quiet parlour |
| 10 | Pattern store | Sawtooth ridge and blank tag | [Products](../../mr-boss/screen/Products.xml) | Staff entrance | Sample room |
| 11 | Factors’ scales | Scale beam | [Purchasing](../../mr-boss/screen/Purchasing.xml) | Supplier | Weigh room |
| 12 | Receiving barn | Hoist jib | [Warehouse](../../mr-boss/screen/Warehouse.xml) | Staff entrance | Sling room |
| 13 | Wheel mill | Millwheel | [Manufacturing](../../mr-boss/screen/Manufacturing.xml) | Staff entrance | Mill table |
| 14 | Repair shed | Ladder and mallet | [Maintenance](../../mr-boss/screen/Maintenance.xml) | Staff entrance | Joiner’s bench |
| 15 | Guild kitchen | Low chimney and long table | [People](../../mr-boss/screen/People.xml) | Staff entrance | Fireside room |
| 16 | Proof yard | Double chimney and anvil | [Projects](../../mr-boss/screen/Projects.xml) | Smithy | Proof room |
| 17 | Survey loft | Sighting frame | [Insights](../../mr-boss/screen/Insights.xml) | Staff entrance | Map room |
| 18 | Seal house | Key finial | [Admin](../../mr-boss/screen/Admin.xml) | Staff entrance | Charter room |
| 19 | Winding house | Copper governor | [system](../../../base/tools/screen/System.xml) | Staff entrance | Watch room |
| 20 | Instrument shop | Set square | [tools](../../../base/tools/screen/Tools.xml) | Staff entrance | Instrument room |
| 21 | Picture gallery | Three gilt frames | [dashboards](../../../base/tools/screen/Dashboards.xml) | Staff entrance | Hanging room |
| 22 | Drawing office | Plumb line | [dev](../../../dev/dev-aide/screen/DevAide.xml) | Staff entrance | Tracing room |
| 23 | Model shed | Dollhouse facade | [gallery](../../../dev/example/screen/Gallery.xml) | Staff entrance | Model room |

The town shows both names of a house, as in “Counting house · Accounting”, unless the person [chooses one](../docs/Village.md#settings). Houses 1 to 4, 16 and 17 belong to The Square, 5 to 9 to Marketside, 10 to 14 to Waterside, 15 and 18 to Guildside, and 19 to 23 to The Works, behind the works wall, whose gates open together. A meeting place is drawn only where an administrator has bound a room to it. The names above are for that.

### What waits at each door

Each building has a doorstep basket, filled for the viewer alone. It holds one or more parcels. A parcel is one list of the app, counted by the app’s own service for that list ([world-state services](design-technical.md#101-world-state-services)), and selecting it opens the rows that were counted. A person with no open door at a building has no basket there. [How an app says what waits](../docs/Village.md#what-waits-at-a-door)

| Building | What the basket counts | The list it opens |
| --- | --- | --- |
| Clock house | What is overdue and what is due today in the person's task list | Commons › Tasks |
| Post loft | Unread mail and internal messages. Unheard voicemail | Comms › Inbox, and Calls |
| Market hall | Orders to approve in the stores this person works in | Commerce › Orders |
| Counting house | Bills awaiting approval in the chosen organization, for someone who may approve them | Accounting › Payables › Bills |
| Bargain hall | The person's open opportunities, open quotes, and orders awaiting approval or on hold | Sales › Opportunities, Quotes and Orders |
| Print yard | Unread approval notices, for someone who may approve | Marketing › Campaigns › Approvals |
| Mending porch | Open cases assigned to this person | Customer Service › Cases |
| Pattern store | Nothing. No record says who is finishing a product | — |
| Factors’ scales | Unread approval notices. The person's open purchase requests. For a buyer, their organizations' requests awaiting sourcing | Purchasing › Approvals, and Purchase requests |
| Receiving barn | Picklists, inspections and counts assigned to this person at the selected facility | Warehouse › Picklists, Inspections and Counts |
| Wheel mill | Work orders this person is on | Manufacturing › Work orders |
| Repair shed | Work orders assigned to this person | Maintenance › Work orders |
| Guild kitchen | Decisions waiting for this person. For someone who decides without a team, unread approval notices | People › My team, or Approvals |
| Proof yard | Work items assigned to this person, reviews waiting for them, and weeks to approve | Projects › Work items, Merge requests and Timesheets |
| Survey loft | Nothing. The business alerts that fire are on the signal mast inside, and open Insights › Business alerts, view Firing | — |
| Seal house | Checks not ready, for someone who may see them | Admin › Operations › Health |
| Works houses | Nothing. Their steps stay empty | — |

A notice leaves its list once it is read, whether or not it was decided. Where a facility or an organization has to be chosen first, the basket says so. A count that cannot be opened as a list is not shown.

### Emblem register

The emblem column is a register. An emblem belongs to one building. No other building carries it on the street, and no character in a neighboring house is shaped like it. Wheels, scales and presses are the ones to watch. The clock, the hoist, the wheel, the coin, the double chimney and the market arcade are the landmarks. The other emblems are quieter, and all of them read from above.

| Shape | Belongs to | Kept away from |
| --- | --- | --- |
| Wheel | Wheel mill alone | The Repair shed takes a ladder and mallet. The barn's specialist is a tally stick. The Winding house shows a governor's spinning balls and no wheel rim. |
| Scale beam | Factors’ scales alone | The barn weighs nothing on the street. Inside the counting house a balance is a decoration kind, never a sign. |
| Press | Inside the Print yard only | The Smithy's specialist is a proof stamp on an anvil. |
| Bird | The Post loft's dovecote, and the brass swallow at the gate | The counting-house pigeon is scenery and never carries a message. Messenger pigeons fly from the dovecote. |
| Lantern on a bracket | A meeting door | Never a door's state, a waiting count or a guide. The street lanterns stand on posts and only give light. |

## Staff rooms

At each threshold the visitor sees the arrival object on the clear centre floor. Stations stand clockwise from the left of the entrance in the order the work passes through them. Each table below lists a station, the menu sections whose books it holds, and its live readings with the [kind](design-world.md#decoration-kinds) of each in italics. A reading is drawn only for a viewer the owning service answers. The index cabinet holds every section in menu order, and a labeled cupboard holds Settings where present. A station none of whose sections a person has is plain furniture to them, and a secured bay stays shut. Home has the centre desk except where the sheet names a different default. A blank slip lies on a station for each quick-create entry the app offers there.

**A generated room.** A building with no hand-made interior is to get its room from this sheet: the stations and their sections as listed, placed on the shared floor, with the readings bound by name. An app with no sheet at all is to get one station per top-level menu section and its Home on the centre desk. Hand placement comes on top of that.

### 03 · Clock house / Commons

A row of seven day tiles runs under the clock. Inside, broad shallow drawers fit under a calendar drum.

Draw out today’s leaf. The desk opens [Calendar](../../mr-boss/screen/Commons/Calendar.xml) and shows the viewer's own events of today as the Calendar has them, from mantle.work.EventServices.get#FullCalendarData without the cancelled; Home’s card leaves out those that are over and each of a series. One they may not open has no link. The tasks and requests are counted by the finds of their lists, the notices by org.moqui.ui.NotificationServices.get#UserNotifications. A pendulum swings over the desk. [Home source](../../mr-boss/screen/Commons/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Day desk | `Calendar` | Today's leaf, one line per event of `eventsToday` · *slips* |
| Task pegs | `Tasks`, `Requests` | A coat for each task due today, of all that are open. Candle stubs for the overdue ones, and forms for the requests assigned to the viewer · *pegs*, *stack* |
| Bell desk | `Notifications` | The bell for notices not read, and a wax seal for `approvalCount` · *bell*, *flag* |
| Reading shelf | `Knowledge`, `Notes`, `Files` | — |
| Address cabinet | `Contacts`, `Vault` | — |

### 04 · Post loft / Comms

A dovecote roof stands over sorting holes. The first thing within reach is the incoming letter tray.

The slotted tray opens [Inbox](../../../base/basic-comms/screen/BasicComms/Inbox.xml), the default entry. The letters and the voicemail are what waits at the door, counted the same. A pigeon pecks on the pigeonholes. The Home book has the personal overview, and BOSS extends the BasicComms Home. [Home source](../../../base/basic-comms/screen/BasicComms/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Letter tray | `Inbox` | Letters not read. A flag where mail in the Outbox could not be sent · *tray*, *flag* |
| Pigeonholes | `Chat` | The chats with something unread, from org.moqui.chat.ChatServices.get#UnreadCounts. A direct message counts, and is not named · *tray* |
| Bell-pull and speaking tube | `Calls` | Missed calls (count#MissedCalls) on the pull, a sealed tube for each unheard voicemail · *bell*, *stack* |
| Warden's shelf | `Consent`, `Moderation` | — |

### 05 · Market hall / Commerce

Limewashed upper chamber on open timber posts. The public stall has an awning. The Orders desk faces the staff threshold.

Coins show payment holds in the viewer’s stores, all of them or those of the active organization, as Home has them. mantle.order.StoreOperationsServices.get#StoreWorkSummary counts.paymentHolds opens [Orders/Orders](../../mr-boss/screen/Commerce/Orders/Orders.xml) with attention=paymentHold; the other counts of the desk come from it as well, each with its filter of that list. Unpaid orders are not shown, since it counts only the newest. Who works in no store reads that. A basket bobs on its spring over the till. [Home source](../../mr-boss/screen/Commerce/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Orders desk | `Orders` | A wax seal for `toApprove`. Parcels for `toFulfill`. The coins. A knotted bundle for `stuckPlacements` · *flag*, *stack* |
| Display stall | `Merchandising`, `Promotions`, `Website` | A slip for each review to decide, for every reader, as on Home: with it the hall says something also to who sees no order · *slips* |
| Customer book | `Customers`, `Orders/Carts` | Abandoned baskets, by the same rule as the list of carts; Home's `openCarts` has the live ones too · *stack* |
| Till | `Reports` | A slate with the net sales of this month so far beside the whole month before, from ironstone.commerce.ReportingServices.get#HomePeriod. Stores in several currencies have no one figure · *trend* |
| Channel post | `Stores`, `Integrations`, `Reports/ChannelHealth` | One flag where a channel had an error in the last 30 days, from mantle.product.StoreChannelServices.get#ChannelHealth, for who operates them · *flag* |

### 06 · Counting house / Accounting

Black shutters and a brass coin on an iron arm. A larger coin stands on the ridge, so the house is found from the square, which it turns its back to. At the street counter a hinged writing slope meets the visitor’s hand.

The ruled staff ledger shows what customers owe past its date, from ironstone.accounting.HomeServices.get#Summary, for someone who may read receivables. It opens [Receivables/Collections](../../mr-boss/screen/Accounting/Receivables/Collections.xml). The room is [furnished by hand](design-world-interiors.md#06--counting-house). [Home source](../../mr-boss/screen/Accounting/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Receivables desk | `Receivables` | The ruled book for `arOverdue`, the invoices not paid for `invoicesUnpaid` · *stack*, a second ribbon for `arDue` · *amount* |
| Payables desk | `Payables`, `Approvals` | Bills under a weight for `billsReview`, bills in a clamp for `billsHeld`, a ribbon for `apDue` · *stack*, *amount* |
| Banking desk | `Banking`, `Payments` | The straightedge for `bankBalance`, a loose-coin tray for `unmatched` bank lines · *amount*, *stack* |
| Ledger table | `GeneralLedger`, `Tax`, `Budgets`, `Reports` | Unruled pages for `unposted`, a blotted page for `batchesFailed` · *stack* |
| Stores shelf | `Inventory`, `FixedAssets` | — |
| Period Close bay, secured | `PeriodClose` | Close pegs, one per check of mantle.ledger.CloseServices.get#Checklist for the month to close, and an hourglass that has run out · *progress*, *time left* |

### 07 · Bargain hall / Sales

Two facing gables shelter the offer desk. A customer can spread a quote on its sloping counter.

Inside, sealed offer tubes show Quotes to send. mantle.sales.SalesWorkspaceServices.get#SalesHome supplies the quotesToSend counter. Open its ready listPath with its parameters as Home does. Scope to the organizations of the person, all of them as Home has them, and to Sales capabilities. Every counter below comes from the same service with its own listPath. [Home source](../../mr-boss/screen/Sales/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Lead bench | `Pipeline/Leads`, `Accounts` | Calling cards for `leads` · *stack* |
| Handshake board | `Pipeline` | A slip per opportunity of `myOpportunities`, candle stubs for `pastClose` · *slips*, *time left* |
| Offer desk | `Quotes` | The sealed tubes. A request tray for `quoteRequests`. Candle stubs for `quotesExpiring` · *stack*, *time left* |
| Order rail | `Orders`, `Agreements` | A tied bundle for `ordersBlocked` · *stack* |
| Tally shelf | `Reports` | — |

### 08 · Print yard / Marketing

A rack of drying broadsides hangs above the porch. A press bed and calendar rail sit in the back.

Hang one dated broadside per visible upcoming row from mantle.marketing.MarketingWorkspaceServices.get#Upcoming. It is a link where the app's `sharedLinks` have the page of its route for this viewer, as on Home; a send is not for every reader. The press book opens [Content/BlogPosts](../../mr-boss/screen/Marketing/Content/BlogPosts.xml) to write or review permitted WikiBlog articles. The cards of get#Home supply the counts below, each with its own available, not available or failed state, except where another find is named. A hand press as high as a person stands at the end of its bench, in sight from the door, and prints a sheet by itself now and then. [Home source](../../mr-boss/screen/Marketing/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Drying rack | `Campaigns`, `Promotions`, `Calendar` | The dated broadsides. Proofs for the `campaigns` running · *slips*, *stack* |
| Roll shelf | `Audiences`, `Leads` | — No list shows which members `audienceChanges` counts |
| Press | `Content`, `Campaigns/Approvals` | A wax seal for the approval notices not read, as at the door and for the same people · *flag* |
| Post table | `Sends`, `Automations` | Bundles for `dueSends`. Returned letters for the sends with a failed or uncertain delivery, by the find of their list; Home's card counts deliveries · *stack* |
| Ticket desk | `Events`, `Surveys` | A cask filled to the places taken, of all at the events to come (`registrations`) · *level* |
| Tally shelf | `Reports` | — |

### 09 · Mending porch / CustomerService

A darned canvas awning marks the help counter. Shallow cubbies just inside hold individual case slips.

The owner’s slip rack shows the cases returned in cases by ironstone.customerservice.CaseServices.find#Cases using the Home My cases filter. The other piles are its views, over the queues that the viewer sees; who sees none reads that. The front counter opens SupportHome, and Grok the Rock stands on it. [Home source](../../mr-boss/screen/CustomerService/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Slip rack | `Cases` | The viewer's own cases · *slips* |
| Unclaimed basket | `Cases`, by queue | Totes for the unassigned, candle stubs for the overdue. `breachedCount` has no list of its own and is not shown · *stack* |
| Returns shelf | `Returns`, `Orders` | Parcels for the returns to authorize, by ironstone.customerservice.ReturnServices.find#Returns · *stack* |
| Pattern book | `Knowledge` | — |
| Rota board | `Availability`, `Approvals` | — |
| Customer book | `Customers`, `Reports` | — |

### 10 · Pattern store / Products

Stepped sample drawers under a sawtooth ridge. One conspicuously blank price tag hangs from the central cabinet.

The half-finished patterns are the products that miss a required field: ironstone.products.CatalogServices.get#CatalogSummary, summary.incomplete. They open [CatalogChecks](../../mr-boss/screen/Products/CatalogChecks.xml) with the parameters of Home's Incomplete card, which has a row for each missing field. The tag twirls on its rail. [Home source](../../mr-boss/screen/Products/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Sample cabinet | `Products`, `Categories` | Half-finished patterns for `incomplete`, jars for `discontinuingSoon` · *stack* |
| Measure drawer | `Features`, `Units` | — |
| Tag rail | `Prices`, `SupplierPrices` | — |
| Paper drawer | `Documents` | — |

### 11 · Factors’ scales / Purchasing

A scale beam with its pans stands on the ridge. On the public side the supplier has a writing ledge. Inside, two quote trays balance.

The slips on the spike are the viewer's own open requests. The rest comes from ironstone.purchasing.BuyerServices.get#Home, for the active organization or all of the viewer's, each count with the view of its list that Home's card opens. The beam opens [Sourcing/QuoteRequests](../../mr-boss/screen/Purchasing/Sourcing/QuoteRequests.xml) with view=compare. Scales tip on the landing window, and a ring is let into the floor for what is weighed. Not shown are `shortfallCount`, which has no list of just these, `quoteExpiringCount` and `draftCount`. [Home source](../../mr-boss/screen/Purchasing/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Requisition spike | `Requests`, `Replenishment` | The viewer's slips. For a buyer, forms for `unsourcedCount` · *slips*, *stack* |
| Quote trays | `Sourcing` | The beam: `quoteCompareCount` against `quoteDueCount` · *balance* |
| Order desk | `Orders`, `Approvals`, `Agreements` | A wax seal for the approval notices not read, as at the door. Tubes for `unsentCount`. Cards for `unacknowledgedCount` · *flag*, *stack* |
| Landing window | `Receiving`, `Returns` | Candle stubs for `lateCount` · *stack* |
| Bill chute | `Bills` | Bills under a weight for `heldCount` · *stack* |
| Supplier roll | `Suppliers`, `Performance` | — |

### 12 · Receiving barn / Warehouse

A cantilevered jib at the landing, a broad staff threshold on the street. From the entry the sling hangs to the left of the open floor.

The working sling shows the purchase receipts expected at the selected facility, with a tag for those overdue. It opens [Receiving/Receipts](../../mr-boss/screen/Warehouse/Receiving/Receipts.xml). Every queue has its own station in the order goods move. The room is [furnished by hand](design-world-interiors.md#12--receiving-barn) and is the largest. [Home source](../../mr-boss/screen/Warehouse/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Receiving stand | `Receiving` | The working sling, with its notched late tag · *stack* |
| Inspection table | `Inspection` | Open inspections · *stack* |
| Roped cage | `Inventory`, assets | A pile in quarantine and one on hold · *stack* |
| Putaway barrow | `Receiving`, putaway | Items to put away, with a tag for those since before today · *stack* |
| Rack wall | `Locations`, `Inventory`, `Transfers` | A tabletop miniature of the facility's racks. Open transfers · *model*, *stack* |
| Picking rails | `Picking` | Open picklists. Tags for the order lines short of stock · *stack* |
| Packing trestle | `Shipping`, pack | Flat cartons for the shipments to pack · *stack* |
| Shipping desk | `Shipping` | Packed shipments to send · *stack* |
| Returns bay | `Returns` | Approved returns · *stack* |
| Counts locker | `Counts`, `Reports` | Open counts · *stack* |
| Handheld cradle | `Handheld` | — |

### 13 · Wheel mill / Manufacturing

Wheel rim in profile above a little spillway. Inside, gray stone stands between oak posts, belts hang from the shaft on the wall, and the centre is a bench with jig blocks. The gear on the line shaft turns now and then.

Jigs on the bench stand for work in progress in the plant that is chosen in Manufacturing, or in all of the person's plants while none is. ironstone.manufacturing.HomeServices.get#Home, summary.inProgressCount, opens [WorkOrders/Find](../../mr-boss/screen/Manufacturing/WorkOrders/Find.xml) with statusId=WeInProgress. Of the orders that wait for materials, only the open ones due first are looked at; where Home says that there are more (`shortTruncated`), the sentence says so, and that none waits is said without a zero. A figure of its kpis opens the page that Home opens for it, a report or, for the hours booked, Planning › Capacity, which has them by work center for the same days; one that could be worked out only in part is a failed reading. The outside wheel turns at the same pace on a holiday. [Home source](../../mr-boss/screen/Manufacturing/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Planning table | `Planning`, `Approvals` | — |
| Pattern wall | `BillsOfMaterials`, `Routings` | — |
| Jig bench | `WorkOrders`, `ShopFloor` | The jigs. An hourglass that has run out for `lateCount`. Empty outlines on a shadow board for `shortCount` · *stack*, *flag*, *pegs* |
| Line shaft | `WorkCenters` | Two dials for the `utilization` and `oee` of kpis, not there while there is nothing to work them out from · *level* |
| Proving bench | `Quality` | A tray of samples for the open inspections. A scrap cask filled to `scrapRate` · *stack*, *level* |
| Finished shelf | `Reports` | Finished pieces for `completedCount` this month · *stack* |
| Out-work door | `Subcontracting` | — |

### 14 · Repair shed / Maintenance

A ladder leans on a patched roof on Mill Lane, across from the counting house, with an outsized mallet over the door. Inside, ladders and coils hang over a floor of old brick, and the grindstone on the round board turns now and then.

Waiting hooks show unassigned work orders, over all of the person's organizations as Home has them, or of the one asked for. mantle.work.MaintenanceReportServices.get#MaintenanceHome, counters.unassignedCount, uses the unassigned link from Home into [WorkOrders/Find](../../mr-boss/screen/Maintenance/WorkOrders/Find.xml). Where it stopped counting (`capped`, `pmCapped`) no number is known. The outages and the bookings are over all of the person's organizations also where one is asked for, as their pages are, and say so. Who sees only the work assigned to them has the numbers of just that. [Home source](../../mr-boss/screen/Maintenance/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Request hatch | `Requests`, `Scheduling` | Letters for the requests nobody has looked at. Cards for the bookings to decide · *tray*, *stack* |
| Hook board | `WorkOrders` | The waiting hooks. Red-rag tools for `highPriorityCount`. Candle stubs for `overdueCount` · *pegs*, *stack* |
| Round board | `Preventive`, `Procedures` | An hourglass that has run out for `overduePmCount`, blank slates for `unknownMeterCount` and pages for the procedures in draft · *flag*, *stack* |
| Plant table | `Equipment`, `Facilities` | The outline of a tool for each outage that is open · *pegs* |
| Tally shelf | `Reports` | — |
| Mender's desk | Home | The work orders the person is on · *slips* |

### 15 · Guild kitchen / People

A low chimney and a long table with a place left clear near the door. Inside, copper pots hang over red and cream tiles, a tiled hearth keeps the reports warm, and the kettle on the desk steams now and then. The purse cupboard has a corner of its own behind a screen.

The decisions folio opens [MyTeam](../../mr-boss/screen/People/MyTeam.xml), whose lists show what mantle.humanres.PeopleServices.find#DueWork counts with kinds=decision. The missing timesheets and the decisions are over all of the viewer's organizations also where one is asked for, as their pages are, and say so. Nothing here tells of pay, of health or of anybody's absence, and nobody is named. Private payslips stay on their owning screens. [Home source](../../mr-boss/screen/People/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Coat pegs, by the door | `Time` | The viewer's own peg, coat on or off, from mantle.humanres.AttendanceServices.get#MyClock; there is none for someone who does not clock in. Slates for the timesheets of last week that are missing, for who follows them · *pegs*, *stack* |
| Long table | `Employees`, `Staffing` | A mug for the people in the viewer's directory, empty chairs for the vacant positions, cards for who joined in the last 30 days · *stack*, *pegs* |
| Decisions folio | `MyTeam`, `Approvals` | The folio and a wax seal for the decisions that wait for the viewer · *flag* |
| Growth shelf | `Development`, `Performance` | — |
| Tally hearth | `Reports` | — |
| Purse cupboard, behind the screen | `Payroll`, `Expenses` | — |

### 16 · Proof yard / Projects

Two squat chimneys enclose a bright side court with an anvil at its centre. The public smithy faces a proof bench, the staff door a trestle and work board.

The folded proofs on the code rack are the reviews that wait for this person, where the build hosts repositories. They open [Code/MergeRequests](../../mr-boss/screen/Projects/Code/MergeRequests.xml) with list=waiting. The room is [furnished by hand](design-world-interiors.md#16--proof-yard). [Home source](../../mr-boss/screen/Projects/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Work board | `WorkItems`, `Requests` | Slips for `myOpen`, the first five by name, candle stubs for `overdue`, tags for `dueWeek` · *slips*, *stack* |
| Trestle | `Projects`, `Resources` | Milestone posts for `milestonesSoon`, a flag for `projectsAtRisk`, for managers · *stack*, *flag* |
| Code rack | `Code` | The folded proofs for `reviewsWaiting` · *stack* |
| Time desk | `Time`, `Billing` | An hour candle burned to `hoursWeek` of `expectedWeek`. A sandglass that runs while the viewer's timer runs (mantle.work.TimesheetServices.get#Timer). A wax seal for `timesheetsToApprove` · *level*, *flag* |
| Reports | `Reports` | — |

### 17 · Survey loft / Insights

A sighting frame cuts a notch in the roof. Inside, charts of the stars hang on walls as dark as the night between pale posts. The attention rack stands in the middle, on a compass rose painted on the planks, with Survey Glass, the mirror, beside it.

The attention rack has the cards of ironstone.insights.RegistryServices.get#Attention with open work on them, each with its owner, its text and its own page; those that Insights marks as only totals (posted entries, active SKUs, variants: `isTotal`) are left out. They are never added up: what is said is how many cards have open work on them, and how many could not be read. [Home source](../../mr-boss/screen/Insights/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Attention rack | Home | The owners' cards, the first five · *slips* |
| Signal mast | `Alerts` | A flag that is up while a business alert fires whose state the viewer may know, from org.moqui.report.ReportServices.find#FiringAlerts · *flag* |
| Chart table | `Dashboards`, `Panels`, `Playlists` | A slip for each dashboard the viewer has starred · *slips* |
| Route table | `Flows` | — |
| Report press | `Reports`, `ReportBuilder`, `SavedReports`, `ScheduledReports`, `ManagementDigest` | Blotted sheets for the viewer's own scheduled reports that failed on their last run or wait to be resumed after they were handed over, for who may schedule one · *stack* |
| Reckoning grid | `CalcGrid` | — |

### 18 · Seal house / Admin

A key-shaped finial, and inside red damask over walnut and boards full of keys. A shallow tray holds the seal dies; every die has its own impression, and one that is cracked is a job that failed. The key on the courier desk swings now and then.

Each reading is for who looks after it, by the permission its own list asks for, and opens that list: org.moqui.admin.OperationServices.find#JobRuns and find#Messages with state=failed, org.moqui.admin.ReadinessServices.get#Readiness with state=notReady, mantle.party.IdentityServices.find#Invitations with state=pending, and org.moqui.admin.DataTransferServices.find#ImportRuns with state=partial. The backup is among the checks. Failed sign-ins have no reading, as no page of Admin lists just these. System and Tools each require their own grant. [Home source](../../mr-boss/screen/Admin/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Die tray | `Operations` | The cracked dies for the runs of jobs that failed. A seal for the checks that are not met · *stack*, *flag* |
| Key board | `Users`, `Access`, `Security` | Letters for the invitations nobody has accepted · *tray* |
| Record chest | `Audit`, `Data` | Blotted sheets for the imports that have rows left to correct · *stack* |
| Courier desk | `Integrations`, `Protocols` | Tied bundles for the messages that failed · *stack* |
| Perch | `Agents` | — |
| Works door | `System` | — |

### 19 · Winding house / system

A copper governor under a low cupola. The first instrument is an engraved clockwork inspection plate.

Static inspection book opens [Monitor/Metrics](../../../base/tools/screen/System/Monitor/Metrics.xml). Home is the runtime dashboard. SYSTEM_APP and the actual section authorization control the door and the book. Keep operational state inside. [Home source](../../../base/tools/screen/System/Home.xml)

| Station | Sections |
| --- | --- |
| Inspection plate | `Monitor`, `ThreadList`, `Visit`, `Cache`, `PushHealth` |
| Key cabinet | `Access`, `Security`, `Certificates`, `Vaults`, `Audit`, `Constitution` |
| Governor | `Instances`, `Conf`, `Components`, `Resource`, `Operations` |
| Record vault | `Data`, `EntitySync` |
| Courier rack | `Integrations`, `Protocols`, `EdgeClients`, `EdgeNode`, `ChatBridges`, `ChatStickers`, `MeshAdmin`, `Print` |
| Speaking engines | `Llm`, `SelfAudit`, `Voice`, `TerminalSessions` |

### 20 · Instrument shop / tools

Set square on the lintel. Inside, white glaze and pale blue, rules and gauges on the walls, a level drafting table and a plain grid of drawers. The metronome on the desk swings now and then. It holds books alone.

The gridded rule opens [Database/Overview](../../../base/tools/screen/Tools/Database/Overview.xml) from the same source as the Home shortcut, with TOOLS_APP. The Load book follows its extra LOAD_RUNNER condition. [Home source](../../../base/tools/screen/Tools/Home.xml)

| Station | Sections |
| --- | --- |
| Drafting table | `Database`, `Schema`, `Sql` |
| Sample drawers | `Data`, `Etl` |
| Test bench | `Service`, `RestApi`, `Load` |
| Gauge wall | `ArtifactStats`, `StatusFlows` |

### 21 · Picture gallery / dashboards

Three empty gilt frames in the pediment. Inside, gilt frames hang on dark walls, and the one on the catalog easel hangs crooked and sets itself straight now and then.

The desk opens [Home](../../../base/tools/screen/Dashboards/Home.xml) for DASHBOARDS_APP. A bound sign reads org.moqui.report.ReportServices.render#Dashboard only for a viewer entitled to the selected definition. [Home source](../../../base/tools/screen/Dashboards/Home.xml)

| Station | Sections | Readings |
| --- | --- | --- |
| Catalog easel | `Playlists` | — |
| Framing bench | `Panels`, `Annotations`, `CalcGrid` | — |
| Pigment shelf | `Datasets`, `Explore`, `Analysis` | — |
| Hanging schedule | `Alerts`, `Schedules`, `Reports` | A bell that has rung while an alert fires whose state the viewer may know, from org.moqui.report.ReportServices.find#FiringAlerts · *bell* |
| Store room | `GitSync` | — |
| Curator's desk | Home | — |

### 22 · Drawing office / dev

A plumb line hangs from an unfinished gable, and another on the proving easel inside, where it swings now and then. The walls are as blue as a blueprint, the boards long and pale, and a tracing board leans at the window.

Overview has the centre table, with rolled plans for the changes of the site that are not published, where there is a site component whose repository git can read, and a bell that has rung while a restart is waited for (*stack*, *bell*), both from org.moqui.devaide.WorkspaceServices.get#Overview. The tracing frame opens [Artifacts/Search](../../../dev/dev-aide/screen/DevAide/Artifacts/Search.xml). Keep the dev component and Dev AIDE screen grants on the entrance. Without the dev-aide component its place is a garden. [Overview source](../../../dev/dev-aide/screen/DevAide/Overview.xml)

| Station | Sections |
| --- | --- |
| Story shelf | `Requirements`, `ExistingSystem` |
| Plan chest | `UiDesign`, `TechnicalDesign` |
| Tracing board | `Implementation`, `Workspace`, `Artifacts` |
| Proving easel | `Review` |
| Roll rack | `Repositories`, `Book` |
| Ticket spike | `Boards`, `Tasks` |

### 23 · Model shed / gallery

A dollhouse-size facade sits above the door. Inside, small houses stand on every wall and the drawers are painted as a toy box is. The windmill on the desk turns now and then. It holds books alone.

The model table opens Landing, the gallery’s default. The other pattern drawers open the matching archetype. The gallery needs its ADMIN grant. Without the example component its place is a garden. [Home source](../../../dev/example/screen/Gallery/Landing.xml)

| Station | Sections |
| --- | --- |
| Page drawers | `List`, `Detail`, `Record360`, `Report`, `Board`, `Lanes`, `Calendar` |
| Work drawers | `Task`, `Wizard`, `Editor`, `Handheld`, `Split` |
| Part drawers | `Dialog`, `Panel`, `Message`, `NavCards`, `Views`, `Widgets` |
| Model table | `Landing` |

## Front counters and civic rooms

A person who may use an app opens it at its door, and can go in. Anyone else goes into the front office, where the building has one. The Cashier’s slope and the Public smithy are built, and read nothing yet. The other rows are plans.

The public key is the PASS app, resolved against the site that the setting `three@pass-site` names. Without a published site the counters are closed. A counter opens its page in a tab of its own, and in the framed window once PASS names the origins that may frame it. Deeper links are the owning screen's to make. Keep invitation tokens in the page that received them. Later a counter can show a personal reading. It goes through the PASS operation its page uses, which decides what the reader may see. Until then the counter has its engraved label alone. Each counter is to have a bell, and ringing it raises the flag behind the pane. [Public app surfaces](../../mr-pass/README.md) · [Transport operation to service mapping](../../mr-pass/service/pass/Schema.js)

| Place and arrival | Furniture, sections and destination | Audience and source |
| --- | --- | --- |
| **01 Gatehouse** · two towers with the gate open between them, a low map table just inside on the right | Account book for sign-in, account home, preferences and Git access. A calling-card stand opens a selected Members profile, and a second leaf lists Sites. A blank calling card invites the visitor to select a member on a page that offers one. | Each installed mount decides what can be visited. Account uses its own signed-in hub, Members uses an eligible selected member, Sites its own listing policy. The public directory carries no roll of people. [Account](../../mr-pass/screen/Account/Home.xml) · [Members](../../mr-pass/screen/Members/MemberDetail.xml) · [Sites](../../mr-pass/screen/Sites/List.xml) |
| **02 Forum steps** · a low semicircle opens off the gate road, beside a roofed reading desk | A broadsheet offers **Open Forum** at Topics. The reading desk under the Ceiba offers **Ask Hai Ikthiss**. A filing rail offers Categories, Tags, Search and Guidelines. Personal bookmarks, drafts, messages, compose and moderator tools are in the real forum under its grants. Return through the lower porch or enter the Speakers’ room. | Published site and category visibility, membership and moderation apply. Desk source is the ordinary forum Topics view. [Topics](../../mr-pass/screen/Forum/Topics/List.xml) |
| **05 Market stall** · pick a sample off a folded awning | Shop book opens published categories, products and search. Basket, checkout, orders, payment methods, addresses, downloads and subscriptions belong to the shopper in the real site. | Only published store catalog on a public placard. Personal cart and payment pages stay with the session. [Shop Home](../../mr-pass/screen/Shop/Home.xml) |
| **06 Cashier’s slope** · green-ribboned invoice book | “My invoices” opens the list. A customer follows the invoice’s own pay link. Counterfoil sits at the right end of the slope. | Signed-in site contact for the customer(s) they were invited to represent. The list uses findInvoices. [Invoices](../../mr-pass/screen/Billing/Invoices.xml) |
| **07 Quote counter** · one clean sheet under a brass weight | “My quotes” opens quotes, then the chosen offer and the site's response form. Orders and delivery use the customer’s Orders page or the supplied invitation. | findSalesQuotes for this signed-in contact and site. Token-specific offers require the actual invitation. [Customer quotes](../../mr-pass/screen/Sales/CustomerQuotes.xml) |
| **08 Broadside rack** · a printed invitation facing the gate | Subscribe, published landing pages, forms and event registration from the selected publication or offer. Email preferences belong at Account. The staff press upstairs has the current Blog posts desk. Reserve its public Blog hatch for a future mount. | getMarketingPublication for the site and chosen list. Exposure of an event or form follows its own publication. [Subscribe](../../mr-pass/screen/Marketing/Subscribe.xml) · [BOSS blog desk](../../mr-boss/screen/Marketing/Content/BlogPosts.xml) · [PASS publishing design](../../mr-pass/plan/design-forum.md) |
| **09 Help counter** · a rack of mending patterns | Beside the pattern rack, **Ask Grok the Rock** opens a private conversation. **Open Support** leads to Support Home for articles, My cases, My returns and the site's case/return forms. An invitation to rate a case goes straight to its real Feedback page. | getSupportHome for the current site and reader. The street sign is the darned sleeve with a plain label. [Support Home](../../mr-pass/screen/Support/SupportHome.xml) |
| **11 Supplier ledge** · scale beam over a writing slope | Supplier Home takes the supplier to quote response, order acknowledgement or bill upload. A small bill chute stays here even though Accounts later processes the bill. | getSupplierHome under the current site, contact or valid token. Only the real form submits. [Supplier Home](../../mr-pass/screen/Supplier/SupplierHome.xml) |
| **16 Public smithy** · issue slips hang beside the two-leaf proof book | The slips search the issues, the proof book and the check tags the merge requests, and the shelf opens Smithy. Issues, merge requests, files, checks, releases and Docs of a repository, and all settings and moderation, are in the real Smithy. | Selected site, feature, repository and record grants. [Proof yard](design-world-interiors.md#16--proof-yard). [Repository screens](../../mr-pass/screen/Smithy/RepositoryDetail.xml) |

## Lots and other installed entries

The plan holds six spare lots, A to F. A building is to arrive on one as a mod: a component with an app of its own names the district and house type it wants, and Millrace gives it the first free lot that fits ([lots](design-technical.md#173-lots-slots-and-generated-rooms)). The first is to be a coach house for Marble ERP in Marketside.

The directory ends with **Other apps**, the ordinary launcher entries available to this viewer that have no building. Maps is the first of them. Marble ERP and its My Account are optional neighbors outside THREE's division scheme. Marble ERP opens its dashboard, and My Account its User section, which is not the PASS Account counter. [Marble mounts](../../mr-marble/MoquiConf.xml) · [Marble bays](../../mr-marble/screen/marble.xml) · [My Account](../../mr-marble/screen/MyAccount.xml)

BOSS mounts BasicComms screens in Comms and suppresses the second launcher tile. The post loft therefore offers one Comms entrance. AppList, ScreenTree and Terminal remain reachable through the shell to users who have them. [BOSS mounts](../../mr-boss/MoquiConf.xml) · [BasicComms mounts](../../../base/basic-comms/MoquiConf.xml) · [Shell screens](../../../base/webroot/screen/webroot/apps)
