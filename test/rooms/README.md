# What the specs know of a room

One file for each house with a room, `<house>.js`, by the id of its house and of its layout in `mod/millrace/world/`. The
specs that go through the rooms (`RoomLayouts`, `RoomSources`, `RoomLists`, `RoomPictures`) read it, so a new room adds a file
here and changes no spec. Its value is one object; all but `readers`, `whole` and `samples` may be left out:

| Member | What it is |
| --- | --- |
| `readers` | Who reads the room and for what, among them who has little in the app: `[username, asked]`, `asked` the parameters of `get#SpaceState` besides the room. Between them they have every reading of the app |
| `data` | Records that are stored first, `[entity, fields]`, so that a list has a row to count. Where they ask the server for something, as the time, it is a getter: the browser of `RoomPictures` reads the file too |
| `prepare` | What records alone would not do, once they are stored: `call => ...`, `call` a service called without a check of rights |
| `parts` | The readings of a secured bay, by the bay; each is read as `part` alone |
| `elsewhere` | The readings that stand at a station without the page that guards them |
| `shown` | For a figure with its page beside it (`open`): what that page shows of it, as text, from the reading |
| `counts` | For such a figure, how many there are of it on a page of the app: `(at, reading) => number`, where `at({path, parameters})` is what the terminal is sent of a page, `rows(list)` the texts in the cells of one of its lists, `card(title)` the value of one of its cards, `cardsOf(section)` the title and value of each card of a section, and `said(pattern)` the match of the first text, title or button that has one |
| `cards` | For a figure that its page counts otherwise: the page with a card that says the same, `path`, its `title`, and `says`, the figure from the reading |
| `uncompared` | The figures with a page beside them that nothing compares. A new room has none: one that is in none of these members fails |
| `byRows` | The lists that have no paging in the terminal: their rows are counted |
| `lists` | For a page that is no list in the terminal, and that a parcel at the door opens as well: the parcel's key in `test/BasketsLib.js`, whose service gives the rows |
| `without` | By user, the readings that say why they have no number for them, as of one who has no voicemail box |
| `empty` | The readings that the data does not give a value for certain, with why in a comment; they are compared with their page as the others are |
| `whole` | Who has all of the app's sections. The forms for something new that the shell offers them are each at a station |
| `samples` | For the pictures: a reading of each key as a day's work has it |
