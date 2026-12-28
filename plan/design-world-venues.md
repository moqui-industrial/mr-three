# Venues · places to meet outside Millrace

Millrace is where the work is. A venue is somewhere to go for a meeting: a small world with seats, a screen and a view, and nothing of the town in it. There are four. Each is its own world behind a door, and an ordinary call with a place wrapped around it. [Worlds](design-technical.md#84-worlds) · [Meetings and sound](design-technical.md#14-audio-and-meetings)

A meeting room in a Millrace building is for a few people who are already there. A venue is for a meeting someone planned: more people, a presentation, a guest, or simply a better view.

## The four venues

| Venue | Seats | The place | Good for |
| --- | ---: | --- | --- |
| **Summit table** | 8 | A round stone table on a mountain summit above a floor of cloud, with a fire in its middle, a low cairn with the agenda, a standing slab for a screen and a smaller one for a board. The horizon curves. Wind moves a line of flags and nothing else. Day or dusk by the theme. | A decision among a few people |
| **Clock-face room** | 12 | The room behind the glass dial of a great clock tower at dusk. The numerals read backwards on the glass, and their shadows lie the right way round across the floor. A city's lights lie far below. The screen and the board stand at its two sides, turned to the table. | A team's weekly meeting, a review |
| **Great hall** | 48 | A hammer-beam hall with rows of benches and an aisle, a low stage and two big screens above it that show the same. Tall windows, banners in the palette's colors, and a park with a lake and a village around it. | An all-hands, a training session |
| **Cliff theatre** | 48 | An open-air theatre cut into a cliff over the sea: half rings of stone seats before a round stage, the horizon behind it, and one big screen that stands over the stage on a row of columns. | A launch, a public event |

**On well-known places.** The idea is a room somewhere impossible. Natural and ancient landmarks are free to draw: a named summit, the top of a pyramid, a watchtower on a great wall. Some modern landmarks carry image or trademark claims. The clock tower is therefore a generic great clock, and any later venue modeled on a modern building is a look-alike without its name.

Each venue fits the 2 MB an interior is allowed. What lies around it is drawn in the palette's colors, on ground that bends down with the distance, so that the horizon is in the picture of a camera that looks down. The ground is level wherever people stand and sit; what rises behind the last row is scenery.

A venue is a mod like any other ([mods](design-technical.md#17-mods)). Once mods are open, an installation can add its own: its boardroom, its factory floor, the top of its own building.

## Getting in

- **From the town.** A meeting door whose room is bound to a venue takes the person there instead of into a building room. Leaving returns them to that door.
- **From anywhere else.** “Join in 3D” on the call window or calendar event opens `/qapps/venue?chatRoomId=<id>` directly. Closing a framed page restores that same venue. Leaving the venue returns the person to the screen they came from. Someone who joins on the ordinary call screen is in the same meeting.
- **Quietly.** The first person in opens the room's call without ringing anyone, and is its host, who may record. Everyone enters with microphone and camera off: walking through a door must not put someone live.
- **Who may enter.** Anyone signed in who may join the room's call. A venue shows no app and no part of the town, so it does not need the [world grant](design-technical.md#91-the-world-grant). A guest who joined by link stays in the ordinary call screen and appears in the venue on a plaque.
- **How many.** A call holds 50, in 2D and 3D together, and has no listen-only role. The hall and the theatre have 48 seats and hold that many until calls gain an audience; the last plaque counts who has no seat. A seat that nobody takes stays empty. At most 16 cameras are received at once: whoever speaks, whoever has a hand up, who spoke a moment ago, then the largest in view.

## Meeting furniture

Meetings show faces. The same pieces furnish a building's meeting room and a venue. Each reads the call or the event and none of them is the only way to learn what it shows.

| Piece | Shows | Source |
| --- | --- | --- |
| Roster plaques | Everyone's camera picture: over their figure, or at a seat for someone who is not there as one. Who speaks, whose hand is up and who is muted is marked on it | The call's participants and their video |
| Big screen | What the presenter is sharing, described below | The call's stage |
| Scribe's quill | A quill writing by itself at a small desk while the meeting is recorded or captioned. Still when it is not. While it is recorded a red lamp is lit over the big screen too. Also a line of its own while something covers both. | The call's recording state |
| Agenda lectern | The event's page or description. Opens the real page. | The calendar event bound to the room |
| Sandglass | Sand running to the scheduled end, and a turned glass once it has passed | The event's end time |
| Speaking order | A row of pegs by the stage. Raising a hand hangs the person's token, with their initials, on the next peg. | The call's raised hands. New: their order, kept for the length of the call |
| Notes desk | The meeting's notes page, opened for co-editing in the framed window | A Knowledge page bound to the room |
| Board wall | A whiteboard, described below | A board of the room |

## Big screens

Most meetings need everyone to look at the app the presenter is using. A call has a [stage](../../../../../docs/tools/Comms.md#whiteboards) that holds one thing at a time, and the big screen shows it.

- **Presenting.** The presenter shares a window, a board or the screen they are on, as in any call, and goes on working in the framed window. Every screen place shows the stage: a shared window as video, a board as its picture, a followed screen as a card with “Open here”.
- **Watching.** A screen on a wall is a sign. Selecting it opens the same thing flat and at full size, which is how anyone reads it and where the call's laser and ink work. Text on a tilted surface across a hall is not legible.
- **Following.** The presenter may offer the application screen they are on. Each person who follows opens it under their own access, sharp and live, and sees only what they are allowed to.
- **Nothing on the stage.** The screen shows the room's name and the agenda's first line, or whoever is speaking if they have a camera on.

## The board

A board is a drawing that several people make at once, kept as a page of the room's space. A board wall binds to one of them. It shows the saved picture at first and the live one to who stands near it, so that they see strokes appear. A drawing can be painted straight onto the wall, which a page of an app cannot. Drawing itself happens flat in the framed window, and on the wall once that is pleasant. [What the live wall needs](design-technical.md#143-venues)

## In the directory

A venue reads as a short list: the room's name and state, who is present, what is on the screen with a link to open it, the agenda, the time left and the speaking order. Joining from the directory is joining the call.
