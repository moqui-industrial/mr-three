# Attack surface: IronStone THREE (mr-three)

THREE draws a town behind the application shell and reads what a building shows from the app that owns it. It also draws viewers on business screens, from the rows those screens have read. It adds no servlet, socket, token route or public page. It says who may be where in the village for the rooms of people on the framework's own notification socket ([Who sees whom](#who-sees-whom)). Sign-in, sessions and headers are the framework's ([Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md)).

## Mounts

`MoquiConf.xml` adds three screens to the framework's screen tree.

| Path | Screen | Who |
| --- | --- | --- |
| `/qapps/village`, `/apps/village` | `screen/village.xml` | Staff who may enter the village ([Who may enter](#who-may-enter)), and of some of its pages a customer who may visit it ([Visitors](#visitors)) |
| `/qapps/venue`, `/apps/venue` | `screen/venue.xml` | Whoever is signed in and may join the call of the chat room that a request names ([Meetings](#meetings)). Not in the menu |
| `/threestatic` | `screen/threestatic.xml` | Anyone (`anonymous-view`): scripts, styles, the 3D library and the art kits (`.glb`). No data |

`screen-extend/webroot/screen/webroot/qapps.xml` adds to the shell's page, and never to a page of the password vault:

- for every signed-in user, `threestatic/js/three-view.js`, which registers the component `m-three-view`, and the setting `three`: `base`, where the engine's files are (a path of this origin), and `world`, whether this user may enter or visit the village. Neither says anything of an app;
- for a user who may enter or visit the village only, the town's boot script and its styles.

As for every app, `/qapps/village` itself answers any signed-in user with the shell's page, and what the village shows is asked for under `/apps/village`, where the rules below hold. For a user who may not enter, that page has nothing of the village but its path, in the list of where no browser reports anything ([What is recorded of a request](#what-is-recorded-of-a-request)), which every page is given.

## Who may enter

A user needs both of these, and the root screen refuses anyone else but a [visitor](#visitors) (403) before a screen or a transition under it runs:

- the grant on the artifact group `THREE_WORLD`, which the groups `THREE_WORLD_USERS` and `ADMIN` have (`data/ThreeSetupData.xml`);
- a yes of `script/Entry.js`, which asks for the permission `THREE_WORLD_ENTER` and for staff: a member of an organization of the installation that is no household, or an administrator (`worksHere`; the same in a request of a household). A user with the permission `EXTERNAL_USER` or `PROJECT_CLIENT` is refused, and so is a guarded account (`GUARDED_ACCOUNT`, such as that of a child who works for the business too), whom nobody in the street or in a room of everybody is to talk to while nothing can say that who looks after them allows it, and an account without an organization, as the public site makes them, even in a group that has the grant.

The same script decides whether the village is in the menu, whether the shell's page has its script, and whether its services answer, so none of them says more than another. `test/Village.spec.js` asks every screen and transition as each kind of user.

The group `THREE_WORLD_USERS` has a row in the capability registry, which describes it in Admin › Access as for staff only (`data/ThreeSetupInitialData.xml`). Its grant has the filter sets `MANTLE_PRIVATE_CONTACT` and `MANTLE_USER_ORG`, that of `ADMIN` `MANTLE_PRIVATE_CONTACT` and `MANTLE_ACTIVE_ORG`, and that of the visitors `MANTLE_PRIVATE_CONTACT`: the village reads no app's records itself, and a service that came to do so would be bound by them.

## Visitors

A customer's or supplier's own account in the group `THREE_WORLD_VISITORS` may visit the village. `mayVisit` of `script/Entry.js` says who that is, and it is never true together with
`mayEnter`. It is asked anew with every request, and a read that fails refuses. All of these are needed (`test/Visitors.spec.js` takes each of them away):

- both permissions of the group, `THREE_WORLD_VISIT` and `EXTERNAL_USER`. The second makes the account one from outside for the whole framework: no agent, no record room, no drive, no voice, and
  names only by a shared chat;
- none of `PROJECT_CLIENT`, `GUARDED_ACCOUNT` and `THREE_WORLD_ENTER`;
- no place of work here, no administrator, no member of a household or of its group;
- Mantle's own rule of who acts for themselves (`selfOf` of `ExternalAccess.js`): the account's address is verified and still the same, and its party has no relationship to one of our organizations as an employee, agent,
  member or representative. An account without a party needs the verified address alone.

The group has a row in the capability registry (`data/ThreeSetupInitialData.xml`), so that Admin › Access gives it (`AccessServices.store#Membership`, `ADMIN_ACCESS_MANAGE`). Whose account
may have it is one rule of Mantle's (`CustomerAccounts.js`), which Admin's choice of a member, the giving and `mayVisit` ask: nobody who works for or acts for an organization of ours, now or
from a later day, and nobody in a group that is not for customers. Entity ECAs of Mantle's (`AccountGroups.eecas.xml`) refuse any other account a new or resumed membership of a group that grants
`EXTERNAL_USER`, now or from a later day, and refuse that permission to a group with a member who is no customer, on the rows and so whatever writes them: Admin, an invitation, a hire, an import, System's *Add Group* and the data tools.
Who may not manage access is not told the reason. An address that is not verified is told in the choice and refused by `mayVisit` alone. Who is from outside already is asked only whether they work here.
**Not held by it**: a load of seed data; a membership of a household (`byHousehold`), which has its own rule; the role map of a single sign-on, or another write with nobody signed in, which is
logged as a warning, since a refusal would shut the person out; and a customer who comes to work here later, whose membership stays until it is ended, which who hires them is told (but not where an
employment or a membership that had ended is opened again). The sign-on gives the group again as long as the directory names the role. An administrator has more ways past it: `byHousehold=Y` sent by hand
to System's *Add Group*, a load with entity rules switched off, as a snapshot's restore has, and a visitor's account moved to the person of an employee.
Such an account loses what `EXTERNAL_USER` closes, and is no visitor; none of these gives it a right.

**Two locks, each enough by itself.** The artifact group `THREE_WORLD_VISIT` names each screen, transition and service, with no pattern and `inheritAuthz` N. And `check` of `Entry.js` has its own list, `VISITS`,
of the page and the transition that are asked for, so nothing more opens by a grant that an administrator adds. It refuses any further name in the path. What every screen has without
declaring it (`actions`, `formSaveFind` and so on) is refused by the list alone. For `admit#Person` and `store#Presence`, which are granted to every user for the meetings, what they ask themselves is the one lock.
`Visitors.spec` reads the screens' files: a new page or transition fails it until somebody says whether it is open.

| Thing | For a visitor |
| --- | --- |
| `Map`, `Town`, `Directory`, `Room` | Open. The town is `Map/town` with each front that has an open counter `shuttered` and every other house of an app a `garden`, whatever the account may open and whatever `locked-doors` says; of no house its app, component, meeting or path; no mod, path of the business, other app or specialist. It is the same answer with a mod on or off, and what a look says of a mod that it is not made of is left out |
| `Town/room`, `Town/zones` | Open, for a front with an open counter. No book, slip or index. Any other house is answered as one that is not there |
| `Town/state` | Open: what waits for them at the counters and nothing else. No source of an app is asked, also where the account is in the groups of one |
| `Town/seen` GET and POST, `Town/look` | Open: their own preferences |
| `Town/askHelp`, `Room/askHelp`, both POST | Open: [a question to Grok](#a-question-to-grok). Refused to staff and to everybody else |
| `Settings` with `saveHud`, `saveTown`, `savePeople`, `saveShowName`, `saveFigure`, `saveLook` | Open. `saveLook` sets the look alone, and `saveHud` leaves out how houses are named |
| `Counter`, `Counter/place` | Open |
| The root's `actions` | Open: the shell cannot draw the village without it |
| `act`, `Map/baskets`, `Map/street`; `Town/street`, `hud`, `pin`, `reading`, `mods`, `modState`, `walks`, `meetings`, `knock`; `Room/act`, `undoAct`; `Directory/act`, `undoAct`, `unpin`, `knock`; `Settings/saveStart` | Refused (403) |
| `Viewers`, `SettingsSigns`, `SettingsNormals`, `SettingsRooms`, `SettingsMods` and all they have | Refused |
| `actions`, `formSelectColumns`, `formSaveFind`, `screenDoc`, `scanResolve` of any page | Refused |
| The services `admit#Person`, `store#Presence`, `get#SpaceState`, `store#Look`, `ask#Question` of the framework and `find#HelpSources` | Open, changed as above and below. Every other service of the village that a request can reach is refused, and so are the sources, which run as an app. `keep#GeneralMembers` (`allow-remote="false"`) runs as whoever changes a grant, and puts nobody into a room but who may enter |
| The rooms of people `three/street` and `three/<front with an open counter>` | Open ([below](#who-sees-whom)). Any other place is refused as one that is not there, a meeting's too |
| `/apps/venue` | Refused: a meeting is joined by its call |
| The specialists, the travellers' table, the terminal | Refused by the framework: an account from outside has none of them |
| The list of the apps and the menu | One app, the village |

**What a visitor is told of people.** The answer of `admit#Person` has no `sound`, no user id, `saysOnly` with three gestures and the bell, none of which can be said to one person, and for the back of a house
`sees: "none"` with `seen`: who stands there is told of the visitor, and they are told nothing, not that somebody is there. The page says the sentence that this is so in every front, by the server (`notice`), whether anybody is
there or not. Everybody is told of a visitor by `publicName`, or by none: never by the user id, the username or the letters of a tab, and always with `outside`, which the page draws as a tag and says after the name.
`publicName` is the first and last name of the account's own person, both needed, where the user's own row of `THREE_SHOW_NAME` is `Y`; a group's row counts for nothing, and others may
turn it off and not on (`own-preference`). No name is looked up by an address.

**When it ends.** The page of a visitor asks for the town every five minutes and in a room for its state at least every ten, and a refusal closes the village. The rooms of people ask within a minute.

**Accepted:**

- Which apps are installed can be found out by any signed-in account: `/menuData`, `/extItems` and `/apps/<Name>` answer 403 for one that is there and 404 for none, and the shell's settings name the app of the calls. The static files of an app or of a mod answer anybody too.
- `/rest/s1/moqui` is open to every signed-in user, and so to a visitor, at `fill`, `git`, `hosting` and `terminal`, each by its own rules, and at `files/capture` and `wiki/capture`, which refuse an account from outside. The village opens
  none of them. `VisitorAccess` (`test/acceptance`) asks the two captures as a visitor.
- Staff behind the glass see a visitor who is told nothing of them, and hear the bell. The sentence says so.
- Of staff they share a chat with, a visitor is told the username, and nothing where that is an email address.
- Staff with an app open stand at its house in the street, for a visitor a figure without a name, also before a garden. A visitor so sees that somebody goes there, and not to what. They also see staff walk to the glass and vanish.
- A recorded name can equal that of a manager, as its owner may have typed it at a checkout. So it is shown nowhere without the word and the tag.
- A look by chance lasts for half a day, so two visits without a name can be linked by it.

### A question to Grok

Off as shipped (`llm-facade/outside-answers@enabled`), and then no page has the field and a crafted request ends as `unavailable`. The model, the limits, what is kept and who reads it are the framework's
([Outside answers](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-AI.md#outside-answers)). The village adds:

- **Who**: the group has the permission `AgentAskOutside`, which counts only together with `EXTERNAL_USER`, and rows for the two transitions, `ask#Question` and `find#HelpSources`, each with `inheritAuthz` N. `find#HelpSources`
  asks `mayVisit` again. `VisitorAccess` has a customer without the group, a project's client and a child refused.
- **What is read**: `service/ironstone/three/VisitorHelp.js` asks Mantle's services of the public site's Support as the visitor, once for the list and again for each article, so Mantle's rule of who reads what holds, and no other. Mantle finds an article by the words of its own title
  and of its published text (`helpSearch` in `mr-mantle/service/mantle/request/Knowledge.js`): never by a folder's name, which could be an internal one, nor by a newer text that is not published. Which articles count is read
  from the rows with each question, and one that the visitor may not read is neither found nor counted. At most three articles, 3,000 characters of each. The limits are those of a question (`ask#Question`): the articles come by `find#HelpArticles`, which does not count as a search of the Support page, so neither uses up the other.
- **What is told of a failure**: nothing of an article or a title. The log names the service of Mantle that failed, or the article whose published text could not be read, and never the question.
- **Where the question goes**: in the body of a POST, never in an address. The village is a private path of telemetry ([below](#what-is-recorded-of-a-request)). `Room/askHelp` loads the page again, so what came of it waits in the web session (`villageAnswer`), which is a row of the database, for the same user and at most five minutes, and is taken out as it is shown. An older one is
  dropped unread by the next page of a room of theirs that offers the question; until then, or until the session ends, the answer lies in that row.
  The question is in it only where it is to be asked again.
- **What is shown**: the answer as text, never as HTML, and only links that the service returned. The host in the notice goes back with the question as `shownHost`, so a question is not sent to a host the visitor was not told of.
- **How often**: the limits count accepted questions. Pressing the button at all has a tarpit, `THREE_VISITOR_ASK`: 10 in a minute for one user on each of the two transitions, then 429 for a minute.
- **The brief** `mod/cast/grok-the-rock/VISITOR.md` is not served, and holds no secret: a visitor may get the model to say it.
- Accepted: an answer can be wrong, or be on another matter than the articles. The page says that it is no promise.

## What the village reads

| Way | What it answers | Rule |
| --- | --- | --- |
| `/apps/village/Map/town` GET, read only | `script/Town.js`: the town's plan, the texts of the page, what the user chose in the settings, and for each house its door, and for an open one its path. The map and the town in 3D both read it | [What a door says](#what-a-door-says). No record of an app |
| `/apps/village/Map/baskets` GET, read only | `ironstone.three.SpaceServices.get#Baskets`: for each house what waits, as numbers, each with the list it opens. It takes one parameter, `facilityId` | Who may enter. The service reads nothing itself: it calls the framework's `ShellServices.call#Providers` with the hook `world-source`, for the sources named `<app>.door.<what>`. Some answers are [kept for a while](#what-is-kept) |
| `/apps/village/Directory` | The two above and `street` as a list; the parameters `townText` and `townWaiting` narrow it | The same. They are compared with names, and reach no query |
| `/apps/village/Town` | The page of the town in 3D, the same file for every user. It reads the town, what waits and the street; in a terminal, in plain HTML and in print it is the directory | Who may enter |
| `/apps/village/Town/street`, `/apps/village/Map/street` GET, read only | `ironstone.three.StreetServices.get#StreetState`: what stands in the street for this user, as sentences with the page each opens: the handcarts, the job board, the day, the ridge terrace and the signs. It takes no parameter | Who may enter. As `get#Baskets`, of the sources named `<app>.street.<what>`; [what each says](#what-the-street-says). The titles on the job board are those of records of the user's own queues. [Kept for a while](#what-is-kept) |
| `/apps/village/Town/hud` GET, read only | `ironstone.three.TrackerServices.get#HudState`: the organization and the facility this user works in, by name; the first three items of their Today, with the counts; and the records in their satchel, each with its title and page. Its parameters are `counts` (digits and dots, a part of what an answer is kept by) and `anew`. The today-source services it runs are those of the shell's own data for the user, and cannot be named in a request | Who may enter. As `get#Baskets`, of the sources named `<app>.hud.<what>`: Today and the records are Commons' own answers, the facility Warehouse's and the organization Accounting's. The records of the satchel are read anew each time: one that the user may no longer see is not there, and nothing says so (`test/Hud.spec.js`). The rest is [kept for a while](#what-is-kept) |
| `/apps/village/Town/pin` POST | `ironstone.three.TrackerServices.store#Pin`: puts a record (`entity`, `id`) into the user's own satchel or takes it out. One that no page of an app shows this user is refused with the same words as one that does not exist | Who may enter. It writes the user's own preference `THREE_SATCHEL`, five entity names and ids at most and no title. The shell's `/apps/setPreference` writes the same preference with any text, so no more than five are read from it |
| `/apps/village/Directory/unpin` POST | The same service, to take a record out | The same |
| `/apps/village/Town/reading` GET, read only | `ironstone.three.ModServices.get#Reading`: what one source of a mod answers. Its parameter `source` is a name that a mod which is on declares (`script/Mods.js`), and any other is answered as none, as is one of a mod whose app is hidden from this user or that they turned off | Who may enter. The source runs as its app, for who may open its screen |
| `/apps/village/Town/mods` GET, read only | `script/Town.js`, `modsFor`: the ids of the mods that are on and whose app is not hidden from this user, with their apps and houses. The village's own services ask it, to answer of any other mod as of one that is not there | Who may enter. A mod that is not in the answer is not told of |
| `/apps/village/Town/modState` GET, read only, and POST | `ironstone.three.ModServices.get#ModState` and `store#ModState` (`ModState.js`): what a mod keeps, by `mod`, `scope`, `space` and `key`; `value` is JSON of 4,000 characters at the most, 50 values of a scope | Who may enter and has the mod on. The scope `user` is the user's own by the session; `space` needs the app of the mod's house open to them; `world` is read by who has the mod and written with `THREE_WORLD_ADMIN`. All else reads as empty and is refused to write in the same words, whether the mod is there or not (`test/Mods.spec.js`) |
| `/apps/village/Town/look`, `/apps/village/Settings/saveLook` POST | `ModServices.store#Look` and `store#OwnMods`: the user's look and which mods they do without. A look that is not offered to them is refused as one that is not there | Who may enter; the user's own preferences `THREE_THEME` and `THREE_MODS` |
| `/apps/village/SettingsMods` and its `storeMod`, `giveUpLot`, `storeSettings`, `storeLookSetting` POST | `ironstone.three.ModServices.get#Mods`, `store#Mod`, `store#ModLot`, `store#ModSettings`, `store#LookSetting` (`ModAdmin.js`): the mods of the components, which are on, and what is set of them. Paths in a `mod.json` are ids or names without dots below the mod's own directories. The script of a mod that is on runs in the page of each person who has it on, with their session, as every script of a component does; the page says so before it is turned on. What is set of a mod is sent to those people | `THREE_WORLD_ADMIN`, asked by each service. Each change is in the entity audit log |
| `/apps/village/Town/walks` GET, read only | `script/Walks.js`: the guided walks, with the pages that are in this user's menus and the ids of the stations that are there for them (`Room.js`). It takes no parameter | Who may enter. No record of an app. A house that is not open to the user is named as on the map, or is not there under `locked-doors` `hide` |
| `/apps/village/Town/meetings` GET, read only | `script/Meetings.js`, `doors`: the houses whose meeting door this user may see, and for whom the meeting is theirs its name, how it stands and the way in. It takes no parameter | [Meetings](#meetings) |
| `/apps/village/Town/room` GET, read only | `script/Room.js`: the room behind a house's door, with the layout cut to what this user may see. Its parameter `house` is compared with the houses of the town, and any other value is 404 | [What a room says](#what-a-room-says). No record of an app |
| `/apps/village/Town/zones` GET, read only | `Room.js`: of the same room only its size and the zones that `Town/room` has, each with its area, whether this user may enter it and how they see those in it. The parameter is `house` | The rule of `Town/room`. No room for this user is one answer, whatever the reason |
| `/apps/village/Town/seen` POST | `ironstone.three.PresenceServices.store#Presence`: where others see the user (`shown`) | Who may enter; nobody but the user themselves, unless it is to be seen nowhere. [Who sees whom](#who-sees-whom) |
| `/apps/village/Town/seen` GET, read only | `script/Seen.js`: that choice, for the user themself | Who may enter |
| `/apps/village/Town/state` GET, read only | `ironstone.three.SpaceServices.get#SpaceState`: what the stations of a room read, as sentences with the list each is of. With them are the acts of the app that this user can do at its stations now, each with its parameters, as [the app's source `<app>.acts.<what>`](#what-can-be-done-from-the-village) offers them. The parameters are `house`, `part` (a secured bay), `facilityId`, `organizationPartyId` and `anew` ([below](#what-is-kept)) | As `get#Baskets`, of the sources named `<app>.room.<what>` of the app whose house it is. [Kept for a while](#what-is-kept) |
| `/apps/village/Room` | The two above as text; the parameters `house` and `houseBay` choose the room and the bay | The same |
| `screen-extend/<component>/screen/<App>.xml`, the sources of an app | `ironstone.three.DoorSources`, `WarehouseSources`, `StreetSources` and `rooms.<app>` (`allow-remote="false"`): counts and sums made by the services of the app's own pages, in the proof yard the names of the user's first five work items and of what their running timer is on, in the bargain hall those of their first five open opportunities, in the clock house the titles of their first five events of today, in the post loft the names of the first five chat rooms with something unread (a direct message has none and is not named), in the mending porch and at the factors' scales the subjects of their first five open cases and purchase requests, in the print yard the first five dates of Marketing's own Upcoming, in the repair shed the names of the first five work orders assigned to them, in the survey loft those of the dashboards they have starred, of their own scheduled reports that failed and of the cards of the Insights home with open work on them, in the guild kitchen how long they themselves are clocked in and where, in the winding house the lines of the System home's own list of what needs an administrator, and in the street the titles on the job board, the names of the day and the numbers of the signs. `screen-extend/tools/` has the sources of System and that of Dashboards, whether an alert fires, and `screen-extend/dev-aide/` that of Dev AIDE, where it is loaded: how many changes of the site are not published, and whether a restart is waited for | Each runs as its app, in the frame of a screen of the app, with that app's grant and entity filters. A user who may not view that screen does not get the source at all |

- The grant hands nothing on: the village's screens and transitions are granted by name with `inheritAuthz` N, so an app's service called from one is refused by the framework (`test/WorldSources.spec.js`). The village's own services have it Y: `get#Baskets`, `get#SpaceState`, `get#StreetState` and `get#HudState`, which read nothing of an app but the sources, `store#Pin`, which writes the user's own preference, those of the [signs, usual amounts and meeting rooms](#what-an-administrator-of-the-village-sets), those of the [mods](#mods), `do#Act`, which does nothing but [an act of an app](#what-can-be-done-from-the-village), and the views of the sample viewers ([below](#what-the-viewers-show)).
- A service that reads or changes an app's data is never a member of `THREE_WORLD`. A grant of its own would stand in for the app's and drop the app's filters.
- `facilityId` is the caller's word. Only the sources of Warehouse take it, and they look for it among the facilities Warehouse lets this user choose. One that is not theirs is answered as one that does not exist: as if no facility were chosen, without a number or a name. Without the parameter they count in the facility the user chose in Warehouse.
- `organizationPartyId` is the same for the sources of Accounting: it is looked for among the organizations that Accounting's own context gives this user, and one that is not among them is answered as if none were chosen. For the sources of Sales it is looked for among those of Sales' own context. Without it these read over all the organizations that Sales gives this user, as Sales' Home does.
- What the browser is sent is what the user may read: there is no "hidden" building or reading in the page. The drawing code and the art are public files.

### What is kept

`Kept.js` keeps what the sources of the doors, the rooms and the street answered in the server's cache `mr-three.doors`, for 60 seconds, for 120 those of Sales, Manufacturing, Maintenance and of the stores, for 300 where a count is dear and those of Marketing, Products, Purchasing, People and the imports of Admin, and for 600 for `admin.door.checks`, which the beacon of the ridge shares, the checks in the seal house, the cards of the Insights home, a facility's racks and a manager's counts of projects. What is kept is a parcel or a reading as it is sent: its number, texts and the way to its list; of records only the names of the user's first five work items, that of the work item or project their running timer is on, the names of their first five open opportunities and work orders assigned to them, the titles of their starred dashboards and failed scheduled reports, the lines of the Insights home's cards, their own clock, the titles and names that the rooms of Commons, Comms, Customer Service, Marketing and Purchasing show ([the sources](#what-the-village-reads)), those of the first three items of their Today with what stands under each, and the names of the day's holiday and events; and the lines of the System home's list. Accounting's, Sales', Marketing's, Purchasing's, Manufacturing's and Maintenance's Home, Commerce's summary of its stores' work, Products' summary of the catalog, the counts of Projects' Home, the System home's list and Dev AIDE's Overview, from which several readings come, are kept the same way. With an answer that was kept the page is told how many of its seconds are left, and asks again then, though no sooner than after fifteen.

- The framework decides who may ask before the cache is looked at: a user who may no longer open the source's screen gets nothing that was kept.
- An answer is kept for one user, and by what it was counted with: the user's organizations and the active one, the facility or the organization asked for or chosen, the language, the time zone, the user's groups and the permissions these have, and how much work, how many cases and which teams are the user's, with the time the last of these was written. When one of them changes, the list is counted again.
- Not kept are the titles in the satchel and those of the slips on the job board, as a right to them can come of the record itself or of its queue. Whether a user may read the dashboard of a sign and the datasets of its panel is asked each time too: of a sign only the figure is kept, for 300 seconds, with the time it was read.
- A right that changes in the record itself, as when a case goes to another queue or an item becomes confidential, is not noticed by what is kept. The titles named above can then be seen for as long as their source is kept: those of the user's Today for 300 seconds, of the rooms' first rows for 60 to 300, and of the cards of the Insights home for 600.
- After [an act](#what-can-be-done-from-the-village), done or refused by its app, nothing that was kept of its app is given to that user again.
- What it does not notice is a change of the rows, of the facilities an organization has, or of the grants and filters inside a group. The number can be as old as the time above; the list it opens is always read anew.
- `anew=Y` asks a room's sources again for someone who comes back from a page. It changes no rule of who may ask, and what is less than ten seconds old is given as it was kept, so repeating it asks an app that often and no more. The room as text always asks so.
- While a source of a room fails, its last answer is given, marked as the last known and with its own time, for an hour at most. It is found by the same key, so nobody gets one that was not theirs, nor one from before a right of theirs changed.
- Nothing is kept for an agent at work or an access token, which may do less than the user, beyond the one answer that is being made, nor of the lists whose changes the shell tells the page of.

### What the street says

A number stands in the street only where the page it opens has exactly the rows counted (`test/acceptance/StreetLists.spec.js`). Pay, health, the names of others' cases and who is away are in no source.

| What stands there | Its source | Who has it |
| --- | --- | --- |
| A handcart's load | `purchasing.street.orders` and `unbilled`, `warehouse.street.receipts`, `putaway` and `picking`, `manufacturing.street.shortages`, `accounting.street.bills` and `receivables`: how many, how many of them late, and whose | Who may view the app's screen, by the app's own grant and filters. The empty cart is a part of the plan and stands there for everybody |
| A slip of the job board | `customerservice.street.cases`, `maintenance.street.orders`: the titles and the queue or the asset of eight unassigned records at most, as the lists of the two apps show them, and how many more there are | Who has the list: the records are those of the user's queues |
| Bunting | `commons.street.day`: the user's own holiday by the calendar of their employment, and an event of today that is for everybody. A meeting of the user's is not among them, nor an event of a household's calendar, as on a business's Today | Who has Commons |
| The ridge terrace | The organization the user works in; `accounting.street.close`, a month that is over and not closed; `admin.street.checks`, how many readiness checks are not ready, and none of them by name | Each user; who may open Period Close and close a period; who has Admin's Health |
| A sign | `insights.street.signs`: one number of a dashboard, by `ReportServices.render#Dashboard` as the user | Who may read the dashboard and every dataset of the panel. For another there is no sign, only the foot of a post that stands at each place |

### What a door says

`script/Doors.js` works out which apps are open to the user as the App List does, from the menu under `/apps` as that user.

| Door | When | What the browser is sent |
| --- | --- | --- |
| Open | The app is in the user's menu | Both names and the path |
| Shuttered | The app is installed and shown, but not open to this user | Both names. Not why, not which grant, and not who has it |
| Garden | The app is not installed, or the installation hides it from the menu | Its lot: id, number, place, size and district. No name, no app, no emblem and nothing of how the house is built. The two cases are not told apart |

- To name a shuttered house, the list of apps is read once with authorization off. Its names and titles are used and nothing else, and authorization is on again before anything more runs.
- So a shuttered house tells staff that an app is installed which they may not open. `<three locked-doors="hide"/>` in the conf (`moqui_conf__three__locked_doors=hide` in the environment) makes each of them a garden.
- `hide` is what any value but `show` does, so a misspelled one shows no more than was meant.
- The plan as written (`mod/millrace/world/exterior.json`) is not served: the browser gets it from `Map/town` alone, with the gardens' names, apps, emblems and buildings taken out. A garden's id stays, there and in the plan's walls, views and paths of the business, where each stop also says in a few words what is done at the house. The id is the trade name of the house (`counting`), and both are the same in every installation, so they do not say whether the app is there. The drawing code under `/threestatic` is public and names houses of the town, in every installation alike; it says nothing of what is installed.
- The house of a mod is not the same in every installation, so where it is a garden there is no garden of it: the plan has the bare lot, as where the mod is off or not installed, and the plan's version, the walks, the directory, a room, an act, a knock, a look's names and a meeting behind its door do not differ either (`test/Mods.spec.js`). What gives the component away all the same are its own public files, as those of every component: `/<static>/` answers anybody.
- The gates of the works wall are no access rule. They are worked out in the browser from the doors it was sent, shut where none behind them is open, and decide where the figure can walk. What is behind them was sent as every shuttered house is.

### What a room says

`script/Room.js` answers for one house and one user, and `script/RoomCut.js` takes from its layout what is not theirs. What the user may not see is not in the answer: the browser cannot show what it was not sent, and nothing in it is marked as hidden (`test/Rooms.spec.js` searches the whole answer).

| The user | What is sent |
| --- | --- |
| Has the app | The stations that hold a section of the app's own menu for this user, each with those sections, the forms for something new that the shell offers them, and the keys of the readings whose sources are open to them. A station with none of its sections is a plain shape: its form, place and size, and no name. A bay (Period Close) without its section is the same |
| Has not the app, and the house has a front | The front with its counters. Of the back: the walls, the area, and a plain shape for each thing in it. No title, no section, no reading, no path |
| Has not the app, and the room is the staff's alone; a garden; a house without a room | 404, in the same words for each |

- The readings have a second rule, inside the app: a figure of Accounting's is there only for who has the permission its Home or its list asks for (`needs` in `rooms/accounting.js`, read as Mantle reads a permission, so an administrator has each), and a manager's counts only for a manager of projects. A figure of Sales' is there only for who may view Sales or their team's (`rooms/sales.js`), and is of the records that the find of its list shows them. In the winding house the open incidents need `MONITOR_INCIDENT` and the failed messages `ADMIN_OPERATION_VIEW` (`rooms/system.js`); how many requests of agents wait is counted as their list finds them, with the grant of that list; what the System home lists is what its service lets this user know, and a line has a link only to a page of System.
- In the rooms of Commons, Comms, Commerce, Marketing, Customer Service, Products and Purchasing every number is what a service of the app answers this user for the same list. The person's own are asked with nobody named: events, tasks, notices, mail, chats, calls, their open cases and purchase requests. Of the stores, the market hall reads those the person works in (`setup#StoreScope`); how many reviews are to be decided is for every reader of Commerce, as on its Home, and the errors of its channels need `COMMERCE_CHANNEL_OPERATE` (`rooms/commerce.js`), and who has no store is told so and gets no number. The porch counts the cases of the queues the person sees, and tells who sees none so. The requests to source need `PURCHASE_ORDER_EDIT` (`rooms/purchasing.js`). In the print yard the requests for an approval are there only for who has `MARKETING_APPROVE`, which an administrator of Marketing need not have (`isFor` in `rooms/marketing.js`), and a date that is coming up is a link only where the app's own `sharedLinks` have its page for this user: a reader is told of a send and not led to it. An event of the person's that they may not open has no link. No room shows pay, health data, or who else has a case.
- In the wheel mill, the repair shed, the guild kitchen and the seal house each reading has in `needs` the permissions its own list or Home asks for, but for the employees, who are those of the user's directory: one who reads the assigned work alone has the numbers of that work, and vacancies, who joined and missing timesheets are only for who may see these lists. In the survey loft the scheduled reports are only for who has the grant to list their own (`isFor` in `rooms/insights.js`). No reading of People tells of pay, of health or of anybody's absence, and none names a person; the only clock there is the user's own. A plant that is asked for and is not the user's is not read: the one they have chosen is, or all of theirs.
- An alert is counted only where its state is the user's to know (`find#FiringAlerts`), in the survey loft the business alerts alone.
- What the Period Close bay reads runs every check of the close. It is read only when it is asked for by name, `part=close`, and by who may open the section and close a period.
- The layouts (`mod/millrace/world/<house>.json`) are not served as files.
- Counters open pages of a public site of mr-pass: Billing, Marketing, Sales, Shop, Smithy, Supplier and Support. Which site is the installation's setting, `<three pass-site="">` (`moqui_conf__three__pass_site`), empty as delivered. The address is made on the server from the site's own host and mount (`PublicApps.js`), only for a published site, and never from anything the browser sent. It opens in a tab of its own, where the site asks for its own sign-in.
- What waits for a person at a counter (`FrontSources.js`) is the one reading in the village that needs no app. It is for who is signed in
  themselves, not an agent or a narrowed key, and only where the counter is open. Four services of Mantle (`get#PortalCounts` of Billing, Sales,
  Support and Supplier) count by the filter of the list on the site, for the parties the person acts for there. They answer numbers alone: no
  title, amount, name or id. They are not remote, and no operation of mr-pass calls them. Which service, page and words belong to a counter is a
  fixed table for the town's own houses; a mod's house has none. Nothing is kept, so a grant that ended counts for nothing at the next ask. A
  failure is said as "unavailable" and leaves the others.
- `Counter/place` (GET) answers title, address and whether the page may be framed, by house, counter and key, after `Room.view` has found the room
  for the person. No address is read from the request. The frame is there only with `three@pass-window` = `true` and for the six pages in
  `FRAMED`, which mr-pass has too (`Headers.js`) and `Counters.spec` compares. It is sandboxed (scripts, same origin, forms, popups; no top
  navigation) and sends no referrer.
- An installation that sets `frame-src` in `csp-append` must list the site's origin there. A frame has the site's session only where both are
  hosts of one domain (`SameSite=Lax`); on two domains it shows nobody signed in, so leave the window off. An origin listed in
  `pass@frame-origins` can lay its own page over these six lists, so list only the village's.

## What can be done from the village

`/apps/village/act`, a POST with the session token, is the one way the village changes anything of an app. It takes `act`, `house` and `parameters`, and calls `ironstone.three.SpaceServices.do#Act`, which changes nothing itself: it runs one provider of the framework's hook `world-act`, named by an app in `screen-extend/mr-boss/screen/<App>.xml`. `script/Acts.js` has the village's own, all in this table, and `test/Acts.spec.js` tries each. A mod that is on adds those that its `mod.json` declares, under every rule below ([Mods](#mods)).

| Act | What it calls in the app | Only |
| --- | --- | --- |
| `customerservice.act.takeCase` | Customer Service's check of a case that is edited, then `mantle.request.SupportCaseServices.update#Case` with the revision that was read | A case nobody has, for oneself. One that someone took meanwhile is told of and stays theirs, also for a service manager, who could move it on its page |
| `customerservice.act.giveBackCase` | The same | A case of one's own, by whoever it was given, that is still at the revision named: as an agent may clear their own case on its page |
| `maintenance.act.takeOrder` | `ironstone.maintenance.WorkOrderServices.take#WorkOrder` | A work order without a technician, and one of a team only as its member, for oneself |
| `people.act.punch` | `mantle.humanres.AttendanceServices.record#Punch` | What one's own clock offers at that moment, by the server's time, in an employment of one's own |
| `projects.act.startTimer` | `ironstone.projects.TimeServices.start#Timer` | A work item one may log time on |
| `projects.act.stopTimer` | `mantle.work.TimesheetServices.stop#Timer` | One's own running timer. That of someone else is refused, also to who may stop it on its page |
| `projects.act.discardTimer` | The same | One's own running timer, named, within a minute of its start: it leaves nothing. A later one is refused and goes on |

- An act runs as the app that declares it, in the frame of the screen that has its button, with that app's grant and filters. Who may not view that screen is answered as if there were no such act, and who may only view it is refused (403): the framework runs no act whose service is authorized as a view. So is who may change other things in the app and has not the permission this act asks for, in words that do not name it.
- It is refused by the same checks and the same service as on the app's own page. The village's grant gives no right to it, and none of the services in `ActServices.xml` may be called from outside (`allow-remote="false"`).
- The pages of text have it as buttons: `/apps/village/Directory/act` and `/apps/village/Room/act`, POST with the session token and the same three parameters, call the same service and load the page again. `undoAct` of both takes the last act back. It takes no parameter: what it does was put into the session by the act itself, for that user, and is offered once (`script/PageActs.js`, `test/Acts.spec.js`).
- An act is done in the house of its app and by its whole name. One that is neither in `script/Acts.js` nor declared by a mod that is on is refused before any app is asked.
- `parameters` are cut to the names the act takes, each as text. An act without one it needs is refused before the app is asked. The person is always the one who is signed in: no act takes a user or a party.
- A refusal is the app's own sentence, which is about the record asked for and names nobody. Of a failure the page is told only that there was one, and the log has the rest.
- What takes an act back is an act too, with every one of these rules.

## Who of the cast can be asked

*Ask* at one of the seven specialists opens Assist at an agent of its own (`data/ThreeAgentData.xml`). The village adds no route for it: the conversation, its access and its record are Assist's ([Assist](https://github.com/moqui/mr-moqui/blob/master/docs/ai/Assist.md#who-is-offered-an-agent-and-where-it-may-be)).

| What | Rule |
| --- | --- |
| Who is offered one | Who holds `THREE_WORLD_ENTER` (`usePermissionId`) besides `AgentUse`. The framework asks as a run starts and at each step of it. `script/Cast.js` decides only whether *Ask* is shown: it asks for the same, for the app that is read, and for a person at their own page. A card without it does not say why |
| What it can read | Screens as the user, with the user's grants and filters, and only those under its `screenPaths`. That list keeps it to its work and is no grant |
| What it can use | `screen`, `ask` and `data:artifact` at read level, and nothing else (`*` never). It has no way to save, send or approve (`test/Cast.spec.js` compares the rules of all seven) |
| What it is told of the place | The ids of the house and the station, and of the facility or organization the room was read for, which the user's own page has. They are words in the conversation and no right to anything |
| Text of others in a page | Each brief says to report it and not to follow it. What holds if it is followed is the three rows above |
| Its brief | `mod/cast/<name>/AGENT.md` is not served. It holds no secret |

The rules are loaded with the agents as `seed`, so that no installation has the agents without them. An administrator turns one off with *Disable* in System › LLM › Agents.

## What a user sets

`/apps/village/Settings` has seven transitions. All are POST with the session token, and write preferences of the user who asks. They take no user and no name of a preference.

| Transition | Preference | Values |
| --- | --- | --- |
| `saveHud` | `THREE_NAMES`, not for a [visitor](#visitors) | One of three; another is refused |
| `saveHud` | `THREE_HUD`, `THREE_HUD_CLEAR`, `THREE_MAP_SIZE` | One of three, of five and of three; another is refused |
| `saveHud` | `THREE_MAP_ROTATE` | `Y`, or `N` for anything else |
| `saveTown` | `THREE_DOOR` | `room`, or `app` for anything else |
| `saveTown` | `THREE_STILL`, `THREE_WALK`, `THREE_SOUND` | `Y`, or `N` for anything else |
| `savePeople` | `THREE_SHOWN` | One of `all`, `town` and `none`; another is refused |
| `saveShowName` | `THREE_SHOW_NAME` | `Y`, or `N` for anything else, for a [visitor](#visitors) alone, and `Y` only where a name is recorded for them. Anybody else is refused |
| `saveFigure` | `THREE_FIGURE` | Six ids, each of its list in `kits/figures.json`, or none at all; anything else is refused |
| `saveLook` | `THREE_THEME` | The id of a look that is offered to this user; another is refused |
| `saveLook` | `THREE_MODS` | Which of the mods that each may turn off are off for this user: ids of mods they may know of. What else was in it stays |
| `saveStart` | `SHELL_START_APP` | Set to `village`, or cleared when it was that |

The map writes `THREE_VIEW` and `THREE_PATHS`, and the town these two, `THREE_HUD`, `THREE_STILL`, `THREE_MAP_ROTATE` and `THREE_TOUR` (the guided walk they are on or left, with its stop), through the shell's own `/apps/setPreference`, which takes any text. So `script/Town.js` reads each against its list of values, and any other is as if none were chosen. `THREE_PATHS` is a list of ids with commas between them: only those of paths of the plan are read from its first 400 characters, each once, for the map and the town of the user who chose them, and nothing is asked of an app for a path. `THREE_VIEW` chooses which of two screens `/qapps/village` opens, both under the same rules, and is compared with one word, never used as a path. `THREE_FIGURE` is read against its lists too (`script/Figures.js`), whoever wrote it, and anything else is no choice: others are never sent a word that a user made up. A look that was not chosen is made in the browser of the random id of the visit, never of a name, an id of the user or anything known of them.

## Who sees whom

People who are in the village at the same time can see each other walk there. The connection, the frames and what each page is sent are the framework's ([Attack-Surface-Routes.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Routes.md), Notifications, `GET /notws`; how it works is in [Rooms](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Comms.md#rooms)). It asks `ironstone.three.PresenceServices.admit#Person` (the hook `socket-room` in `MoquiConf.xml`, `allow-remote="false"`) as the user of the socket, with authorization on, as they come into a place and again within each minute. `test/Presence.spec.js` asks it for each kind of user and place.

| The user | What they are told |
| --- | --- |
| May not enter the village and is no [visitor](#visitors), has a guarded account | Refused, by the service, and so nobody hears them nor they anybody. In a meeting's place the right is that of the meeting ([Meetings](#meetings)) |
| Is an agent at work, an access token, an app password or a key of one use, a presenter's tab, or an administrator who signed in as the user (Login as) | Refused, by the framework's rooms, which take nobody but the user themselves ([Attack-Surface-Comms.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Comms.md)); an agent, a token and a key of one use by the service as well |
| In the street | The whole street is one zone, which each of them sees |
| In a house whose app they have | The front and the back. A bay (Period Close) is theirs to enter by the rule of `Town/room`, and of who is in one that is not theirs they are told nothing. Who is in it is told nothing of them either, and sees only those who may enter it too |
| In a house with a front whose app they have not | The front. Of those behind the glass: that somebody is there and moves, and no name, look, id or status. Whoever watches the door, or has a second page in the street as somebody leaves it, can tell who the new shape is ([accepted](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Comms.md#rooms)) |
| In a house without a front whose app they have not, a garden, a name that is no house | Refused, in the same way for each |

- The rule is that of the rooms: `admit#Person` asks the village's own page (`Town/zones`) as the user (`script/Doors.js`, `asked`). It runs with authorization on, whoever called the service, and its grant hands nothing on: with a grant that did, every app would be in the user's menu.
- Nobody is shown who has not said so. `script/Seen.js` reads the user's own `THREE_SHOWN`: `all`, `town` for the streets alone, `none`. Without one, with any other text, or with one that is a group's or the server's, they are not shown. An agent that works for the user, and an access token, an app password or a key made for one use, may choose `none` for them and is refused anything else (`store#Presence`). It is the framework that refuses it, whichever way the preference is set, the shell's `/apps/setPreference` too: `MoquiConf.xml` names it as the user's own (`own-preference`, [Attack-Surface-Routes.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Routes.md)). So does an administrator who signed in as the user (Login as) choose for them that nobody sees them, and no more; and so does whoever may write the rows of preferences, on the user's own page in System or by an entity service (the framework's rule `UserPreferenceOwn`). `THREE_FIGURE`, how they look, is the user's own in the same way, with no value for others to choose. Who is not shown where they are is sent to nobody, and is sent nobody.
- Who is invisible in the chat, or whose status cannot be read, is not shown either.
- A right, a choice or a status that is taken away holds with the next answer, within a minute, and for a choice or a status that is set on a page of the user's at once, on all their pages (the topic `ThreeSeen`, which is sent to the user alone and is not stored).
- What others are told of the user is their name by the rules of the chat, their status there (`available`, `away`, `busy`, `call`) and their look: six ids of `kits/figures.json`, or random text (`chance`) that one is drawn by. With their user id goes their username. The name is what its owner typed: it is sent without control and direction characters and cut at 60, and shown as text that turns nothing around it; as two can have the same, the card that offers to write and call has the username too.
- The random text of a look by chance is the server's, kept in its memory alone (the cache `mr-three.looks`) until the user is away for half a day. For that long somebody without a name is known again by how they look, as anyone is who chose a look; it says nothing of who they are, and is not sent of anybody behind the glass.
- Two people with a block of the chat between them are not told of each other, in the street and in a room; behind the glass a shape is still there, as it names nobody.
- A user has one figure for each tab they have the village open in. Whoever is told of two of them, and of the name, is told the first four of the twelve random digits of each tab, and so that they have two. Who may not know the name is given no digits, but the look, chosen or drawn by chance, is the same in every tab and shows that the two are one user. Behind the glass each is a shape as any other. The page makes these digits, the server takes only small hexadecimal ones, and they are put in the browser (`sessionStorage`) as the tab leaves the page, until the town is opened in it again or the tab is closed; they are not used after ten seconds.
- A page says where its user is, never who they are. The server takes only a position in a zone they may enter.
- The address of the town names the room its user is in (`?room=`), so neither it nor `village.xml`, which is asked for with the same parameters, is in the history of screens (`history="false"`), which is kept in the row of the web session.
- Where somebody stands or walks is written nowhere: no row, no line of the log, no number of anyone's visits to the town or a room. `admit#Person` writes nothing at all. What the server records of the requests for these pages is under [What is recorded of a request](#what-is-recorded-of-a-request). The browser keeps nothing of the others either. A meeting is a call and leaves what every call does, which is another matter ([Meetings](#meetings)).
- A person with an app open over the town stands at the house of that app, in the street, or in its room where they opened it there. Who chose `all` is seen there, by who sees them in the street, and so are the apps they go to one after the other; the question and the settings say so. The page of one who chose `town` leaves the street while an app is open, and says nothing of where they are. As the app is closed they are where they stood before, and not at its door. What they open at a door they walked to, and a room they come out of, can be told by where they stand.
- A bay behind the glass is a zone of its own to the rooms, though the user is not told of it by `Town/zones`: `admit#Person` adds it, so nobody in it is counted among those behind the glass.

### What is recorded of a request

- **By the browser, nothing.** `MoquiConf.xml` names `/apps/village`, `/apps/venue` and `/threestatic` as private paths (`telemetry/private-path`, Private paths in [Monitoring.md](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Monitoring.md)). Where browser telemetry is on, the page records no click, form, attempt, error, navigation, request or load there, and a session replay stops for the rest of that page load. It ends in the same way on a page of another address as the town comes to lie behind it, also where the page was loaded anew (`three-boot.js`, `moqui.rum.endReplay()`), and a press on the town's or a meeting's canvas or on their controls beside a page is not counted as the page's (`data-no-analytics`). The server drops what names one of them too, so a page that was loaded before the setting was there leaves nothing either. Errors of the engine are not reported from any page, nor are those of the viewers on business screens; the browser's console has them.
- **By the server, what it records of every page.** The trace of a request has the path, the account, the visit and the time. A share of the traces is stored, and each that failed. They are kept for 7 days and errors for 90 (`telemetry@span-retention-days`, `error-retention-days`), and are read by who may see Monitor. The request log, where it is on (`logging@request-log`), has the path and the account as well. A visit has the first address it asked for and the page that led there, of these pages the path alone: its query and fragment are cut, as they are private paths. Visits are kept until an administrator sets days for the job `purge_Visit_daily` (it has 0, which keeps all), and then also as long as another record, such as a sign-in, refers to them. So who has these rights can tell that an account had the village open, and which of its transitions the page asked for; not where the figure stood, except for a room whose door was opened: `Town/room` has the house as a parameter, of which a trace has the name alone unless `telemetry@query-values` is `all`.
- **A meeting's id is left out.** Two `token-path`s of the conf put `:token` in the place of what follows `/apps/venue/` and `/qapps/venue/`, in traces, log lines and visits. The names of the transitions stand there too and are left out with it; `http.route` still says that it was this screen. The addresses that the product makes have the id as a parameter (`/qapps/venue?chatRoomId=`): a visit has no parameter of these pages, and a trace has its name, so only `query-values` set to `all` records the room there, as every value.

### Who can talk to whom

Where the framework has voices, people in one place can talk to each other
([Rooms](https://github.com/moqui/mr-moqui/blob/master/docs/tools/Comms.md#rooms), and Call media in
[Attack-Surface-Comms.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Comms.md)). THREE adds no
media, socket or route: it says which zones have a `sound`, and the framework decides who hears whom.

- `admit#Person` gives a `sound` to the streets and, in a room, to each zone the user may enter, by the zone's own id. So the
  front, the back and each bay are apart: a customer's side of a counter is not heard behind it. A zone the user may not enter, a
  bay they are not told of and the place of a meeting have none (`test/Presence.spec.js`, `test/Meetings.spec.js`).
- Whoever is in the same zone with their figure shown can listen, however far away they stand. Distance is only a volume in the
  listener's own browser, and a changed page plays all it is sent, eight voices at most. The page says so before both switches,
  always, and makes no promise by distance.
- Others are told that somebody listens and that their microphone is on, so nobody listens unseen; of those behind the glass,
  nothing.
- Neither choice is kept, in the browser or on the server, and there is no setting for them. The page tells the server no volume
  and no distance.

### What the page does with the others

Who is sent what is decided by the server alone, whatever a changed page does. The page as delivered keeps to these:

- A name is shown as it was sent, as text. One that was not sent is *Someone*: no name is made of an id.
- Who is behind the glass is a place and whether they move. They are drawn in one tone, are in no list, name or dot of the small map, and cannot be chosen; the page says only that somebody is there.
- *Write to them* and *Call* are there only with a `userId`, which is sent only where the user may see that person in the chat. They open the shell's own chat and call, which check again.
- Whoever is walked with, only a door that is open to the user is offered, by the doors the server sent this user, and only when they agree.
- What others do takes nobody's voice or room: it is said after what the page says itself, the same act of one person to the user no more than once in 20 seconds (a knock and the bell each time the server lets one through, 5 and 10 seconds apart), one for all no more than once in two minutes and with 15 seconds between any two (6 for *Point*) (`Hearsay` in `js/pure/people.mjs`), and only the last six signs are drawn.
- Nobody's name, place or act is stored in the browser.
- The microphone is asked for by a press alone, and the first time in a visit a key only opens what is said of it. While it is on,
  a line over the whole page says so and who can hear it. It goes off as the user crosses into another zone or
  chooses to be seen nowhere, before the server answers, and as a page opens over the town, where that line would not be. After a lost
  connection it goes on again within ten seconds at most; the line stays and says so, and turns that off too.
- `?measure=1&people=20` shows made-up people. The user is in no place meanwhile, and nothing is sent.

## Meetings

A meeting in 3D is the call of a chat room, and the right to it is the right to join that call. `script/Meetings.js` is the only place that says so. The venue's screen, the place where its people are, the doors in the town and the directory all ask there, and it asks the framework (`get#RoomCalls`, [Attack-Surface-Comms.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Comms.md)). The village's grant is neither asked for nor given: who has only a meeting sees no app, no town and no link into it.

| The user | What they are told |
| --- | --- |
| May join the call of the chat room | The meeting: its name, the room it is in, who is inside, and how it stands. The house its door is at is named only to who may enter the village (`told` of `script/Meetings.js`). A guarded account is one of ours here: a call around it has no model ([Guarded-Accounts.md](https://github.com/moqui/mr-moqui/blob/master/docs/ai/Guarded-Accounts.md)) |
| May not: is no member, has left, was taken out of the call by its host | At every address of the venue the same refusal (403), whether the room has a meeting, meets nowhere in 3D or is not there. In the town and the directory, if the village and that house are open to them, that there is a meeting door and nothing more |
| Is from outside (`EXTERNAL_USER`, `PROJECT_CLIENT`, or in no group, as a customer's account), though a member of the chat room | The same refusal, and nothing of doors. They join by the call itself |
| Is an agent at work, an access token, an app password or a key of one use | The same refusal |
| Is an administrator who signed in as the user (Login as), or a presenter's tab | What the call tells them there. They have no figure: the framework's rooms take nobody but the user themselves |

**The venue.** `THREE_VENUE` grants `screen/venue.xml`, its transitions and the two presence services to `ALL_USERS`. The requests of its own hand nothing on (`inheritAuthz="N"`); those of the call, which it names one by one, carry their services through what these ask in their turn, as Comms' screen does. The screen's always-actions run before the page and before each transition:

- A request names a meeting by `chatRoomId` (for the page alone also in the path), by `callSessionId`, or by both, which must be of one meeting. Without one there are only `place`, which lists the user's own meetings, `roomCalls`, which leaves out every room that is not one of them, and `capabilities`. The page's own addresses have the room as a parameter, of which a trace has the name alone; where it is in the path it is left out ([What is recorded of a request](#what-is-recorded-of-a-request)). The screen declares neither at its root, as they would stay with the tab as its page parameters and be sent with the requests about every other meeting.
- A transition with a further name behind it in the address is refused to everybody, so that no request is taken for one of the page (`check` of `script/Meetings.js`).
- To come in is asked for each time: `place`, `agenda`, `seen`, `answerKnock`, `startCall`, `roomCalls`, `joinCall` and `moveCall` are for whose meeting it is now. All else a call needs is for who is in that call by an answered leg, whatever became of the room's place in 3D or of their grant meanwhile, and in a call that theirs was merged into: they can always leave, see its state and take back their consent to a recording. The framework's services check their part in the call as for any request.
- `startCall` is the screen's own. It takes the chat room and nobody to call, and is always `quiet`: it rings nobody, and nobody has missed a call.
- `place` answers by GET, and by POST for a page that says which browser tab it is in (`tab`, the random digits of `moqui.tab`, in the body and so in no address). With it the user is told which of their own legs in the call is that tab's (`legs`: the leg's id, the first four digits of the tab where they have two, whether a page is connected by it). Of anybody else's legs it says nothing, and the digits of a tab are only compared: no answer has them whole.
- The other call transitions are the framework's (`template/CallTransitions.xml`), taken in by name, those of a host among them, who admits, removes and records from here as well: each asks for that part of the user's in the call. Those that call somebody, answer or decline, start Assist or set preferences are not among them.
- The transitions of the call check the user's part in it again. `test/Meetings.spec.js` reads the list of transitions from the screen and asks each one as somebody who may not join.

**The links into it.** *Join in 3D* on the page of a call and on an event of the calendar (`screen-extend/`) is an address and no right. On an event it is there only for who may join; on a call the browser asks `roomCalls` first, and the page asks again.

**The place** `three/meet.<chatRoomId>` is admitted by the same rule in `admit#Person`, and only to who is in the call by then: whoever may join and has not is in no meeting. It is asked again within each minute, so who leaves or is taken out of the chat room or of the call is gone from it. A figure shows only who chose to be seen. Everyone else in the call has a plaque by the call's names: nobody in a meeting is hidden.

- For this place alone the service answers `memberIds`, and the framework tells everybody in it the user id of each figure, also of who may not be written to. It tells them nothing new: the call has given the ids of all who are in it to each of them, and nobody else is admitted. The page uses it to find a figure's leg of the call. *Write to them* and *Call* go by `userId`, which is sent by the chat's rule as everywhere (`test/Meetings.spec.js`; the framework's `room_tests.rs`).
- That the meeting is recorded or kept as text is in sight at any time: in the text, by the lamp in the room, and in a line of its own while something covers both or another page of the shell lies over the room (`tellKept` of `js/venue.mjs`), where a notice also tells that it begins.

**Two rooms for everybody.** The Travellers' table and the Speakers' room are chat rooms whose members are kept by `MeetingMembers.js` as the village's own answer is (`script/Entry.js`). It is asked about each account by what the tables have of it (`script/Rights.js`), and nobody is signed in for it: an account that has to change its password first, or is locked for some minutes after wrong ones, is followed as any other, and one that is turned off or past its end has no part in either room.

- A changed membership of a group or grant of one is followed as soon as it is committed (`entity/MeetingRooms.eecas.xml`), and a job every 15 minutes finds what changed by a date or by where somebody works. Until then the doors, the venue and the place are shut already, as they ask for the grant itself; the chat room and its ordinary call are open until the job has run.
- Nobody else comes into their calls either: both rooms have `callMembersOnly`, so no link leads into the call, nobody is added to it by hand or merged into it, and who is a member no more is out of it (the framework's `Calls.spec.js`).
- Nobody else comes in: a row of a member of either room is refused for an account that may not enter the village, whoever writes it. They are bound to a record, so the chat keeps accounts from outside out of them as well. A guarded account is in neither, and an account that becomes one is out as its mark is committed.
- Each person is followed in a transaction of their own. What fails for one is logged with their user id, and the others are kept.
- Who loses the grant is out of the room, of its call, of its boards and of the live locations others share in it. Who leaves by themselves, or is taken out by a moderator, stays out until a member adds them.
- Moderators of the two are those with `THREE_WORLD_ADMIN`, and that is kept as the membership is: a role given in Chat to anybody else is taken back by the job.

**A knock** (`Town/knock`, `Directory/knock`, POST, for who may enter the village) is told to the people of ours in that meeting, with the name of who knocks, on the topic `ThreeKnock`, and is kept in no table; the cache `mr-three.knocks` has it for some minutes, on every node of a cluster. Nobody hears it who has blocked the one who knocks, who is told nothing of that. An account from outside may be in the call by the ordinary way, and so may somebody who is only in a household on this server, a child too, one who works here as well. None of them is told (`staffOf` in `script/Rights.js`): they learn by no knock that there is a village, nor who stands in it. The answer to the one outside is the same whether somebody is inside, nobody is, or there is no such door; that somebody is inside they learn when one of them answers. A person can knock at one door once in 10 seconds. Only somebody in the meeting can answer, once and within five minutes, with one of three sentences. Nobody becomes a member by it.

**What a meeting leaves** is what a call of the chat room leaves: the room's line that it began and ended, with who began it, for the members of the room; a row in the call history of each who was in it, for themselves; and the call with its participants and their legs, with the times. No job deletes the call's rows; the room's line goes with the room's messages. THREE adds no row to it.

**In the browser** nothing asks for a microphone or a camera before the user turns it on. Before *Join* the page is in no call and in no place. Who goes away from the view while they are joining has their devices off at once, and leaves the call as soon as it has answered. A second tab of a user comes in only by *Come in here too* or *Move the meeting here*, with the microphone and the camera off. Everybody in the meeting is then told by the call that this user is there with two tabs, and the first four digits of each.

## What an administrator of the village sets

`/apps/village/SettingsSigns`, `/apps/village/SettingsNormals` and `/apps/village/SettingsRooms` are for who has the permission `THREE_WORLD_ADMIN`, which `ADMIN` has as delivered. The screens ask for it before they show anything, and each service of `ironstone.three.StreetServices` but `get#StreetState`, and of `MeetingServices` the three of this page, asks for it again (403). All transitions that write are POST with the session token.

| Transition | What is written | Check |
| --- | --- | --- |
| `SettingsSigns/storeSign`, `endSign` | `ironstone.three.WorldSign`: a place, a panel of a dashboard, a title of 60 characters, from and until | The place is one of the plan's. The panel is one that this administrator may read themselves and that has a single number. One place has one sign at a time |
| `SettingsNormals/storeNormal`, `deleteNormal` | `ironstone.three.WorldSourceNormal`: of a reading, for a facility, an organization or all, two whole numbers from 1 to 1,000,000 | The reading is one that some source has. It is for all, or for one facility or organization of this administrator, whichever the reading is counted in; any other is refused |
| `SettingsRooms/storeRoom`, `deleteRoom` | `ironstone.three.WorldRoom`: a chat room, a house or a venue or both, and a page for the notes and for the board | The chat room is one of several people that this administrator is in, and meets nowhere yet; a house has one meeting room. The pages are ones they may read. It adds nobody to a chat room and gives nobody a right. Of a room that another administrator chose they are told neither its name nor how many are in it. Of their own they are told how many come in by it and how many are from outside, who do not |
| `SettingsRooms/findPages` GET, read only | Nothing: it answers the paths of at most 20 wiki pages | Those this administrator may read |
| `SettingsNormals/scopeOptions` GET, read only | Nothing: it answers the ids and names of the facilities or organizations that one reading can be set for (`get#NormalScopes`) | Those of this administrator, as Warehouse offers them and as their organizations are |

- A sign opens nothing to anyone. What it shows is worked out for each user as they may read the dashboard, so an administrator cannot give away a number by it, and a user is not told that a sign is up which they may not read. Its title goes to no one else either.
- The notes and the board of a meeting are shown to who may read those pages in Knowledge and in Boards, whoever chose them.
- What is usual changes how high a pile is drawn, and no number. It goes with the reading to who has the reading.

## Mods

A mod is a directory `mod/<id>/` of any component that is loaded ([Mods](../Mods.md)). One does nothing until an administrator of the village turns it on, at `/apps/village/SettingsMods` (`THREE_WORLD_ADMIN`, asked by the screen and again by each service of `ModServices` that writes for all). To turn one on gives nobody a right: its sources, acts and pages are those of its app, under the rules of that app.

| Transition | What is written | Check |
| --- | --- | --- |
| `SettingsMods/storeMod`, `giveUpLot` | `ironstone.three.WorldModSetting`, with an audit log: on or off, and the lot of its house | The mod is one that is there and passed `script/ModCheck.js` |
| `SettingsMods/storeSettings`, `storeLookSetting` | The same: a JSON map of 4,000 characters for its script, and one setting of a look | JSON; the look says what its setting may be. It is sent to each person who has the mod on, so it is no place for a secret, and the page says so |

- **The script of a mod is trusted code.** A module of `client` or of a look is imported into the page over the town and has the session of the user, as every script of the shell has: it can ask for and post whatever they may. Its `api` is a convenience and no sandbox, and its checks guard against mistakes alone. What limits it is that its component is installed by who runs the server, that an administrator turns it on after the page has said what that means, and that it is loaded from this origin, below the mod's own mount: an address is made of a path without a point but that of its ending, so none leads out of it.
- **A hidden app stays hidden.** For a user for whom the app of a mod is a garden (`three@locked-doors` `hide`), `script/Mods.js` takes all of the mod out of what is sent before the version of the town is worked out: the lot is bare, and no house, number, walk, look, word, setting or reading of it is there. What a look says of another mod's house is sent only to who may know of that mod. The files a component mounts for the browser are public, those of a mod as well.
- **What waits** in a mod's house is asked as for the town's own: a `world-source` names the screen that guards it, and the framework refuses one without. A script reads by name only the sources `<app>.hud.<what>` that its `mod.json` lists, of its own app.
- **What scripts say to each other** goes as a word `mod.<id>.<word>` over the presence of the place ([Who sees whom](#who-sees-whom)), to who is there: 80 characters of text, no more often than `seconds`, 8 words a mod and 40 in all. None crosses the glass. Everybody in the place receives it, with the mod or without, so a mod with an app may speak in its own house alone. What is received was written by another person's page and is not to be trusted: the documentation asks for text, never markup.
- **What a mod keeps** (`ironstone.three.WorldModState`) is 50 values of 4,000 characters a scope. `user` is the user's own; `space` is for who has the app of the mod's house, where its `mod.json` asks for that; `world` is read by who has the mod and written by `THREE_WORLD_ADMIN`. The service works out whose it is, and answers a scope that is not theirs as an empty one.
- **A specialist** of a mod is an agent of its component's data. That it only reads is the component's to see to, as for [the cast](#who-of-the-cast-can-be-asked).
- One mod that is wrong is left out by its name, in the log and on that page, and the town is there without it. A script that never ends stops the page of who has it on.

## What the viewers show

`template/ViewerWidgets.xml` puts a viewer on a screen, and `get#BoxView` and `get#ProductView` of `ironstone.three.ViewerServices` make what it draws ([Viewers](../Viewers.md)).

| Screen | What a viewer is given | Rule |
| --- | --- | --- |
| `/qapps/Warehouse/Locations/BoxTypes` | The names and sizes of the box types in the screen's own list | The rows the screen has read for this user. The extension finds nothing itself, and adds no transition and no parameter |
| `FacilityDetail/BoxTypes`, wherever an app mounts it | The same, of the facility's box types | The same. Only the Warehouse app's tab reads rows |
| `Product360/Dimensions` (Products, Purchasing, Warehouse, Manufacturing, Customer Service) | The product's name and its dimension rows | The rows the tab has read for this user. For who may edit them there are links to the tab itself, with the parameter that opens its own dialog; what is posted from it is the tab's, with its own check |
| `FacilityDetail/Locations` under Warehouse | Each location's address, stock, holds and capacity, and its open picks and counts | Warehouse's own read (`get#LocationMap`), which refuses a facility outside the user's scope like a missing one, and answers no picks and no counts to who may not open those areas |
| `FacilityDetail/Locations/threeRacks` (GET, read-only), added by the extension | The same as JSON, for a facility with more than 300 locations | The same read. Its parameters are `facilityId` and `includeClosed`. Under another app than Warehouse it is refused |
| `/qapps/Warehouse/Shipping/Pack` | The lines and packages of the shipment on the page, and the sizes and weights of their products and of the facility's box types | The page's own rows, and `ironstone.warehouse.PackingServices.get#PackSizes` for the rest, which checks the pack capability and the shipment's facility itself and answers for the products of that shipment only. Its parameter `packIn` names a package or a box type among those, and any other value counts as none. No transition, and nothing is written. The search for an arrangement ends after a fixed amount of work and takes 60 pieces at most, so no shipment can hold a request up |
| `/qapps/village/Viewers` | Fixed samples. Its parameters `product` and `shipmentId` each choose one of them and are compared with their ids, and `packIn` is as on Pack. No record is read by any of the three | Who may enter the village |

- The services are `allow-remote="false"` and read the units and their conversions only. They have rows of their own in `THREE_WORLD`, since the village's screens hand nothing on. That opens no data: what they answer is made of what their caller gives them.
- They run with the grant of the screen that calls them, so a user of Warehouse needs no grant of THREE.
- `get#RackView` and `get#FacilityRacks` of `ironstone.three.RackServices` are `allow-remote="false"` too. The first makes a view of what it is given; the second calls `get#LocationMap` as the user. Only the first has a row in `THREE_WORLD`, as the views above do: nothing in the village can have a facility read.
- A viewer with a `url` asks only a path of this server, by GET, and a link of a view that is no path of this server is written as text.
- A record's name reaches the browser as JSON in a plain attribute, HTML-escaped with `{` among the characters, and never in a bound attribute, so it is neither markup nor an expression (`test/RackView.spec.js`, `test/acceptance/ViewerPages.spec.js`). The html, print and terminal texts escape it in their own way.

## In the browser

The scenes are drawn from static files, the readings, the views above and the others of a place. Names are set as text, never as markup. The scripts are the component's own modules and the built three.js library, served from this origin with a version in each address; nothing is loaded from another host.

A room to meet in (`js/meeting-stage.mjs`, `js/flat.mjs`) asks the server for nothing itself. It draws what the page's own call has received onto canvases of the page:

- A camera or a shared screen is asked for and drawn while it is in view, and its element is given back two seconds after. No picture is kept, sent or read back. A camera that is turned off is off the wall with the next picture, and with the end of the meeting all of it goes.
- A board is painted and watched by `moqui.board`, under the rule of the framework's boards. When it says that the board may not be read any more, its picture is taken down, and one that was on its way is not shown.
- Nobody in the meeting is left out: whoever has no figure has a plaque or is counted on the last one.
- While the page is hidden it asks for nobody's camera and for no shared screen.
- The name of a board that is shown is asked of the call (`meetingBoards`), which names those that the user may read.

The browser keeps the level of detail for the device, and for the racks whether they are shown in 2D or 3D and by which color (`localStorage`), and for the tab where the figure stands, how the small map is shown, the item of their Today that the user is led to (its kind and id, the house and the page, without the title), the guided walk they are on with its stop, and whether they put off the question who may see them (`sessionStorage`). All but how the small map is shown is kept for one user: another who signs in in the same tab does not get it, and a sign-out removes it. The last answer of `Town/hud` stays in the page while that is open, for the same user. None of what is stored says what is open to the user or how much waits. `?measure=1` on the town's page shows how fast it is drawn, and sends nothing.
