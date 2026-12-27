# Viewers

A viewer shows things of a business screen in 3D: boxes at true proportion beside a person, a product at its recorded
size beside a thing everyone knows, the racks of a warehouse, or one way to pack a shipment. It is a picture added to what
the screen already has, so every fact in it is there as text too, and no task needs it. The example screen is
`/qapps/village/Viewers`, for a user who may enter the village. It shows samples of each viewer, with each reason that
something is not drawn.

| Viewer | Section | Shows | In use at |
| --- | --- | --- | --- |
| [Boxes](#putting-the-box-viewer-on-a-screen) | `BoxViewer` of `template/ViewerWidgets.xml` | Boxes to scale beside a person | Warehouse › Locations › Box types, and a facility's Box types tab |
| [Product size](#putting-the-product-viewer-on-a-screen) | `ProductViewer` of the same file | A product at its shipping size or its own, beside a chair, a cup or another known thing | Product 360 › Dimensions & units, in every app that has the tab |
| [Racks](#putting-the-rack-viewer-on-a-screen) | `RackViewer` of `template/RackWidgets.xml` | A facility's aisles as a table, then its racks from above and from the front, or in 3D | Warehouse › Locations › a facility › Locations |
| [Packing plan](#the-packing-plan) | `PackPlan` of `template/PackWidgets.xml` | One way to pack a shipment, a step at a time | Warehouse › Shipping › Pack, not on the handheld |

## Putting the box viewer on a screen

The host screen reads its rows; the viewer takes them from the context. A component adds it to a screen it does not own
with a `screen-extend` (a screen of its own does the same in its `actions` and `widgets`):

```xml
<screen-extend>
    <actions-extend type="actions" when="after">
        <set field="threeTitle" value="Box types to scale"/>
        <set field="threeBoxes" from="Array.from(boxRows || []).map((row) =&gt; ({id: row.shipmentBoxTypeId,
            label: row.description, length: row.boxLength, width: row.boxWidth, height: row.boxHeight,
            uomId: row.dimensionUomId}))"/>
    </actions-extend>
    <widgets-extend name="BoxTypeList" where="after">
        <section-include name="BoxViewer" location="component://mr-three/template/ViewerWidgets.xml"/>
    </widgets-extend>
</screen-extend>
```

- Take the boxes only from rows the screen has read: its access rules then decide what the viewer can show. A find of
  the viewer's own would need rules of its own.
- With no boxes the section shows nothing. When the service fails or is refused, the page is as without it, and the user
  gets the notice "This part of the page could not be loaded". The log has the failure; for a refusal it names only the
  screens.
- The service runs with the grant of the screen it is on. A screen granted by name that hands nothing on (`inheritAuthz`
  N), as the village's are, needs a row for each viewer's service in its artifact group.
- An extension belongs to the screen's file, so it applies wherever an app mounts that file.

`screen-extend/mr-boss/` has the extensions in use.

## Putting the product viewer on a screen

```xml
<actions-extend type="actions" when="after">
    <set field="threeProduct" from="{productId: productId, label: product?.productName,
        productTypeEnumId: product?.productTypeEnumId, rows: detail.dimensionRows}"/>
    <set field="threeProductAdd" from="canEdit ? {productId: productId, _openDialog: 'AddDimensions'} : null"/>
</actions-extend>
```

- `rows` are the product's `ProductUomDimension` rows as the screen has read them. A row for a market segment or with no
  value does not count, and of several of one type the first by its id does.
- A product that is no thing (`productTypeEnumId` of a service, a download, or the use of an asset or a facility) shows nothing
  until a side of it is recorded.
- What is drawn is all three shipping sides, else the product's own width, depth and height, else its diameter and height
  as a drum, and never sides of two of these. The title says which. A shipping size is drawn as a carton, and the
  product's own as a plain block, since no record tells its shape.
- The thing beside it is the one nearest in size by proportion: a person (1.7 m), a chair (90 cm), a book (22 cm), a coffee
  cup (9.5 cm) or a coin (24 mm). The user may choose another, which is kept for that product until the page is left.
- Without a size the section names each side with what is recorded of it, and loads nothing of the engine. With
  `threeProductAdd`, the parameters that make the screen open its own dialog for a dimension, there is a button for each side
  that is missing: the dialog comes with that side filled in, and the unit of a side that is recorded. The viewer itself writes
  nothing.

## Putting the rack viewer on a screen

```xml
<set field="threeRacks" from="{facilityId, includeClosed: false, webBase: warehouse.webBase}"/>
<set field="threeRacksUrl" from="sri.buildUrl('threeRacks').addParameters({facilityId}).getUrlWithParams()"/>
```

- The section calls `ironstone.three.RackServices.get#FacilityRacks`, which has mr-boss's `get#LocationMap` read the facility for the
  user. A facility outside their scope is refused there, and the open picks and counts are left out for who may not see them.
- A screen that has the locations itself, as the example screen, gives `{map}` instead, in the form `get#LocationMap` answers, and
  the section calls `get#RackView`, which reads no location.
- The table stands above the picture and is an ordinary list: one row for each aisle and for each type of place on the floor. Its
  sentence says which aisles are full (from 90% of the capacity on), of how many locations a share is when it is not of all, and how
  many aisles cannot be measured. It says that no aisle is full only when all of them can be. A share below 90% is never rounded up
  to it.
- An aisle's share is of the locations with a capacity whose stock can be measured in its unit, and the table says how many those are
  when they are not all. Capacities in one unit are added up; with several units each unit's share counts by its number of
  locations.
- One click on a location chooses it: its facts are written, with the links *Stock here* and *Edit*, and another click gives it up. A double
  click, or Enter on the one that is chosen, in the picture and in *Find a location*, does what the first of these links does, so it goes
  where that goes and to nobody else: to its stock, or to its form where there is no such link. With Ctrl or Cmd it opens in a tab of its own.
- In a terminal, in plain HTML and on paper there is no location to choose, so a second list has those with stock on hold, open picks or an
  open count: where each is, and its facts in the browser's words. It has at most 30, then says how many more there are, and is left out
  where there is none.
- A location with an aisle, a section and a level stands in a rack. Any other is a place on the floor. No sizes are recorded, so all
  racks are standard ones, which the picture says.
- Up to 300 locations the page carries the view. Above that it has the address `threeRacksUrl`, a read-only transition that answers
  `view` of the same service, and the browser asks it once the page stands. At most 3,000 locations are read; the sentence says how
  many are left out.
- The 2D drawing is the default, needs no three.js, and stands in for the 3D picture where that cannot be drawn. What is chosen, 2D
  or 3D and the color, is kept in the browser's `localStorage`.
- `screen-extend/mr-boss/screen/Shared/FacilityDetail/Locations.xml` is the extension in use, with its transition.

## The packing plan

```xml
<set field="threePack" from="{shipmentId: shipment.shipmentId, packages, activePackageSeqId, openLines, canPack, packIn,
        boxes: threePackSizes.boxes, products: threePackSizes.products}"/>
<set field="threePackLinks" from="{url: sharedLinks['Inventory/Product360'] + '/Dimensions', parameter: 'productId'}"/>
```

- The lines and packages are what the packing screen has read. The sizes are `get#PackSizes` of BOSS's
  `ironstone.warehouse.PackingServices`, for who may pack the shipment. `packIn` is a parameter of the screen that the choice of
  a box sets, and nothing is recorded. The page then loads again, and opens at the choice.
- `get#PackView` of `ironstone.three.PackServices` arranges the open package's contents and what is left to pack in the package's
  box, so the plan stays the same while it is carried out. Where that does not go in, it is the contents alone. Without a package it
  takes the smallest box of the facility in which an arrangement of everything is found. An empty package can be chosen for what is
  left; with nothing left, the plan is that of the last package with something in it.
- A product's size is its shipping size when all three sides are recorded, else its own. A product without either, or with a
  quantity that is no number of pieces, is named with a link to where the size is recorded, and nothing is arranged.
- Its `answer` is `found`, `none` (no arrangement found, it may still fit), `cannot`, `tooHeavy`, `noSizes`, `tooMany` (over 60
  pieces) or `empty` (a package that was chosen, with nothing left for it), and its `text` says so in a sentence. For `none` and
  `cannot` the steps are those of the pieces that do go in.
- A step has the product, its size, where it goes (`where`), how it lies (`turn`), and its place `at` and `size` in metres: along the
  box's longer side from the left, along the other from the back, and up. The packer stands before a long side.
- The step that is shown is kept in the tab (`sessionStorage`) for as long as the plan is the same, as the page comes again after
  each scan.

`service/ironstone/three/Packer.js` finds the places, with whole numbers and no reads. Each piece is let down from above to where it
stands, on the bottom or with its middle and 80 % of its base on others, so the order of the steps can always be followed. It tries
the pieces by size, by base and by height, each in the positions that suit, and then in random orders from a fixed seed until its
work is used up, about a fifth of a second for 60 pieces. Where there are many boxes and the first use it all up, only the largest is
still tried. It knows nothing of what a carton bears, nor of what must stay upright.

## The view

A service turns what it is given into one *view*, which every output shows. It reads the units and nothing else.

`ironstone.three.ViewerServices.get#BoxView` takes `boxes` (maps of `id`, `label`, `length`, `width`, `height` and
`uomId`) and a `title`:

```json
{ "preset": "box", "title": "Box types to scale",
  "items": [ { "id": "BOX_M", "label": "Medium carton", "size": [0.3048, 0.2286, 0.1524], "sizeText": "12 × 9 × 6 in",
               "metricText": "30.5 × 22.9 × 15.2 cm", "volumeText": "10.6 L", "note": "" } ],
  "reference": { "height": 1.7, "label": "A person, 1.7 m tall" }, "more": 0 }
```

- `size` is length, width and height in metres. It is null for a box that cannot be drawn, and `note` then says why:
  "No height recorded", "Height is not above zero", "No conversion from Hand (horse's height) to metres".
- `sizeText` is the size as recorded, with `?` for a missing side. `metricText` is empty for a metric unit. Both it and
  `volumeText` are empty for a box without a `size`.
- `more` counts the boxes past `limit` (60).

`get#ProductView` takes `productId`, `label` and `rows`. Its one item has besides a `shape` (`box` or `cylinder`) and the texts of
its `sides`, and its `size` is width, depth and height. The view has the `kind` of the size (`shipping` or `product`), its `sides`
one by one (`type`, `name`, `text`, whether it is `missing`), the `references` (`id`, `height`, `label`) and the id of the
`reference` that suits.

`get#RackView` takes the `map` that `get#LocationMap` answers, a `title` and `links`, addresses with `~id~` in place of a location's
id. A facility may have thousands of locations, so in its view `aisles` and `locations` are lists of lists, in the order that
`service/ironstone/three/RackView.js` writes and `js/panels/racks.mjs` reads. Beside the view it answers the table's rows (`groups`)
and its sentence (`summary`), and the rows of the second list (`marked`, `markedTitle` and `markedMore`). The words for a location stand in
both of these files, and a change to one is made in the other.

The box and the product view use `service/ironstone/three/Sizes.js`, for any viewer that needs recorded lengths: `unitReader()` looks
up the units of a call, and `measure(sides, unitOf)` gives sides in metres and as texts, each side in a unit of its own, or says what is wrong with them.
A length is converted by its unit's `UomConversion` row to metres, or in two steps: a row to centimetres, millimetres,
feet, inches or kilometres, and that unit's row to metres. The framework's data has no row from inches to metres, so a
unit it relates only to inches (a hand, a mil) is not converted until it has a row to metres or centimetres.

## The four outputs

| Output | Shows |
| --- | --- |
| Browser (`qvt`) | `<m-three-view view="..." height="340px">`: the picture, with the facts as text. The view is a plain attribute, never a bound one, so no text of a record is compiled |
| Terminal (`tui`) | The same facts, a line each |
| `html` and print (`html-print`) | A table of the same facts. Of a product without a size, paper has the sides without the ways to add them |

The browser's own print of a page has the picture as it is at that moment, dark on white in every theme, without the buttons and
choices around it (`@media print` in each style sheet of `screen/threestatic/css/`). It is drawn for paper just before the browser
prints (`print` in `js/viewer.mjs`), at most 620 pixels wide, so that its names can be read, and on a narrower sheet all of it is made
smaller in proportion. One that is not drawn yet is left out. While the browser has taken the graphics away, paper has the picture as the
screen has it, in the colors of the theme.

## The component and its presets

`m-three-view` (`js/three-view.js`) is on every page of the shell and loads the rest with the first viewer. A view's `preset` names
two modules, and the list of presets at the top of `three-view.js` has a line for each:

- `js/panels/<preset>.mjs` checks the view, and has the preset's controls, its text, and what stands in the picture's place when
  there is none. It has no three.js. The comment at the top of `js/panels/box.mjs` is the interface.
- `js/views/<preset>.mjs` draws the picture. The comment at the top of `js/views/box.mjs` is the interface, and `js/views/common.mjs`
  has the light, the shadows, the dimension lines and the names that pictures share.

A preset whose things have a page of their own exports `open` from its panel: a double click on one in the picture, and Enter once it is
chosen, call it.

What is chosen, a color, a step or a mode is the component's state: it changes without a request, and the camera stays. The things a
viewer lists only in the component stand as text before the preset's module has come, and when it does not.

A large view need not stand in the page: `<m-three-view url="...">` asks a read-only transition for it, which answers the view as JSON.
When that fails the viewer says so, with a button to ask again. When the `url` changes, the view before it stays until the next one has
come.
