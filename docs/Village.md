# The village

Millrace is a second way to the apps a user already has: a town in which each house is an app. Its pages show the same houses
with the same names, the same doors and the same numbers of what waits.

| Page | What it is |
| --- | --- |
| `/qapps/village/Map` | The town from above. It needs no 3D |
| `/qapps/village/Town` | The town in 3D, walked with a small figure |
| `/qapps/village/Town?room=<house>` | The room behind a door, in 3D: `barn`, `counting`, `clockhouse` and so on |
| `/qapps/village/Directory` | The directory: all places as a list. A terminal, plain HTML and the page's own print show it in place of the map and the town |
| `/qapps/village/Room?house=<house>` | A room as text, with the same sentences. A terminal and paper show it too |

A page's own print is the one with `renderMode=html-print`. What the browser prints is the page that is open: of the map the map
itself, as it stands on the screen and as large as the sheet has room, under its title, and after it, where *Paths* is open, all
of its list; of the town and of a room in 3D the names of what is there, as a list.

`/qapps/village` opens the map, or the town for a user who was there last. The village is for administrators and for the
staff in the group `THREE_WORLD_USERS`, but for a child's account
([who may enter](security/Attack-Surface-Apps-THREE.md#who-may-enter)). A customer or a supplier can be let in as a
[visitor](#visitors), who has the streets and the counters. No task needs it: whatever a house opens is an
ordinary screen of its app, with that app's rules.

## Using the town

Choose a name, and its app opens at once; the figure goes to the house meanwhile. To walk instead, click the ground or a
house, or use the arrow keys. A long way is cut short, unless *Walk all the way* is chosen in the settings.

| Key | Does |
| --- | --- |
| Enter | What the prompt at the bottom says: open the app, look at a thing, open the map |
| Arrow keys, W A S D | Walk; with Shift, run |
| Q, E | Turn the view |
| +, - | Nearer, further |
| G | Go into the house you are at, and out again |
| M | The map |
| P | The paths of the business: which of them are shown |
| O | The other people here |
| L, V | Talk: hear who is near, and your own microphone. The first press in a visit opens *Talk* |
| Ctrl or Cmd with Shift and M | Your microphone off, also while you write in a field or have a dialog open |
| K | Knock at a door that is shut to you, a meeting door too, or ring the bell of a counter |
| 1 to 5 | Open a record of the satchel |
| N, B, T | On a guided walk: the next stop, the stop before, and the page to try |
| Z | Undo what was just done, while that is offered |
| Tab | The names near you, the nearest first, and the job board and the notice board while they say something. The view turns to each house |
| Esc | Close what is open over the town, the last first |
| ? | The list of the keys |

With the pointer a drag turns the view and the wheel zooms; on a touch screen there is a stick to walk with, a pinch
zooms, and the compass at the top opens the small map and the rest.

- **The line at the top** says where you are: the town, the district, and the house or street. Each part leads there.
- **The small map** shows the doors, what waits and the landmarks. Click a place on it to go there, or pick one with the
  arrow keys and press Enter.
- **Directory** has every house, also those far from you, whose names are not over the town.
- **An open app** lies over the town. The button at its left, or under it on a phone, leads back to the house. The buttons below it are for what goes with
  the page: into the satchel, and [who is near](#talking-to-who-is-near).
- **A call** stands beside the town as it does beside any page, and goes on as you walk, open an app or go into a room. The town,
  a room and an open app have the rest of the window.
- **The tray and Assist** may lie over the town. The person in the street, or the room, is then in the middle of what they leave of it,
  except on a phone, where they leave nothing.
- **More** (…) chooses how much lies over the town, and has the keys, the settings and the way out.

Names stand over the houses you can see. Where there is no room for all, those of open houses come first; one without room is
a dot, or the number of what waits.

### Your day, your way and your satchel

At the left of the town stands what is your own. On a phone and in a room it is one line, and the button beside it opens the rest.

- **Where you work**: the organization and, for who has Warehouse, the facility. It is what the apps have as chosen. Where there is another to
  choose, the line leads to the page where that is done, Accounting's Home for the organization and Warehouse's for the facility, and you stand where
  you stood after it. Who has not that app is told where they work and no more.
- **Your day**: how many of your tasks are overdue and due today, how many other things the day has (events, and what waits for you in the
  apps), and the first three of them all, what is overdue in front. The door of the Clock house counts your whole task list in Commons, which
  also has the tasks you gave to others or follow. A line opens its item, and *More* the *Today* of the tray, which has all of it. What is due is read again after five minutes, and as you come back from a page.
- **The way**: the arrow beside a line leads you to the house of its app without opening it, and so does having opened it. The way is said as
  name, direction and distance, and lies as dots on the ground up to the door and on the small map; on a phone the compass points there. In
  the room of that house it leads on to the station that has the page.
- **The satchel** holds five records you want at hand. Put one in with the satchel beside a page that lies over the town, where the page is of one
  record, or from a slip of the job board. It keeps no more than which record it is: its title is read as you may see it now, and one that
  you may not see any more is gone from it.

What could not be read is told as that, with *Try again*; what was read before stays, with its time.

The directory has the same as text, first on the page. There a record can be taken out of the satchel and not put in.

### Guided walks

A guided walk leads you from stop to stop, and says at each in a sentence what is done there. There are seven: *First visit*, *Warehouse
round*, *Contributor's way*, *By the keyboard*, and one along each path of the business. They are under the small map (in *More* where that is hidden), on the map under
*Paths*, and in the directory, where a walk can be read as well as begun.

At a stop stand its sentence, what waits there on the handcart, with its list, and *Try it*, the page of the app that is used there. *Go in*
leads to the station in the room, where the house has one that is yours; who has no more of the house than its front is told so, and the
button names that: *Go in: Front office*. *Next* and *Back* go on; the stop is also said to a screen reader, and nothing is
said of the place before its sentence has been heard. An app that is not open to you stays a stop, and says so, or that its front is open to
you. The numbers of the stops are those in the paving: a house behind the shut gates of the works is told between two of them, without one. Close a walk to leave it: it is kept where you were, on every device, and goes on from there.

### What you can do from here

A few things are done without the page of the app, each by a button and none by walking into something:

| Where | What | Undo |
| --- | --- | --- |
| A slip of the job board | *Take it*: the case or the work order is assigned to you | A case, until someone changes it |
| The time desk of the Proof yard | *Start the timer* on one of your own work items, or stop the one that runs | A start, for less than a minute |
| The coat pegs of the Guild kitchen | *Clock in* or *Clock out*, whichever your time clock says is next. It asks first | None |

What was done is told in a line, which a screen reader hears too, with *Undo* while it can be taken back; who does it by the keyboard is at
*Undo* then. Where the app refuses, the line has its words. What you may not do is not offered at a station. The buttons are on the room as
text, beside the map and in the directory too.

### Closed houses and the works

A house with closed shutters is an app that is installed and not open to you; where its room has a front for everybody, the names, the map
and the directory say that its front is open to you. A garden is a lot with no house on it.

The tools of the framework (System, Tools, Dashboards, Dev AIDE, Gallery) stand together in **The Works**, a walled yard behind the
square with two gates. If one of them is open to you, so are the gates. If none is, the gates are shut and nobody walks through: one
name, *The works*, stands for all of them, in the town, on the map and in the directory, and the way to a house there ends at the gate,
which says that they are not open to you.

### The paths of the business

*Paths*, under the small map and on the map, shows how the work goes from house to house. Each path is turned on and off by itself:

| Path | From house to house |
| --- | --- |
| Procurement | A product and who supplies it, the order to the supplier, its receipt, the bill |
| Improvement | A plan and its tasks, the design and what is built from it, materials out of stock, the product made of them, back in stock, and the equipment kept running |
| Distribution | A campaign, the store, the order, its shipment, the invoice, help and returns |
| Full walk | The three in that order, with their stops counted through. It turns them all on and off, and turning one of them off turns it off |

A path has its own color, its own dashes and its own lane at the right of the street, so two that share a street lie beside each
other all along it, and one that comes back by the way it went has a line for each way. No line runs into a house. Without color they
are told by the dashes: Procurement is a line of dots, Improvement one of dashes, Distribution one of long dashes with a dot between
them, and what joins them in the full walk a short dash now and then. The arrows say which way the work goes. On the map, on the small
map and in the streets the lines lie under names, people and houses, and nothing on them can be clicked.

Each stop has a number, in a shape of its path: a square, a circle or a tag with a corner cut. In the town it stands with the
name of the house and on a plate in the paving before the door, where a 6 and a 9 have a line under them; on the map it stands
at the door. A house where a path comes twice has two. Where a map has no room for the number its shape stands there alone; the
lists and the spoken names have all numbers. On the map the panel lists the stops of what is on, each with what is done there; a
click on one shows its house and opens nothing. The directory lists the stops of every path, whether it is on or not.

What is on is kept for you, and is the same on the map and in the town. No path is on until you turn one on. A house where the app
is not open to you is a stop like any other, and says so; only one behind the shut gates of the works is left out. An app that is not
installed is no stop, and a path with fewer than two stops left is not offered. So Improvement goes by Dev AIDE only where that is
installed.

### What stands in the street

| Where | What it says |
| --- | --- |
| A **handcart** at a stop of a path, with the mark of the path on its post | What waits there to go on to the next house: orders a supplier has not acknowledged, purchases due at the landing, receipts without a bill, bills to pay, work orders without their materials, stock to put away, picklists, unpaid invoices. The load is small, usual or high, and a red tag says that some of it is late. An empty cart says that nothing does |
| The **job board** on the square | A slip for each case and work order of your queues that nobody has taken, eight at most, and a sheaf at its side where there are more |
| **Bunting** over the square | Pointed flags for an event of today that is for everybody; swallow-tailed flags and lanterns for a holiday of your own |
| The **terrace** on the ridge | The banner of the organization you work in, rolled up where that is all of yours; an hourglass that has run out where a month is over and you may close it; and for an administrator a beacon that burns higher the more checks are not ready |
| A **sign** | One number of a dashboard that you may read |
| The **notice board** on the square | The day, the terrace and the signs in words, each sign with where its number is from and of what time |

Click one of them, or walk to it and press Enter: its card has the sentence and the list with just what was counted. What stands on the ridge is
read from where you are. Where something could not be read a folded trestle stands on the cart, or beside the job board, the hourglass or the
beacon, and the card says so. The barn's hoist carries what the cart at the landing has. The carts stand there whether their path is shown or
not, and of an app that is not open to you the cart is always empty.

The same is text beside the map, under *Street*, and in the directory: what is on a cart at the stop of its path, and the rest below the
paths. It is read again after a minute to ten, as each app says, and never while a page lies over the town.

### Going into a house

Every house with an app has a room: the Clock house (Commons), the Post loft (Comms), the Market hall (Commerce), the Counting house
(Accounting), the Bargain hall (Sales), the Print yard (Marketing), the Mending porch (Customer Service), the Pattern store (Products), the
Factors' scales (Purchasing), the Receiving barn (Warehouse), the Wheel mill (Manufacturing), the Repair shed (Maintenance), the Guild
kitchen (People), the Proof yard (Projects), the Survey loft (Insights) and the Seal house (Admin), and of the works the Winding house
(System), the Instrument shop (Tools), the Picture gallery (Dashboards), the Drawing office (Dev AIDE) and the Model shed (Gallery).
*Go in* is beside *Open* in the prompt, and is the small door on the house's name, here and on the map. The door at the front of the room leads
out, and so do Back, G and *Street* under the small map: you are then before that house. The address is the room's, so a page
that is loaded again is in the same place.

The pieces of furniture are **stations**. The number on a name is how many wait: the first of the station's counts that is not
zero and opens a list of just these. A name stands over its own station, so where many are close together a station has only its dot
or its number, and the name comes as you point at it or come to it by the Tab key.

- **Its card.** Click a station or its name, or walk to it and press Enter. The card says in sentences what waits there. A
  sentence opens the list with just what was counted; where the page shows more than that, it has a link of its own under the
  sentence. Below are the station's *Books*, which are sections of the app, and its *Blank slips*, the forms for something new. The
  Index cabinet has all sections.
- **With a mouse** a book or a mark on a station can be picked itself. What it is stands beside the pointer.
- **And back.** A list or a book lies over the room. Closing it leads back to the card, to the link you used; closing the card,
  with Esc or a click beside it, leads back to the station. On a phone the card comes from below and leaves you in view.
- **The rack table** has a small rack for each aisle, filled as the aisle is, and a full one has a pennant. Of more than 12 aisles it has the
  fullest, and the card says of how many.
- **Doors inside** lead from the front to the staff's side and to the Period Close bay. The checks of the bay take long, so they
  are read only as you go in, and as you come back from a page to it. Its card names those that are not clear.
- **A counter** at the front has a link to the public site, which opens in a tab of its own. Without such a site, or
  where the site has not the app for it, the counter says that it is closed.
- **What waits for you at a counter** is said on its card, whoever you are: your open invoices at the cashier, your open quotes, your open cases
  and returns at Help, and the quotes and orders you are asked to answer as a supplier. They are the numbers of your own lists on the public site,
  for whom you act there, and lead to these lists. Who acts for nobody there has none. A number that cannot be read says so.
- **In a window of the village.** With `<three pass-window="true">` the number, and a counter whose page is one of the six below, open that page
  inside the village, always with a link to open it in a tab. Six lists can be shown so: Billing's invoices, Sales' quotes, Support's home, cases
  and returns, and the supplier's home. A link in them opens a tab. The site must name the village's origin in `<pass frame-origins="…">`
  (mr-pass, Deployment). The desktop client has the link alone. Your account on the site may be another one than in the village.

Someone without the app can go into the front of the Market hall, the Counting house, the Bargain hall, the Print yard, the Mending
porch, the Factors' scales and the Proof yard. What is behind the glass is plain shapes to them, and its door says that it is not
open. The other houses are the staff's alone.

What a room says is read as you come in, then about once a minute, and at once when you come back from a page; never while a
page lies over it or the window is not seen. So a receipt that a colleague enters is in the sling, on its stand and in its sentence within
about a minute, with nothing to load again. What takes long to work out is asked for less often: the sums and the ledger's
counts in the Counting house and what needs an administrator in the Winding house are five minutes old at most, and so are the Print yard, the
Pattern store, the Factors' scales, the sales and channels of the Market hall, the people, the reports and the imports; the Bargain hall, the
Wheel mill, the Repair shed and the rest of the Market hall two; how full the racks are, what a manager looks after in Projects, the attention
rack of the Survey loft and the checks of the Seal house ten. Coming back, nothing is older than ten seconds. An answer that fails leaves what
was known, with its time. Where a facility or an organization has to be chosen in the app first, the room says so, with the way there. Elsewhere
nothing is to be chosen: as their apps do, the rooms read your active organization, or all of your organizations and stores while none is
active, and say which on the card of each station. The sentences of outages, bookings, missing timesheets and decisions, whose pages take no
organization, name the active one themselves or say that they are over all of yours, and so do the notes of the handcarts and the doors. The
Wheel mill reads all of your plants until you choose one in Manufacturing. Products is the whole catalog, and Commons and Comms are your own. Who works in no store reads so in the Market hall, and no number.

### Who can be asked

Seven of the cast answer questions in Assist, each about the pages of its own work. *Ask* is on their card, in the room as text, and in the
directory under *Who can be asked*, which says where each stands. In a terminal it is a link that opens the Assist pane.

| Who | Where | Reads |
| --- | --- | --- |
| **Tallystick** | Warehouse (house 12), at the receiving stand | Warehouse: receipts, putaway, packing |
| **Survey Glass** | Insights (17), at the attention rack | Insights: its cards and dashboards |
| **Touchmark** | Projects (16), at the proof bench | The code pages of Projects: what a merge request changes and what it waits for |
| **Counterfoil** | Accounting (6), at the cashier's counter | Receivables and Payables: invoices, what was applied to them, bills on hold |
| **Grok the Rock** | Customer Service (9), at the Help counter | Customer Service: cases, returns, warranty claims, articles |
| **Brass Swallow** | In the street, at the map table by the gate | The directory: which house, whether it is open to you, what waits |
| **Hai Ikthiss** | In the street, at the reading desk by the Forum steps | Search, requests, knowledge and tasks of Commons |

- *Ask* opens a new conversation with that one. Some questions are offered above the line you write in; nothing is sent until you send it.
- They read the pages as you do and see nothing that you may not. Your meeting rooms, and who else can be asked, the directory shows to you
  alone, so the Brass Swallow sends you there for them. **They change nothing**: they name the page where something is done.
- The conversation is yours alone, and is in the history of Assist as any other. They are not in Assist's list of agents.
- *Ask* is there for who may use Assist's agents and has the app that is read. For anyone else the card is as it was, with its links. Where Assist does
  not open, the card says so and has the page to read instead.
- **An administrator turns one off** in System › LLM › Agents with *Disable*. It is then offered to nobody, and loading the data again leaves it off.

### Others in the town

Who walks in the town at the same time can see each other, in the street and in a room. The town asks you once whether others may see you: in
the streets and in the houses, in the streets only, or nowhere. Until you choose nobody sees you. *People* has the choice too, and so has the page of
the settings; it holds at once on every page you have open.

- **You see others only where they see you.** Where you are not shown you see nobody, and *People* says so.
- **Who they are** you are told as the chat tells you: a name, or *Someone* where you may not know it, with a sign for *away*, *busy* and *in a
  call* beside it, and none for who is free; it changes as their status does. Whose chat status is invisible is not shown, and sees nobody
  meanwhile. You and somebody one of you blocked in the chat do not see each other.
- **Each tab is there by itself.** With the town open in two tabs or windows you have two figures, each where that tab has it, and each tab shows the
  other as *Your tab a3f2*. Others who see both have four characters after your name to tell them apart, such as *John Doe · a3f2*; who sees one of them
  sees your name alone. *People* says which one a tab is. The characters stay as you load the page again, if that takes less than ten seconds. A tab that was hidden for a minute is gone from
  the town, as below. In one place you can have four (on each server, where there are several); with a fifth, the one that came
  there first is seen no more, and *People* in it says so.
- **While you have an app open** over the town you stand at its house, or in its room if you opened it from there. Where you are seen in the houses too,
  others so see which app you are in. If you chose the streets only, nobody sees you until you close it, and then you are where you stood before. Still, who comes out of a
  room is seen at its door, and who opens an app at a door they walked to stands there afterwards. A call you answer leaves you where you are.
- **Behind the glass** of a room that is not open to you people are gray shapes, all alike, that are there and move. They have no name, are in no list and
  on no map, and cannot be chosen. In the back you are seen so yourself by who stands in the front without the app.
- **Nothing is kept** of where anybody is. You are gone from the town as you close it, and when its window was hidden for a minute.
- **Your browser reports nothing** of what you do in the town or at a meeting in 3D: no clicks, times, errors or recordings, also where your
  administrator has these on for other pages. A recording of the screen that was running stops as you come in, and does not go on
  until a page is loaded anew without the town behind it. The town makes no count of anyone's use.
- **The server traces requests** for the town's pages as it does for every page, to find faults. A trace can name your account and the time.
  Traces are kept 7 days and errors 90, unless your administrator changed that. The address of a meeting is recorded without its id. With
  `query-values` of `telemetry` set to record every value, a trace can also name the room asked for.
- **A session's visit** has the first page it asked for and the one that led there. Where that was in the town or at a meeting it has no more than
  that page: not which room or meeting. Visits are kept until your administrator sets for how many days.

They walk about as you do, each with their name over them, the nearest first. A name never stands over a stop, another name or
somebody else's head, and over a door only for who is chosen or under the pointer: where there is no room over the head it is beside it, under their feet, or higher up with a line down to
them. Who has no room for one is still in the list. Who stands in one spot with others is drawn beside them, and your own
figure has a ring at its feet while others are near, with a point the way you look. The small map has a dot for each.

*People* under the small map, or O, says how many are here and lists them with how far and which way they are, the nearest first as it
was opened: the fifty nearest at most, and how many more there are. Where nobody can be told of it says why. Where the small map is not shown it is in *More*.
Choose one there, by their name or in the picture: two rings are at their feet, and their card has what can be done. For who may be written to it has the username as well, as two people can have
the same name. Whose connection is lost for a moment stays on it for some seconds:

- **Wave**, which they are told.
- **Walk with them**: you go where they go, until you walk yourself or choose *Stop walking with them*. Where they stand at a door that is open to you, or at a
  station of a room, you are asked whether to open the same; nothing opens by itself, and a door that is shut to you is not offered. The
  question goes after a while, and as you walk on or into another place. Opening a page over the town ends it, as does a door you go through yourself.
- **Write to them** and **Call**, where you may see them in the chat: the shell's own chat and call.

*Wave*, *Nod*, *Shrug* and *Point* at the top of the list are for all who are near. After *Point*, click a thing, a house or the ground, or
press Enter for what is ahead: an arrow stands there for some seconds. At a door that is shut to you K knocks, and at a counter it
rings the bell, whose flag goes up on the counter for who is in the room. Neither can be done again for some seconds, which it then says.

What others do is told in a line, and to a screen reader after what was said last: what is meant for you, but the same
from one person no more than once in 20 seconds, and what is for all only now and then, where nothing else is said.

*Who is here* in the directory (the streets) and in a room as text has the names as a list that changes as they come and go. A terminal, plain
HTML and paper have a line in its place: who reads there is not in the town. Nor are agents, people from outside who are no
[visitors](#visitors), and an administrator who signed in as somebody else.

### Visitors

A customer or a supplier with an account at the public site can be let into the village, to walk in the streets and to come to the
counters. It is an account of the installation's own host then: they sign in at `/qapps` with it, and start in the village.

**What a visitor has:**

- The streets, and the front of each house whose counter leads to a page of the site: what waits there for them is a number they alone
  are told, and opens the page. Every other house is a garden, whether it is that of an app or not, and the town does not tell which. (That an app is installed can
  be found out in other ways.)
- The map, the directory, a room as text, and of the settings what is about the town in 3D, the look, their figure and who sees them.
- No app, nothing of what waits for staff, no path of the business, no guided walk, no mod, no specialist of Assist, no meeting, and no talk: they hear
  nobody and nobody hears them.
- Where the installation has turned it on, a question to Grok ([below](#a-visitor-asks-grok)).
- *Wave*, *Nod* and *Shrug* for all to see, and the bell of a counter. They can say nothing to one person, and walk with nobody.

**Who sees whom.** A visitor is asked as everybody is, and is seen only where they chose it. Over their head is a paper tag, which no look takes away, and
their name always says that they are one: *Visitor*, or *Ann Baker (visitor)* once they turn on *Show my name to everybody*, in *People* or in
the settings. The name is the one that is recorded for them. They can type none here. Of staff a visitor sees the figure, and the name only of whom they share a chat with; that somebody is
behind the glass they are not told. As staff see and hear them from there, each front says so to them, always: "Whoever works here can see
you from behind the glass." Staff can wave to a visitor in the street or in the front, and no more.

**Letting somebody in** is to add their account to the group `THREE_WORLD_VISITORS`, *Village: visitors from outside*. An administrator does it (a member of `ADMIN`,
as an account of nobody who works here is in no other's reach):

1. The customer opens *Register* at the public site and types their address.
2. They enter the code that is mailed to them (or follow the link) and choose a password. Only then can they be found: before it the account is shut.
3. The administrator opens the group in **Admin › Access › Groups**, chooses *Add member* and types a part of the customer's name, username or address, as nothing is listed before.
4. They choose the account, say why, and if the visits are to end some day until when. The group is ended on the same page.
5. The customer signs in at `/qapps` with their address, and stands in the village.

**Who can be let in.** The village asks for both of these with every request, so who does not meet them is no visitor, in the group or not:

- **Their address is verified**, as by the code above. An account whose address was changed since is found with *address not verified*; it can be added, and is no visitor. An account that has a
  group can no longer verify its address by itself, also after the group is ended.
- **It is the account of a customer and of nobody else.** One who works for an organization of ours, or acts for one, an administrator, a client of a project, a guarded account and anybody of a
  household is none. A group of ours that is given to a customer later does not end the visits by itself, if the account has a person: that says where they work.

The group makes its member somebody from outside everywhere: no Assist, no record rooms, no drives. So who works here, or will from a later day, or is in a group that is not for customers, is not found, and is
refused the group with the reason, also on the account's own page in System › Security (*Add Group*) and wherever else it could be given; what stands against it has to be ended first. No invitation, hire or
new account of staff gives it either. Somebody who is from outside already, such as a client of a project, may be given it there, and is no visitor all the same. A single sign-on whose provider names the group is not refused, and
writes a line in the log. It gives the group again at each sign-in, also after you ended it: take the role away in the directory too. To see the town as a visitor does, make a second account with a party of its own.

**Good to know:**

- **When a visitor is hired**, end the group. It does not end by itself: until then they have no Assist, record rooms or drives, though they work here, and are no visitor. Who invites or hires them, or gives them
  a group of ours, is told so, but not where an employment that had ended is opened again.
- **Their name.** They visit without one until somebody records first and last name of the person of their account. An account just made has no person. It gets one when they join the site: signed in there, they open
  *Register* again and choose *Join this site*. It is called "Community member", which is nobody's name and is not shown. It is not the contact that Sales may have for the same address. Find it in
  Marble ERP › Parties by the *username* (Contacts of BOSS do not list it), and change first and last name there. If they buy in the shop first, the name they type at the checkout takes its place. The customer then chooses whether to show it.
- **Who loses their second factor asks an administrator.** An account in a group gets no link for that by mail, for a month after the group ended too, and the
  public site does not tell them so.

Whoever is no visitor any more, as the group ended or the address was changed, is out of a room within ten minutes and of the street within five, and of the sight of
others within one.

The counters are those of the site that `<three pass-site="..."/>` names, once it is published; without it a visitor has the streets alone.

#### A visitor asks Grok

At the Help counter a visitor can ask Grok the Rock a question, and a model answers it once from the published help articles, with the links to them. It
is **off as shipped**, and then nothing in the village says that there could be one. Staff ask Grok in Assist and never see this field.

**What the visitor sees.** On Grok's card, in the room as text and in the pages without 3D: a field for 300 characters and *Ask Grok*. Above it
stands that a machine answers and can be wrong, that questions and answers are kept for 14 days and staff can read them, and, where the model is not in your
own network, the host they are sent to. There is no conversation: each question stands alone, and the answer goes when the card is closed. Where there is no
answer it says why, and the link to Support stays.

**To turn it on** ([Outside answers](https://github.com/moqui/mr-moqui/blob/master/docs/ai/Outside-Answers.md) has each setting and what it proves):

1. Name the site with `<three pass-site="..."/>`, and have it published with its Support page. Without that no article is found.
2. Bind a chat model to the feature `outside-answer`, on System › LLM and Agents › Models. A model in your own network is taken as it is. For any other,
   name its origin in `remote-origin`; the visitor is told the host.
3. Set `enabled` in the `MoquiConf.xml` of the installation. The article service and Grok's brief are named there by this component already.

   ```xml
   <llm-facade>
       <outside-answers enabled="true"/>
   </llm-facade>
   ```

4. Try it with an account of a visitor: every member of the visitors' group may ask, as the group has the permission `AgentAskOutside`. `moqui accept mr-three --spec VisitorHelpLive` asks a bound model three questions and prints the answers.

The limits are 3 questions in a minute and 20 a day for one person, and 300 a day for all, and are attributes of the same element. Whoever presses the
button more than ten times in a minute waits for one.

**What is found.** The articles that the visitor could read at the site: those for everybody, and those for customers where the account acts for one. Never a
draft or an internal one. An article is found by the words of its **title and text**, as on the site's Support page: the title counts most, several of the question's
words count more than one, and a rare word more than one that most articles have. Endings do not matter ("refund" finds "Refunds"), and a few words
that customers use for the same thing find each other ("broken" finds "Damaged goods"). A question that shares only a common word with the articles, such as
"order" or "today", finds none and reaches no model, unless the article's whole title is in it ("your opening hours on Sunday" finds "Opening hours"). A question finds articles in its own language. This works best for English, Spanish, French, German and
Chinese, whose common words are known; in another language it takes a word of the title or two of the text. The best three articles are read, 3,000 characters of each:
of a longer one its opening and the parts around the question's words. A word with one slip in it finds the word of a title ("pasword"), from
six letters on; any other misspelled word, or one that no article has, finds nothing, so write articles in the words that customers use, in the title above all.

How Grok speaks to visitors is in `mod/cast/grok-the-rock/VISITOR.md`. Write nothing secret in it.

### Talking to who is near

Where the server has voices, *Talk* is beside *People*, and in *More* where the small map is not shown. It is not there without a
media server, on more than one server, and in a browser that cannot. It has two switches, both off until you turn one on, and off
again with the next visit:

- **Listen** (L): you hear who has the microphone on near you, in full within three metres and no more from fifteen metres on. It
  goes on by itself through every door.
- **Microphone** (V): you are heard. While it is on a line at the bottom says so and who can hear you, over everything the page
  has, with *Turn off*; it cannot be put away. The chat, Assist and dialogs end over it. In a dialog the keyboard does not reach
  *Turn off*: Ctrl+Shift+M (Cmd+Shift+M) turns the microphone off from anywhere.

The first time in a visit both keys open *Talk* and turn nothing on, as what is said there comes before the switches:

- **Anybody in the same place can hear you, however far away they stand.** Distance turns a voice down in the browser of who
  listens, and that browser can be sent every voice, eight at once at most. The server records nothing and keeps nothing of who
  talked, but anybody can record at home. For what is private, use a call or a meeting.
- **A place** is all the streets, or one part of a house: the front office, the staff room and each bay are apart, and nothing is
  heard through a door. A meeting has its own call and none of this.
- **Only who is seen hears and is heard**: who chose that others see them nowhere, or whose chat status is invisible, has no
  sound, and neither do two people one of whom blocked the other. You do not hear your own other tabs.
- **Who listens and who has the microphone on** has a sign for it beside the name, with words in *People* and on their card.
  *Talk* counts them. Who talks just now is not shown.

The microphone goes off by itself, and only you turn it on again: as you go through a door or into another part of a house, as you
open a page or look in at a meeting, as you choose to be seen nowhere, as a call rings, as the page is hidden, as you turn it on
in another tab, and as the microphone or what you listen with is unplugged. *Talk* says which it was, and a page that you open says so itself.
If only the sound is interrupted the microphone is on again by itself where that is back within ten seconds; until then the line at the bottom says so, and *Turn off*
there, the switch and V end it. If the whole connection is lost, you hear again once it is back, and the microphone stays off. While a call
rings or goes on, here or on another device of yours, you hear nobody in the town and nobody hears you there, and then you hear again.

With an app open over the town you go on hearing who is near where you stand, if others see you there. An ear below the button that leads back, on a phone at the
left of it, says so for as long as you listen: press it, or L outside a field, to hear nobody. In the town the same ear is on the compass of a phone, and on *More* with only
the names shown, as *Talk* is behind these.

There is no sound in the directory, in a room as text, in a terminal and on paper. How it works is in *Talking in a place* of
mr-moqui's `docs/ui/Qvt-Client.md` and in Rooms of its `docs/tools/Comms.md`.

### Meetings

A meeting in 3D is a chat room's call and nothing else. An administrator chooses where a chat room meets: behind a second door of a house, in a venue, or
both. Two rooms are there for everybody who may enter the village, the Travellers' table at the gate and the Speakers' room at the Forum. Who has the permission
`THREE_WORLD_ADMIN` moderates these two in Chat: takes somebody out, or a message away. That goes with the permission, so it is given and taken there and not in Chat.
The calls of these two are for who may enter the village alone: nobody is added to them by hand, and no link leads into them.
Where IronStone HOME is on the server too, a household's room, or one of its people alone, is not offered to the town.

- **A meeting door** is a narrow porch beside the door of its house. To who may join the room's call it says which meeting it is, and *Free* or *In session* with how
  many are inside; then it stands ajar with a light behind it. To anybody else it is a shut door that says *Meeting room*, whatever goes on inside.
- **Before you join** the door shows the meeting's name, who is inside, and your microphone and camera, both off until you turn one on, which is when the browser
  asks for it. *Join* takes you in, or begins the meeting if nobody is there; nobody is rung. To have the others come, call the chat room from
  its own page in Chat: that rings those who are not there yet. *Not now* leaves you where you are, also
  while you are joining: your microphone and camera are off at once. Until you join you hear nothing and nobody inside is told.
  If you load the page of your meeting again you are still inside for a minute or two, without sound or picture. The page says so: *Go in again*, or *Not now* to leave.
- **Two tabs in one meeting.** If you are in the meeting already in another tab or on another device, the view says so and you choose: *Come in here too*, and you are
  there twice, or *Move the meeting here*, and the other leaves it. There twice, you have two figures or two places at the table, each with a camera, a microphone and a
  hand of its own; both begin with the microphone and the camera off. Others see *Ann · a3f2* and *Ann · 9b7e*, and you see the other one as *Your tab a3f2*, by the same four
  letters as in the town, in the chat and in every call. Your own other tab is silent until you press *Hear this tab* beside its name in the text, as two on one computer howl. The page counts
  you once. *Leave* in one of them leaves the other inside. Four tabs of one person can be in a meeting.
- **Inside** you walk about, or stay with the text beside the room, which has all that the room shows: what is on the screen, who is there, who has a hand up and in
  which order, the event it is about with the time left, the notes, the board and the chat room. At the bottom are your microphone, camera, hand, the call's own
  window and *Leave*, with the buttons that turn the view and bring it nearer or further; on a phone these are behind *More* (…). The keys are the town's:
  the arrow keys or W A S D walk, Q and E turn, + and - zoom, and ? lists them. Going out of the door leaves the meeting too, and you are back where you came from, or in the chat room if that was the page of the
  call. The door is offered once you have been away from it. At a place of the room Enter opens what is there, as a click does; one with nothing on it offers nothing.
- **The venues** are the Clock-face room for twelve, the *Summit table* for eight, a round table of stone over the clouds, and two for the 50 that a call holds, with 48 seats each: the
  *Great hall*, with benches before a stage with two big screens that show the same, and the *Cliff theatre*, half rings of seats before the sea. It is day or evening in these three as your
  theme is light or dark. The view before you join and the text of the meeting name the venue.
- **What is shown** hangs on the wall: a shared screen, a page that is followed, or a board. While there is none of these the camera of who speaks fills it, for everybody but
  the one who speaks. *Open flat*, or a click on the wall, shows it large in the page; Esc or *The meeting as text* leads back. Somebody's page that is followed has *Open here*, which opens it as your own.
- **Everybody in it has a name there.** Who is seen in the houses of the town is a figure; anybody else, and who is in the call from its ordinary window or a phone, has a plaque
  at the table. You can choose this in the room. Click a figure or a plaque for that person's line in the text. Who is there by two tabs has four letters
  behind the name of each, *Ann · a3f2*, and is one of those the page counts. In a large meeting you see 16 cameras at once (9 at *Medium*, 4 at *Low*): whoever speaks, whoever has a hand up,
  who spoke a moment ago, and then those nearest to you. Your own picture is not counted. The others have their initials.
  A name stands on the upper edge of its picture, cut or aside where it would lie on another's camera; where people sit behind each other some have none, until the view is turned.
- **That it is recorded** is said in the text and by the red lamp over the screen, and in a line at the bottom while something lies flat over both, the text is away or
  another page is open. If it begins while you are on another page a notice says so. A press on the line leads to the text, where you can answer.
- **Other pages** open over the room, and *Back to the meeting* closes them. While you are in a meeting the town is closed; its page says so, with the way
  back to the meeting and out of it.
- **Knock** at a door that is not yours, and who of ours is inside hears your name; people from outside who are in the call do not, nor does somebody who
  is only in a household on this server, a child, or who has blocked you in the chat. They answer in a few words;
  you are not told whether anybody is there. Nobody comes in by a knock: a member adds you to the chat room, in Chat. As they do, the door is yours at once, and says so.
- **Merged into another call.** A host can make the call of a meeting one with another. The room closes and says so, and you are in the other call, by its window.

What a visit leaves: the chat room has a line that its call began and ended, with who began it. Everybody who was in it has the meeting in their call history. The
call itself keeps who was in it, from when until when, as every call does, and no job deletes that. Where in the room somebody stood is kept nowhere.

The same meetings are in the directory, at `/qapps/venue`, by *Join in 3D* at a call (before you join it, on its page and in the menu of its window) whose chat room meets in 3D, and on an event of the calendar
whose link leads to one. The address of a meeting is `/qapps/venue?chatRoomId=<id>`; with the id in the path, `/qapps/venue/<id>`, it is the same page. For that nobody needs the
grant for the village: who may join the call may enter its room. Who may do neither gets the same answer for every address. People from outside, agents and
who signed in as somebody else have no figure in it. In a browser that cannot draw, in a terminal and on paper the meeting is text.

### Settings

`/qapps/village/Settings` keeps these for the user, on every device:

| Setting | Preference | Values |
| --- | --- | --- |
| Name a house by | `THREE_NAMES` | `both`, `trade`, `app` |
| A door leads | `THREE_DOOR` | `app`, or `room`: *Go in* comes first where there is a room, and the app second |
| Shown over the town | `THREE_HUD` | `full`, `minimal`, `off` (the names and *More* stay) |
| Still world | `THREE_STILL` | `Y`: nothing moves by itself, and the figure is at once where it is sent |
| Walk all the way | `THREE_WALK` | `Y`: a long way is not cut short |
| Small map turns with the view | `THREE_MAP_ROTATE` | `Y` |
| Sound | `THREE_SOUND` | `Y`: steps, doors, paper, a crate and a bell can be heard |
| Others see you | `THREE_SHOWN` | `all`: in the streets and in the houses; `town`: in the streets only; `none`. Without it nobody does, and the town asks |
| Show my name to everybody | `THREE_SHOW_NAME` | For a [visitor](#visitors) alone: `Y`, the name recorded for them; else they are read as *Visitor* |
| Your figure | `THREE_FIGURE` | Body, coat, skin, hair, hat and cloak, by the ids of `screen/threestatic/kits/figures.json`; empty: a look by chance, the same until you were away for half a day, made of nothing about you |
| The town looks like | `THREE_THEME` | `millrace`, or the id of a theme pack of a mod that is on; empty: the installation's (`<three default-theme="..."/>`) |
| Show what these add | `THREE_MODS` | The ids of the mods the user does without, with commas between them, of those that each person may turn off |
| Start in the village | `SHELL_START_APP` | `village` |

`THREE_VIEW` (`map` or `town`) is the page the user opened last, and `THREE_PATHS` has the ids of the paths that are on, with commas
between them; the map and the town write both. `THREE_SATCHEL` has the records of the satchel, by kind and id, and `THREE_TOUR` the walk that
was left and its stop. `THREE_FIGURE` is the look that others are sent, as JSON of these ids. The sounds are made in the browser, and each is of something that is on the page as well; in the still world there are no
steps, as nobody walks. A system set to reduce motion has the still world, whatever
is chosen. Any other world rests by itself: where you did nothing for about 20 seconds, the wheel, the river and the clouds slow down and
stop, and the next thing you do lets them go on. What changes meanwhile is still shown, such as the time on the clock or what waits.

Who has the permission `THREE_WORLD_ADMIN` sets four things more, for everybody, on pages of their own beside the settings:

- **Signs**: a place of the town, a panel of a dashboard that has a single number, a title, and from when until when it is up. Each person sees
  the number as they may read the dashboard, and nothing where they may not.
- **Usual amounts**: from how many to how many of something is usual, a million at most, everywhere, or for one facility or organization where the pile is counted
  in one, as Warehouse's and Accounting's are. A pile of it, on a handcart or in a room, is then small below that, usual within it and high
  above. Where nothing is said a pile is small up to 4 and high from 20 on.
- **Meeting rooms**: which of the chat rooms you are in meets behind which door, in which venue, each with its number of seats, with which pages for notes and board. The page says who comes in by it,
  and how many in the chat room are from outside: they join by the ordinary call. It adds nobody to a chat room.
- **Mods**: which of the [mods](#mods-on-the-server) of the components are on, on which lot the house of each stands, and what is set of them. The page says what
  each adds before it is turned on, and what is wrong with one that was left out.

*Detail on this device* is kept in the browser and not for the user: `high`, `medium` or `low`, measured when the town first opens.

Where the browser has no WebGL 2, or the drawing is lost and does not come back, the map opens with a sentence that says so.

## Extending it

A component adds a house for its own app, a look, a walk and more without a change here, as a [mod](Mods.md). What follows is about the town's own files.

### A house for an app

The town's plan is `mod/millrace/world/exterior.json`. A house there names its `app` (the screen's name under `/apps`), its
`title`, `district`, place, size and `emblem`. Nothing else has to know of it: the map, the town, the directory, the small
map and the search read the plan, and `script/Doors.js` works out from the user's own menu whether its door is open. After a
change run `node build/plan.mjs` and the spec `VillageLayout`.

A wall of the plan (`walls`) runs from corner to corner along the plan's sides, has an arch wherever a street goes through it, and names
the `houses` behind it. Its gates are shut for a user who may enter none of these. `ridge` is where the ground ends in the north: nobody
walks beyond it, so a wall that reaches it at both ends closes a yard.

### A path of the business

`paths` of `mod/millrace/world/exterior.json` has them, in the order they are offered:

```json
{"id": "improvement", "title": "Improvement", "mark": "wheel", "stops": [
    {"at": "proofyard", "what": "Plan the improvement and its tasks"},
    {"at": "drawing", "what": "Design it, build it and review it"},
    {"at": "barn", "what": "Take the materials from stock"},
    {"at": "wheelmill", "what": "Make the product and inspect it"},
    {"at": "barn", "what": "Put what was made in stock"},
    {"at": "repair", "what": "Keep the equipment running"}]},
{"id": "full", "title": "Full walk", "of": ["procurement", "improvement", "distribution"]}
```

- A stop is a house of the plan with an app, by its id, and `what` says in a few words what is done there. To move a stop, add one or
  change their order, change the list; the numbers and the ways between the doors are worked out from it.
- `mark` names how it is drawn: an entry of `LOOKS` in `js/pure/paths.mjs`, with a color for day and one for the evening, the dashes, its lane,
  which is how far to the right of the middle of the street it is kept, and the shape of its numbers. A path more needs a look that differs
  from the others in all of these.
- `of` in place of `stops` chains other paths, in the order the list has them: the stops are counted through in that order. To walk them in
  another order, change it in both. The ways between them are drawn as a line of their own, without stops.
- `title` and `what` are translated as every text of the plan is.

Where a line lies follows from the streets of the plan: from a door straight to the middle of the street before it, along the middles of the
streets, and in at the next door; only over a square does it go as one walks. So a path is at the same place whatever else is on. Where a
house leaves too little room at the right of a street, all lanes are narrower there. How long a way is, is measured as it is walked.

After a change run `node build/plan.mjs`. It draws the plan of the atlas again and says how long each path is, door by door, how long it would
be in a straight line, and how much of the ground of the full walk is walked more than once. `VillageLayout` refuses a stop that is
not there, one without its text, a chain of what is no path or in another order than the list, and lines that lie on each other, turn off
sharply or run into a house. Only one chain is meant: with two on, the stops are counted through in the first.

### What waits at a door

An app says what waits by a source of the hook `world-source`, in a `screen-extend` of its own screen, named
`<app>.door.<what>`. It answers a count with the list it opens, and runs with the app's own grant and filters. The ones in use
are in `screen-extend/mr-boss/`, made by `service/ironstone/three/DoorSources.js`;
[the rules](security/Attack-Surface-Apps-THREE.md#what-the-village-reads) say what one may answer. The number is then on the
map, over the town, on the small map and in the directory. The acceptance spec `BasketLists` compares each with its list.

### What stands at a stop

A stop of a path in `mod/millrace/world/exterior.json` names what waits there, and the handcart it lies on:

```json
{"at": "barn", "what": "Pick, pack and ship", "waits": [{"cart": "cart-picking", "source": "warehouse.street.picking"}]}
```

- The cart is an object of the plan of the kind `handcart` with the `mark` of the path. It stands beside its house, in no street and before no
  door; `VillageLayout` refuses another place.
- The source is one of `world-source`, named `<app>.street.<what>` in the app's file in `screen-extend/mr-boss/`, and an entry of `counts` in
  `service/ironstone/three/StreetSources.js`: its label, the page it opens, its sentence for none, one and many, and how it is counted. **A
  number is given only where that page, opened with the parameters of the reading, has exactly the rows counted.** Where it has not, give a
  `flag` and name the page (`open`). The acceptance spec `StreetLists` compares each number with its page.
- The browser is not sent the names of the sources.

A list of the job board is an entry of `jobs` there; `act` names what takes a slip. A place for a sign is an object of the kind `sign` with a
`title`, which the page of the signs offers; `VillageLayout` refuses one whose board is over a street, as it does the job board and the notice
board. `bunting` of the plan has the lines it hangs along, from a fountain or a lantern to another.

What is drawn of it is one mesh for the whole town, made again with each answer (`buildStanding` in `js/pure/scenery.mjs`): the loads in
`js/pure/carts.mjs`, slips, signs and bunting in `js/pure/signs.mjs`, the terrace in `js/pure/terrace.mjs`. The words of the cards and of the
lists beside the map are in `js/pure/street-words.mjs`.

### Others in a place

The framework's rooms of people (Rooms in mr-moqui's `docs/tools/Comms.md`) carry who is where. The places are `three/street` and
`three/<house>`.

- `ironstone.three.PresenceServices.admit#Person` answers them who may be in a place, in which of its zones, and how each zone is seen (`full`, `veiled`,
  `none`). It is the zones of the layout by the rule of the doors: a new house or room needs nothing here.
- A [visitor](#visitors) is told less there: `forVisitor` in `Presence.js` makes that answer. `saysOnly` has their words be the whole list, and `seen` on a back has
  who stands there see them.
- `script/Seen.js` has what a person chose, and the name that a visitor shows; `says` in `service/ironstone/three/Presence.js` the words that may be said in a place.
- `js/presence.mjs` is the page's side: `Village.presence`. It has the `people` who are there, the `marks` behind the glass, and where each is at a
  time, `at(id, now)`: `x` and `z` in metres, `turn` in radians as the walker's `heading`, and `gait` (0 stands, 1 walks, 2 runs, 3 sits), a quarter of a
  second behind so that it is smooth (`js/pure/tracks.mjs`). `on(listener)` tells of each frame, and `say(what, {to, at})` says a word.
- `js/choice.mjs` has what the person chose, as the page and the server have it: the last choice holds, in whatever order two of them come through, and
  *Nowhere* at once. The page asks `Town/seen` again after its connection was lost.
- `js/seen.mjs` has the words for all of it.
- A zone with a `sound` is one whose people can talk to each other. `Presence.js` gives the streets one and each zone of a room
  that the person may enter one of its own; a bay they are not told of and a meeting have none. A new house or room needs nothing
  here.
- `js/voices.mjs` is the page's side of that: `Village.voices`. It has mr-moqui's `moqui.voice` once `joined` says that there are
  voices, gives it how loud each of the others is ten times a second while one of them has the microphone on (`volumeAt` in
  `js/pure/earshot.mjs`), and calls `hush()` before the server is told that the person is in another part of the
  place or is seen nowhere.
  `js/talk-page.mjs` is the panel and the line at the bottom, and `js/pure/earshot.mjs` has the words. Who hears whom is the
  server's.

Nothing may write where a person is, a line of the log included (`test/Presence.spec.js`; two people in two browsers are the acceptance spec
`TwoPeople`).

### What can be done from here

An act does what a button of an app does, without its page. It takes three things:

1. a service in `service/ironstone/three/ActServices.xml` that makes the checks and calls the service of that button, and answers `text`,
   what was done in words, and `undo` where it can be taken back. It refuses what someone else has changed meanwhile;
2. a `world-act` in the app's file in `screen-extend/mr-boss/screen/`, named `<app>.act.<what>`, with the screen that has the button. It runs
   as that screen, and who may only view the app is refused;
3. an entry in `script/Acts.js`: the app, what its button says, the parameters it takes and those it needs.

The page sends it to `/apps/village/act` (POST) as `act`, `house` and `parameters`. The answer is `done`, `text`, `undo` and `stale`, the houses
to ask again. What was kept of the app's counts is not given to the person again. The acts there are, and what each does no more than, are in
[the rules](security/Attack-Surface-Apps-THREE.md#what-can-be-done-from-the-village). The spec `Acts` compares the three lists and tries each as
someone who may only look: add a new act there.

**At a station.** A station of a layout, and of `build/rooms/<house>.json`, names what can be done there:

```json
{"id": "time", "title": "Time desk", "acts": ["projects.act.startTimer", "projects.act.stopTimer"]}
```

What is offered there just now comes from a `world-source` of the app named `<app>.acts.<what>`, made by
`service/ironstone/three/TrackerSources.js`: for each offer the act, its parameters, a `note` that says of what it is, and `confirm`, the
question that is asked first where it needs one. The source asks whether the person may do the act and offers nothing where not. `RoomLayouts`
refuses a station that names an act there is none of.

### A guided walk

A walk is a file of `mod/millrace/walks/`, and needs no code. The format is at the top of `js/pure/guided.mjs`:

```json
{"id": "warehouse-round", "sequence": 2, "title": "Warehouse round", "about": "From the square to the sling with what is due today",
 "stops": [
    {"at": "barn", "station": "receiving", "say": "One sentence, or two, that says what is done here.",
     "try": {"screen": "Warehouse/Receiving/Receipts"}}]}
```

- `at` is a house, an anchor or a thing of the plan; one that is no house has a `title`. `station` is one of the room of that house.
- `path` in a walk makes it go along a path of the business: it has the stops of that path in their order, and takes the sentences from there.
- `try` is a page in the menus of its app. Who has not that page is not offered it.

`Rooms` checks each file (`checkWalk`), `RoomLayouts` that every page to try is there, and the acceptance spec `StreetLists` that it is in the menus. The sentences are translated as every text of the plan is.

### A room behind a door

A room is `mod/millrace/world/<house>.json`, by the id of its house in the plan. Its format is at the top of
`js/pure/room.mjs`: zones, partitions, doors, stations, what else stands there, decorations, lights and where one arrives. A
house with such a file has *Go in*. Two specs check every layout there is: `Rooms` (`test/client/`), that each station can be walked to, that
nothing stands in another thing's place, that what is to be drawn can be, and that a layout which is made is what its file gives; and `RoomLayouts` (`test/`), that the sections, readings and
pages it names are there.

**Most rooms are made.** `build/rooms/<house>.json` says what is in a room, and `node build/rooms.mjs` makes its layout from that: a
house with a front office for who comes from the street, 16 × 15 m, or one of the staff alone, 16 × 12 m. Such a layout is changed in its
file and made again, never by hand; `node build/rooms.mjs --check` tells whether they agree. The barn, the counting house and the proof
yard were furnished by hand and have no such file. The whole format is at the top of `build/rooms.mjs`:

| Member | What it says |
| --- | --- |
| `trade` | The style of floor, walls, doors and furniture, of `js/pure/trade-styles.mjs`: `hall` for merchants, `works` where an engine runs, `clerks` where letters are written and people are heard, `shop` where goods are shown, `study` where one measures and draws, `loft` under a roof of gray boards, `print` with ink and paper, `porch` where what customers bring back is mended, `mill` where water turns the machines, `shed` where the equipment is mended, `kitchen` where one sits down together, `seals` where a seal is given, `laboratory` where one tries things, `gallery` where pictures hang, `draughts` where plans are drawn, `models` where small towns are built, `survey` where the stars hang on the walls and a compass rose is on the floor, and `barn`, `counting` and `proofyard` |
| `front` | The counter of the front office, with the pages of the public site it opens; a house of the staff alone has none |
| `stations` | In the order the work goes: they stand so, clockwise from the left of the entrance. Each has its `id`, `title`, `screens` and `create` as in a layout; its `build`, one of desk, counter, table, bench, lectern, wallboard, cabinet, shelf, rack and hearth; up to three small things `on` it that say what is done there, of `js/pure/props.mjs`; and its `readings`, each with its kind and look, from left to right |
| `bay` | One station more in a secured corner |
| `home` | The desk in the middle, with the app's Home. It may have another `title`, `build`, `screens` and small things, and `readings` of its own |
| `floor` | What is painted on the floor of the staff's part besides the trade's carpet, as in a layout |
| `motion` | The one thing that moves by itself now and then, of `js/pure/motions.mjs`, such as a governor, scales, a kettle, a pigeon or a windmill; or a `character` in its place, and not both |

The clear ground, the index cabinet, the settings cupboard, the lamps, what hangs on the walls and the house's sign are placed by
themselves. What there is not, and what does not fit, is an error that names the station, as a fourth small thing on it is.

| To add | Do |
| --- | --- |
| A room | `build/rooms/<house>.json` and what is made from it; the app's two files in `service/ironstone/three/rooms/`, and its sources in `screen-extend/`; and what the specs know of it, `test/rooms/<house>.js`. No table is shared with other rooms |
| A style for a trade | An entry of `js/pure/trade-styles.mjs`: its paints, its pattern of floor and wall, and what hangs and stands about |
| A station | An entry of `stations` in the layout. `screens` are sections of the app by their screen's name; the server gives their titles, and only those the user's own menu has. `create` lets it have the matching entries of the shell's quick create: `true` those of its sections, two at most, or up to three by their kinds. A form whose page stands outside the sections has its section in `sections` of the app's file. A station none of whose sections a user has is plain furniture to them |
| A piece of furniture | A function by the name of `build` from the parts of `js/pure/fitting.mjs`: in `js/pure/fittings-trades.mjs` what each trade has in its own style, in `js/pure/fittings-<house>.mjs` what one room alone has |
| What a station says | A reading in a source `<app>.room.<what>` of the app's own file `service/ironstone/three/rooms/<app>.js`, with its sentence for none, one and many beside it; its service in `rooms/<app>.xml`; its name in the app's file in `screen-extend/<component>/`; and a decoration of the layout with its key as `reading`, at a station that holds the page it is read for: who has no section of a station does not find it. The acceptance spec `RoomLists` compares each number with its list, for the people that `test/rooms/<house>.js` names |
| A look for a reading | A look of its kind in `js/pure/looks.mjs` (`looks-stack.mjs` and `looks-desk.mjs` for a `stack`, `looks-signs.mjs` for a balance, a trend, pegs, a tray and a bell), named by `look` in the layout. It draws the kind and the state and no number. `RoomPictures` with `--param rooms=looks-1` shows each in every state |
| A counter | An entry of `counters` in the layout, and in the app's file its page in `sitePages` and the text of its station's card, by the station's id, in `counters`. The site is the setting `three@pass-site`, and the link is by https to that site's own host, which has to answer there |
| A character | An entry of `characters` in the layout; its figure in `CAST` of `js/pure/cast.mjs`, by the entry's `build`; and in the app's file the text of its card and the sections it knows, by its id, in `characters` |
| One that [can be asked](#who-can-be-asked) | A directory of `mod/cast` with its brief, `AGENT.md` (under 2,000 characters), and its `station.json`, whose members are at the top of `script/Cast.js`; and in `data/ThreeAgentData.xml` its agent, the four rules of what it may use and its questions. `Cast.spec` checks that these agree and that each screen the brief names is there and is one it may read |

What such a file of an app holds is at the top of `service/ironstone/three/RoomSources.js`. An app is one of any component: its
screen is extended where it is, as `screen-extend/tools/screen/System.xml` does.

A reading is one of thirteen kinds:

| Kind | Its value | Drawn as |
| --- | --- | --- |
| `stack`, `slips`, `flag`, `tray` | How many there are; `tray` of what is not read | A pile in three steps, slips on a board, a flag that is up, letters in a rack |
| `amount` | A sum of money, or a quantity | A book, a ribbon or a rule, up or closed |
| `balance` | Two amounts, `value` and `other` | Scales that lean to the heavier |
| `trend` | A figure now, and `before` | An arrow up, down or level; none where the time before is not known |
| `timeleft`, `level`, `progress` | Days, a part of a whole, and what of a list is done | An hourglass, a candle, pegs in a board |
| `pegs` | Some `of` a whole, or a list | Coats or tools on a board, and the empty hooks |
| `bell` | That something changed: 0 or 1, never how much | A bell that has rung, or hangs still |
| `model` | A row for each thing | The racks in small |

It is in one of six states: `ok`, `zero`, `missing`, `withheld`, `stale` or `failed`. Its sentence is made once, on the server, and is the
same on the card, in the live region and in the room as text. A `missing` one is not drawn. A pile has its next step at 5 and at 20, or
where the reading says what is `normal` there, `{low, high}`. The number on a station's name is the first of its counts that is not zero,
in the order of its decorations: the readings of a station overlap, so they are not added up. One that opens a page which is no list of just
what is counted (`open`) gives no number there. A `flag` that says only that there is something has the unit `change`.

What a user may not see is not sent to the browser
([what a room says](security/Attack-Surface-Apps-THREE.md#what-a-room-says)), so nothing here has to hide anything.

### A room to meet in

`mod/millrace/world/meeting.json` is the small room behind a building's meeting door, for eight; it takes the style of that
house's trade. A venue is a folder of `mod/venues/`: `world.json`, with its title, its number of seats and how many it holds (50 at most, as a call does), and
`room.json`. What is there is in the list of *Meeting rooms*. All are rooms as above, with these members
more, whose format is at the top of `js/pure/room.mjs`:

| Member | What it says |
| --- | --- |
| `places` | Where the meeting shows something: `screen`, `board`, a `plaque` at each seat, `quill`, `agenda`, `sandglass`, `order` (the rail with the tokens of who wants to speak) and `notes`. One that names a `station` stands on it, and goes when it is looked through |
| `turned` | A station that stands aslant: its degrees, and its own width and depth |
| `outside` | What is seen around it, in place of nothing, and the light it gives by day and in the evening: `city`, `cloud`, `sea` or `park`, of `js/pure/outside.mjs` |
| `open` | `true` for a room without walls, whose edge nobody walks over. It needs an `outside`, and nothing hangs in it |
| `high` | How high its walls are where it is a hall, in metres |
| `within` | How far the ground goes where it is no rectangle: a place and a radius. Nobody walks beyond it but to a door |
| `high`, `wall` of a station | How high it is drawn where that is more than its shape says, and the wall it hangs on or stands in the place of. What is so high is looked through as it hides you, and with a `wall` also as the view comes from behind it, as that wall sinks |
| `peaks` | How high something stands over a wall, for the camera to have it in the picture |

A second screen is a station `screen2` with a `screen` of its own; it shows and offers what the first does. The ground is level wherever somebody stands or sits, as nothing that walks knows a
height, so screens hang high enough to be seen over the heads.

**Rows of seats are made.** `build/venues/<venue>.json` is the layout with `rows` in it: how many there are, the seats of each, how far apart they are, the aisle, and for half rings the `arc`.
`node build/rooms.mjs` makes `room.json` from it, with the benches and a plaque for each seat, in the order in which they are taken: from the front, and from the aisle outward. A venue without
such a file, as the Clock-face room and the Summit table, is written by hand. `node build/rooms.mjs --check` reads all of them: that the layout is sound and is what its file gives,
that `world.json` has a title and its numbers are right, that one can walk to every seat and no two are on one another, that the ground is level wherever one can walk, that each screen
and board has something on it and is as high as it says, and that no screen begins behind the head of somebody before you.

What the places show is `MeetingStage` of `js/meeting-stage.mjs`. `MeetingStage.make(world, space)` draws it into a room, `update(meeting, now, level)`
with each picture, and `dispose()` gives it back. It reads a meeting and changes nothing of it. Call `update` from an actor of the
world (`world.actors`), which is before the picture is drawn. After it, as in `onFrame`, each change takes one picture more.

- `update` answers what the page wishes to receive: `cameras`, the layer of each person's camera, and `screen`. What is not in view is
  `none`. Hand it to the meeting each time, and wish for nothing while the page is hidden, when no picture is drawn.
- At most 16 cameras are wished for at once, 9 at *Medium* and 4 at *Low* (`receivedOf`): whoever speaks, whoever has a hand up, who was received and spoke within the last 20 seconds, then the largest in view.
  One's own is received from nobody and is always drawn. A plaque without its camera has the initials.
- Whoever has no figure has a plaque, at a seat they keep. Where there are fewer seats than people the last plaque counts the rest, and
  whoever speaks or raises a hand takes the seat of who has been silent the longest. With `placeOf` in the options, those who have a figure
  have none, and six at most of those in view have a card over their head: whoever speaks and whoever has a hand up, also
  without a camera, and then the nearest whose camera is on.
- The tokens on the rail have the letters of who wants to speak, the next one from the left and larger. Over the big screen a red lamp
  is lit while the meeting is recorded.
- All plaques and tokens are one texture and one call. A cell of it is drawn again as the camera brings a picture, at most 11 times a second, 7 at
  *Medium* and 4 at *Low*, and once a second in a still world. A stream that stands still costs no picture.
- A camera fills its box. One that is held upright is shown whole on the screen, and on a plaque from near its top.
- A board is painted once somebody has looked at it for a moment. It is live for who stands within 5 m of it, and comes down as soon as
  they may not read it.
- Letters on a wall are as large as they have to be to be read in the window as it is, or are left out.
- `pick(ray)` answers what of the meeting a click is on, and in `opens` what that leads to: somebody's card (`legId`), a page (`path`, `url`), `flat`, or the page's `list`, which is
  `people` for the last plaque and `order` for the rail. `labels`
  has the names for the plaques.
- `MeetingFlat` of `js/flat.mjs` is that: what is shown, large in the page over the room, with what the call can do with it. Meanwhile
  `update` is called with `isFlat`. What beside it keeps its keys, such as the buttons of the call, is marked `data-flat-stays`.

The rules of all this are in `js/pure/meeting-view.mjs`. `MeetingStage` (`test/client/`) checks them, `Rooms` the layouts, and the acceptance spec
`VenuePictures` draws each room with twelve people whose cameras move: `--param rooms=clockface` takes one of them, `--param people=50` fills it, and
`--param trades=all` shows the small room in the style of every house. `Venue` is a meeting of three browsers in a call of the server's own, with
`--param shots=true` for its pictures.

### Mods on the server

What another component adds to the town is a mod, `mod/<modId>/mod.json` in that component and what lies beside it. How to write one is in [Mods](Mods.md). `script/Mods.js` finds them,
`script/ModCheck.js` has the members of `mod.json`, and the one sentence that names the member where something is wrong. A mod with a fault is
logged, listed on the page Mods and left out; the others and the town are as they were.

- **On and off.** A mod is off until an administrator turns it on. Each change is in the audit log (`ironstone.three.WorldModSetting`). What mr-three
  itself has in `mod/` has no switch. When it is off, its house, room, readings, walks, acts, words and specialists are gone on the server too. Its
  component runs on: its app, its public files and its sources are still there for who may open their screens, and so is its agent in Assist.
- **How soon.** Turning a mod on or off and a change of its settings hold from the next request on the same server, and on the others of a cluster as
  soon as they hear of the changed row (the entity cache's message, a moment as a rule). A page that is open shows it when it reads the town again; who
  stands in a place loses a word or the place with the next answer about it, after 35 seconds at the latest. A changed `mod.json`, and the mod of a component
  that was loaded on a running server, are found within a minute, on each server by itself (the cache `mr-three.mods`).
- **Lots.** The house gets a lot when its mod is turned on, in the district it asks for where one is free, and keeps it, also while the mod is off. So no
  house ever moves. Its number is the lot's: 24 for A to 29 for F. Where no lot is left the page says for which mods they are kept, and an
  administrator can give up the lot of one that is off. A mod whose component was taken away, or whose `mod.json` has a fault now, stays on the page while
  it is on or has a lot, so that both can be taken back.
- **Whose it is.** Houses, rooms, patches and specialists are the same for everybody. The script, the words, the walks and the looks of a mod with
  `"optional": "user"` are gone for a person who turned it off.
- **Hidden apps.** A mod with an app is not there for a person from whom that app is hidden (a [garden](#closed-houses-and-the-works)): its lot is bare, and
  the plan, its version, the directory, the walks, a room, an act, a knock, a reading, what it keeps and a meeting behind its door are answered as where it is not
  installed. So such a mod speaks to other pages in its own house only, reads sources of its own app only, and has no venue.
  A mod that `requires` such a one is hidden with it and has no venue either, and so is a look that stands on the look of one (`knownTo` in `script/Mods.js`).
  Whatever answers a person of a house or a room by its name asks `told` of `script/Town.js`, never `layout` or `room`, which have the town of everybody.
- **Patches.** `patch/<house>.json` puts a station into a slot that a room's layout offers: the wheel mill, the repair shed, the drawing office and the post loft have
  one, `floor`, 3 × 2.2 m (`"slot": true` in `build/rooms/<house>.json`). A house with a front office has no such floor to spare, and neither has the barn. The format of both is at the top of
  `script/ModPatch.js`. A reading of it is called `<app>.<key>` in that room. What fails in the script of the mod costs
  its own readings and characters alone, and is named on the page Mods.
- **Looks.** `theme/<themeId>/theme.json` is a theme pack; its members are at the top of `script/ThemeCheck.js`. `words` calls a text of the town otherwise,
  on the page, in the directory and in the terminal, before it is translated (`script/Words.js`). The directory finds a house by the names of
  every pack that is on. What a pack says of another mod's house belongs into its member `mods`, by the id of that mod: it is said only to who may know of that one.
  The words themselves are not in the `theme` that a page gets, as the server says them.
  At the top `buildings` has the town's own houses alone. A text with a place in it, such as `Others: ${count}`, can be said otherwise with that place and no
  other; it is filled by `fill` of `script/Words.js` and never run. A look has the settings of the one it extends, under its own.
- **What it keeps.** `Town/modState` keeps small values, 4,000 characters of JSON each and 50 for a scope: `user`, for one person; `space`, for who
  has the app of its house, wherever they stand, where `mod.json` has `"state": {"space": "app"}`; `world`, for everybody who has the mod, written by an administrator of
  the village. Where a person is never belongs there.

### A thing with a card

An object of the plan is drawn, named and answers by its `kind`, which stands in four places:

| Place | Gives |
| --- | --- |
| `OBJECTS` in `js/pure/town-parts.mjs` | What is drawn (the ceiba is `greatTree` there) |
| `TALL` in `js/town-stage.mjs` | Its height, and with it what a click finds |
| `THINGS` in `js/village.mjs` | What Enter and a click do there, and the words of the prompt |
| `THINGS` in `js/pure/places.mjs` | Its name over the town, and the text of its card |

The links of a card are in `card` of `screen/village/Town.qvue`. What says something of the [street](#what-stands-at-a-stop) has no name over
the town, and its card is made in `js/pure/street-words.mjs` instead: it is offered only to who it says something to.

### A meeting

| File | What it does |
| --- | --- |
| `script/Entry.js`, `script/Rights.js` | Who may enter the village; and the same of any account, read from the tables, for who is not the user of the request |
| `screen/venue.xml`, `script/Meetings.js` | The requests of a meeting, each about one whose call the user may join; what the page is told of it |
| `screen/venue.qvue`, `js/venue-page.mjs` | The page: the view before the meeting (`JoinView`, over the town as well), the meeting as text with its buttons, the list |
| `js/meeting.mjs`, `js/pure/meeting-roster.mjs` | `Meeting`: the call as plain data with `on(listener)`, read from `moqui.call`; `join`, `want`, `hear`, `hand`, `leave`. Who is there, and whose figure is whose |
| `js/venue.mjs` | `moqui.threeVenue`: the meeting this page is in, which outlives its page; it closes the town and leads back to it, and says over any other page what is kept |
| `js/venue-world.mjs` | The room behind the page: what `village.mjs` is for the town, with the same `inside.mjs`, `together.mjs` and `presence.mjs` |
| `css/three-meet.css` | The styles, in the colors of the client |

- "Join in 3D" is an `ext-action` of the Call screen that `js/three-view.js` speaks for (`moqui.ext.offer`): it asks `roomCalls` of the venue whether the room is one.
- Nothing of a meeting is kept here: who is in it, who may join and what is shown are the call's. A `WorldRoom` says only where a chat room meets.
- The place where its people see each other is `three/meet.<chatRoomId>`. In it is who is in the call, so the service answers `memberIds` for it: each
  figure comes with the user it is of (`memberId`), and the plaque or the card over the head is theirs. Whether one may write to them is a `userId`, as in the town.
- `people` has an entry for each leg of the call, not for each person: a second window or a phone is somebody of its own, with a seat, a picture and a hand of
  its own. `count` is of persons, and so are the last plaque and the doors. A figure is the leg's whose `tab` it has, the four letters of `moqui.tab`, which the presence and the call both have from
  the page: its whole id goes to the server in a frame of the socket or in a request's body, and never into an address; where one of the two has none it is one leg's of that user, and never of two. A phone or an agent walks nowhere and has none.
- A leg whose page has gone from the call's media, as while it is loaded again, is shown as connecting and muted until the server ends it.
- What is received of the others is what is in view: `want` is told of it with each picture. While the page is hidden nothing is received, without a
  room only what lies flat, and on a poor network a shared screen that is looked at and no camera, for which there are initials.
- What the call's own window offers and the venue has no request for (adding people, a keypad, handing over, Assist, saving the transcript) is named in `WITHOUT` of
  `js/meeting.mjs`, which goes with each join (`without` of `moqui.call.join`), and the window does not offer it. `Meetings.spec.js` finds a control of the window whose
  request is neither in `venue.xml` nor in that list.
- `place` tells the page by what the user is in the call (`legs`): whether a page is connected by it, and which is the asking tab's own from before it was loaded
  again. It is asked by POST, as the tab's id is part of the question. The page keeps no note of its own for it.
- While the view before a meeting is open the shell's bar *You are in a call* is not over it (`moqui.call.showLobby`), as the view says the same.
- A request that a page of a call makes and `venue.xml` does not name is refused there. A new one is named there and in `THREE_VENUE` of `data/ThreeSetupData.xml`.

### The page over the town

The town is drawn on one canvas behind the shell, and stays while screens open and close over it. The page is ordinary HTML
over it. All paths below are under `screen/threestatic/`.

| File | What it does |
| --- | --- |
| `js/three-boot.js` | `moqui.three`: starts the town when its page opens, and keeps the level of detail |
| `js/village.mjs` | `moqui.three.village`: the state, the ways (`goTo`, `visit`, `act`, `look`, `turn`, `zoom`) and what it tells (`on`) |
| `js/pure/blocks.mjs`, `js/lone-trees.mjs` | What can stand between the view and the person, and how one tree of many fades there |
| `js/reader.mjs` | When an answer is asked for again: by its seconds, after a change of the shell's counts, and only while it is seen |
| `js/town-data.mjs`, `js/room-data.mjs` | What is asked: the plan and what waits, for the map and the town; a room and what it reads |
| `js/street-data.mjs`, `js/street-list.mjs` | What stands in the street, asked for once the town is there; and as lists beside the map |
| `js/inside.mjs` | The village while the user is in a room: doors, stations, where they are and what the prompt says |
| `js/room-stage.mjs`, `js/pure/room.mjs`, `js/pure/room-check.mjs` | How a room looks, where one can walk in it, and what is wrong with a layout |
| `js/meeting-stage.mjs`, `js/meeting-pictures.mjs`, `js/pure/meeting-view.mjs` | What a meeting shows in its room, the canvases it is drawn on, and the rules of it; `js/flat.mjs` shows it flat, `js/meeting-demo.mjs` makes one up |
| `js/pure/station.mjs` | The card, the names, the place line and what is said of a station, worked out of the server's answer |
| `js/labels.mjs`, `js/pure/places.mjs` | Where the names go, which are left out, how far and which way a place is |
| `js/pure/minimap.mjs` | The small map: the drawing of `js/pure/plan.mjs`, painted once, with the paths and the marks over it |
| `js/pure/paths.mjs`, `js/path-list.mjs` | The paths of the business: which there are, what each looks like and where it runs; and their switches, for the map and the town |
| `js/pure/ribbon.mjs` | The same paths in the paving of the streets, for `setPaths` of `js/town-stage.mjs`: finer for who walks there, broader from high up |
| `js/basket.mjs` | The number of what waits, and its menu |
| `js/hud.mjs`, `js/satchel.mjs` | The way back from an open app, with the button that puts its record into the satchel and the mark that one still hears who is near; and the stick |
| `js/tracker.mjs` | Where one works, the day and the satchel: what is asked, and the column that shows it |
| `js/way.mjs`, `js/guide.mjs` | Where one is led, in words, and the dots on the ground |
| `js/walks.mjs`, `js/pure/guided.mjs` | The guided walks: the stop one is at, the list of them, and the check of their files |
| `js/together.mjs`, `js/pure/people.mjs` | `moqui.three.village.others`: who is here, by the frames of a presence (`meet`), and what is done with them; names, offers and what is said |
| `js/people-stage.mjs`, `js/crowd.mjs`, `js/pure/crowd.mjs` | How the others are drawn: the nearest as figures, as many as the place leaves room for, the rest as one crowd in two calls, plainer far off; who is behind the glass in one tone |
| `js/figures.mjs`, `js/pure/figures.mjs` | A figure of a look, how it moves and what it can do; looks, hats and cloaks, the rings, and the signs left in a place |
| `js/people-page.mjs` | The names over them, the list, the card and the line of what somebody does |
| `js/meeting-doors.mjs`, `js/pure/meeting-doors.mjs` | The meeting doors of the street: which there are, where one stands at a house, what it says, and the knock |
| `js/knocks.mjs` | A knock and its answer, on whatever page is open |
| `js/people-demo.mjs` | Made-up people, for measuring and pictures |
| `js/acts.mjs` | An act and what came of it, for the map and the town; `script/PageActs.js` is the same for the pages of text |
| `js/sounds.mjs`, `js/pure/cues.mjs` | The sounds, each made of noise and tones when it is played |
| `js/pure/theme.mjs`, `js/pure/theme-millrace.mjs`, `js/pure/theme-millrace-rooms.mjs` | Who builds each thing of the town and the rooms, by its slot and its key: the look that is built in, over which mods and a pack may be put |
| `js/pure/pack.mjs`, `js/pure/theme-check.mjs`, `js/pure/chrome.mjs` | A [look](Mods.md#a-look) as slots of that, what is wrong with one, and its colors for the page |
| `js/mods.mjs`, `js/mod-hud.mjs` | The host of [mods](Mods.md), and their places on the page |
| `css/three-world.css`, `css/three-hud.css` | The styles; the colors are those of the map, `css/three-map.css` |

- An element that takes the pointer needs `data-three-controls`; without it a click goes through to the town.
- An element that names should not lie under needs `data-three-cover`.
- An element that uses the arrow keys itself needs `data-three-keys`.
- What stands beside the page (the menu, a call, Assist where it is docked) or lies over it at the right (the tray, Assist in a window under
  1440 px) moves the picture: `clear()` of `Town.qvue` tells the village which part of the window it has.
- Enter does what the prompt says only while the focus is on nothing that takes Enter itself; the prompt shows the key only
  then. A click on a control, and walking by the keys, let go of the focus.
- The street is kept while the user is in a room: it is not drawn, moved or read for, and is there at once on the way out. A room is
  given back as they leave. Its files are asked for with the first visit.
- Whatever changes the picture asks for one frame with `world.wake()`. That does not end the scenery's rest; only what the person does
  ends it (`world.stir()`). A part that moves by itself moves by `seconds * lively`, so that it stops and goes on without a jump.
- `goTo`, `look`, `act` and the state are the same inside. There, `state.space` is the id of the house, and `state.zone`,
  `state.station` and `state.portal` say where in it the user is.
- The canvas is hidden from a screen reader. Whatever the picture says has to be on the page in words too.

`/qapps/village/Town?measure=1` shows how fast the town is drawn, and puts up to 50 made-up people
there, to check a machine: `&people=20` has them there at once. The scenery does not rest there. On a phone it also offers another way to look around, to compare with the usual one: *One
finger: pans* moves the view over the ground, which stays under the finger, and two fingers zoom and turn it as on a map; the view stays
near the person and comes back to them as they walk. *Stick: hidden* leaves walking to a tap. Neither is kept.
