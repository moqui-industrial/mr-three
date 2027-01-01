# IronStone THREE Release Notes

## Release 0.1.0 - Not Yet Released

IronStone THREE 0.1.0 is the first release of the 3D add-on to IronStone BOSS, released with [MR Moqui
0.1.0](https://github.com/moqui/mr-moqui/blob/master/ReleaseNotes.md). [README.md](README.md) says what there is, where it is
and for whom.

It is for you to customize, with no institution behind it and no assurance that it is fit or safe for your use ([Read
this first](https://github.com/moqui/mr-moqui#read-this-first)).

**What is new**

- *Viewers* in business screens: Warehouse shows its box types to scale, a facility's racks by stock, holds and open work, and how
  to pack a shipment step by step; Product 360 shows a product's size beside something everyone knows.
- *The village*, a market town as a second way into the apps: a map, a directory in text, and the town to walk through in 3D. Each house opens its app
  and says what waits there for the person who looks, and has a room to go into.
- *Seven specialists* there answer questions through Assist, from the pages of one app each, and change nothing.
- *People in the town* see each other, each only where they chose to be seen themselves, and where the server has voices those who are near can talk.
- *Meetings in 3D*: a chat room's call with a room around it, behind a door of the town or in one of four venues.
- *Mods*: a component adds a house, a look, a walk, a specialist or a script ([docs/Mods.md](docs/Mods.md)).

**To set up**

- Load the setup data. A new database has it from its first start; for another, stop the server and run
  `moqui load components=mr-three` once. A later load puts some of it back as shipped ([Get it](README.md#get-it)).
- Administrators have the village. Give it to staff with the group `THREE_WORLD_USERS`.
- For texts in Spanish or simplified Chinese, install mr-l10n and load that language.

**Off until you turn it on**

- Visitors from outside: nobody is in the group `THREE_WORLD_VISITORS` ([Visitors](docs/Village.md#visitors)).
- The counters that open pages of a public site of mr-pass (`three@pass-site`), and those pages inside the village (`three@pass-window`).
- Grok's answers to visitors (`llm-facade/outside-answers@enabled`, and a model); they are kept and can be read by
  administrators ([A visitor asks Grok](docs/Village.md#a-visitor-asks-grok)).
- Every mod. The script of one runs in the pages of whoever has it on, with their rights, so turn on only what you would install.

**Accounts from outside**

- An account in no group counts as one from outside, also of somebody who works for you: it joins no meeting in 3D. Put your own people in a group.
- A visitor's account is a customer's or a supplier's own, in no other group than those for customers. In the village they see the fronts with an open counter
  and no app; others read them as *Visitor*, or by their recorded name if they choose so. That name can be one that they typed themselves at a checkout,
  so it always stands with "(visitor)".
- They join no meeting in 3D, hear no voices and have no agent of Assist. What the framework refuses to every account from outside, such as a drive of its own, is
  in the [release notes of MR Moqui](https://github.com/moqui/mr-moqui/blob/master/ReleaseNotes.md#security-as-shipped).

**Privacy.** Nobody is shown before they have said so, where anyone was is kept nowhere, and the browser reports nothing from the village. The server's
own log of requests has the pages of the village as it has every page ([Attack surface](docs/security/Attack-Surface-Apps-THREE.md#what-is-recorded-of-a-request)).

[AUTHORS.md](AUTHORS.md) and [LICENSE.md](LICENSE.md) have the contributors' signatures, and CC0 1.0 with a Grant of Patent License.
