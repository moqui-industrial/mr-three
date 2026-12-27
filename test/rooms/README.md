# What the specs know of a room

One file for each house with a room, `<house>.js`, by the id of its house and of its layout in `mod/millrace/world/`. The
specs that go through the rooms (`RoomLayouts`, `RoomSources`, `RoomLists`, `RoomPictures`) read it, so a new room adds a file
here and changes no spec. Its value is one object; all but `readers`, `whole`, `forms` and `samples` may be left out:

| Member | What it is |
| --- | --- |
| `readers` | Who reads the room and for what: `[username, asked]`, `asked` the parameters of `get#SpaceState` besides the room. Between them they have every reading of the app |
| `data` | Records that are stored first, `[entity, fields]`, so that a list has a row to count. Where they ask the server for something, as the time, it is a getter: the browser of `RoomPictures` reads the file too |
| `parts` | The readings of a secured bay, by the bay; each is read as `part` alone |
| `elsewhere` | The readings that stand at a station without the page that guards them |
| `shown` | For a figure with its page beside it (`open`): what that page shows of it, as text, from the reading |
| `cards` | For a figure that its page counts otherwise: the page with a card that says the same, `path`, its `title`, and `says`, the figure from the reading |
| `byRows` | The lists that have no paging in the terminal: their rows are counted |
| `empty` | The readings that nothing in the demo data gives a value, with why in a comment |
| `whole`, `forms` | Who has all of the app's sections, and the labels of the forms for something new that they are offered |
| `samples` | For the pictures: a reading of each key as a day's work has it |
