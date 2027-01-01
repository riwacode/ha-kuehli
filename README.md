<p align="center"><img src="docs/bilder/en/titel.png" alt="Kühli on a tablet and a phone" width="100%"></p>

<p align="center">
  <b>Kühli remembers what you have at home, how long it lasts and what belongs on the shopping list.</b><br>
  An integration for Home Assistant. No extra app, no account, no cloud for your supplies.
</p>

<p align="center">
  <a href="https://github.com/riwacode/ha-kuehli/releases"><img src="https://img.shields.io/github/v/tag/riwacode/ha-kuehli?label=Version&color=0a7f96" alt="Version"></a>
  <a href="https://github.com/riwacode/ha-kuehli/actions"><img src="https://img.shields.io/github/actions/workflow/status/riwacode/ha-kuehli/pruefen.yml?label=Tests" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1d6b3a" alt="MIT license"></a>
</p>

<p align="center"><b>English</b> · 🇩🇪 <a href="README.de.md">Deutsche Anleitung</a></p>

"Kühli" is a friendly nickname for a fridge in German. Say it like "KOO-lee".

## What Kühli does

- **Tells you what to use first.** His face shows how your supplies are doing, from happy to worried.
- **Puts things away in seconds.** Scan a barcode or type a name. Kühli suggests the name, the pack size and the right place.
- **Keeps track of leftovers.** "400 ml of 1 l left" instead of just "1 pack".
- **Fills the shopping list for you.** Anything you always want in stock goes on the list when it runs out, and is ticked off when you put it away.
- **Not just food.** Batteries, toilet paper, diapers, cleaning products: each with its own place, no date needed.
- **Lets you undo bookings.** One tap right after you put something away or use it up.
- **Stays in sync on all your devices**, in light and dark mode, from phone to wall tablet.
- **Speaks English and German.** Kühli follows the language of your Home Assistant profile.

## What it looks like

| Everything at a glance | Item | Putting things away |
|:---:|:---:|:---:|
| <img src="docs/bilder/en/handy.png" width="250" alt="Overview on a phone"> | <img src="docs/bilder/en/artikel.png" width="250" alt="Milk with an opened pack"> | <img src="docs/bilder/en/einraeumen.png" width="250" alt="Adding a new item"> |

| Household and bathroom | Shopping list | Dark mode |
|:---:|:---:|:---:|
| <img src="docs/bilder/en/haushalt.png" width="250" alt="Toilet paper, diapers and toothpaste"> | <img src="docs/bilder/en/zettel.png" width="250" alt="Shopping list"> | <img src="docs/bilder/en/dunkel.png" width="250" alt="Dark mode"> |

<p align="center"><img src="docs/bilder/en/uebersicht.png" width="820" alt="Kühli in the Home Assistant sidebar"></p>

## Installation

**With HACS or the marketplace in Home Assistant**

1. Add a custom repository: `https://github.com/riwacode/ha-kuehli`, category **Integration**
2. Download **Kühli** and restart Home Assistant
3. **Settings → Devices & services → Add integration → Kühli**

**By hand:** copy the folder `custom_components/kuehli` to `/config/custom_components/`, restart and continue with step 3.

Kühli then appears in the sidebar. The card is already registered, so you can also add it to any dashboard:

```yaml
type: custom:kuehli-card
```

Tested with Home Assistant 2026.12.

## Getting started

1. Open Kühli and tap **Put away**.
2. Scan the barcode or type the name.
3. Choose the amount, pack size, best-before date and place. Kühli fills in what it can.
4. Used something? Tap the item, then **Used one up**, **Opened** or **Thrown away**.

Kühli starts with a fridge, a freezer and a pantry. Their names follow the system language of Home Assistant when you install it. You can add, rename and delete places at any time.

Tap Kühli himself to see the items he is talking about.

## Settings

All optional, under **Settings → Devices & services → Kühli → Configure**:

| Field | What it is for |
|---|---|
| Existing shopping list | Kühli uses your list instead of its own |
| Sensor with recipe ideas, MQTT topic | For your own recipe bot. Without both, that section stays hidden |

## Automations

The sensor **Due soon** counts what expires within the next three days or already has. The details are in its `items` attribute. Its entity ID depends on your system language: `sensor.kuhli_due_soon` in English, `sensor.kuhli_bald_fallig` in German. A message every morning:

```yaml
alias: Kühli in the morning
triggers:
  - trigger: time
    at: "08:10:00"
conditions:
  - condition: numeric_state
    entity_id: sensor.kuhli_due_soon
    above: 0
actions:
  - action: notify.notify
    data:
      title: Use these soon
      message: >-
        {{ state_attr('sensor.kuhli_due_soon', 'items') | map(attribute='name') | unique | join(', ') }}
```

## Scanning barcodes

- **Home Assistant app:** the button next to the search field uses the camera.
- **Handheld scanner** on a PC or tablet: just scan, Kühli notices it by itself.

## Good to know

- Pack sizes are metric (g, kg, ml, l) or pieces. Ounces and pounds are not supported yet.
- Kühli recognizes many common English and German product names to suggest a place and a picture. If it does not know one, you choose the place yourself.

## Your data

Your supplies are stored only in your Home Assistant and are part of its backup. To look up an unknown barcode, Kühli asks [Open Food Facts](https://world.openfoodfacts.org) and sends only the barcode number. If you remove the integration, your supplies are deleted too.

## Contributing

```bash
npm test               # logic of the card and the pantry
tests/ha.sh start      # empty Home Assistant in Docker on port 8199
node tests/ha.mjs      # all commands in a real Home Assistant
```

The code comments are in German. All card texts and their English versions are in the `EN` table in `custom_components/kuehli/frontend/kuehli.js`.

Found a bug or have an idea? Please open an [issue](https://github.com/riwacode/ha-kuehli/issues), in English or German.

## License

[MIT](LICENSE)
