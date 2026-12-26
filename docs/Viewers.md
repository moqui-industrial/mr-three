# Viewers

A viewer shows things of a business screen in 3D: boxes at true proportion beside a person. It is a picture added to a
list the screen already has, so every fact in it is there as text too, and no task needs it. The example screen is
`/qapps/village/Viewers`, for a user who may enter the village.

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
  N), as the village's are, needs a row for `get#BoxView` in its artifact group.
- An extension belongs to the screen's file, so it applies wherever an app mounts that file.

`screen-extend/mr-boss/` has the two in use: Warehouse › Locations › Box types, and the facility's Box types tab.

## The view

`ironstone.three.ViewerServices.get#BoxView` turns `boxes` (maps of `id`, `label`, `length`, `width`, `height` and
`uomId`) and a `title` into one *view*, which every output shows. It reads the units and nothing else.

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
- A length is converted by its unit's `UomConversion` row to metres, or in two steps: a row to centimetres, millimetres,
  feet, inches or kilometres, and that unit's row to metres. The framework's data has no row from inches to metres, so a
  unit it relates only to inches (a hand, a mil) is not converted until it has a row to metres or centimetres.

## The four outputs

| Output | Shows |
| --- | --- |
| Browser (`qvt`) | `<m-three-view view="..." height="340px">`: the picture, with the facts as text. The view is a plain attribute, never a bound one, so no text of a record is compiled |
| Terminal (`tui`) | A line for each box: its name, sizes and volume, or its note |
| `html` and print (`html-print`) | A table of the same facts |
