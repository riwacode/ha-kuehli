<p align="center"><img src="docs/bilder/titel.png" alt="Kühli auf Tablet und Handy" width="100%"></p>

<p align="center">
  <b>Kühli merkt sich, was im Haus ist, wie lange es hält und was auf den Einkaufszettel muss.</b><br>
  Eine Integration für Home Assistant. Keine weitere App, kein Konto, keine Cloud für deinen Vorrat.
</p>

<p align="center">
  <a href="https://github.com/riwacode/ha-Kuehli/releases"><img src="https://img.shields.io/github/v/release/riwacode/ha-Kuehli?label=Version&color=0a7f96" alt="Version"></a>
  <a href="https://github.com/riwacode/ha-Kuehli/actions"><img src="https://img.shields.io/github/actions/workflow/status/riwacode/ha-Kuehli/pruefen.yml?label=Tests" alt="Tests"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Lizenz-MIT-1d6b3a" alt="Lizenz MIT"></a>
</p>

> **English:** Kühli is a pantry tracker for Home Assistant with best-before dates, barcode lookup and a shopping list. The card is in German only for now.

## Was Kühli kann

- **Sagt, was zuerst weg muss.** Je nachdem, wie es um deinen Vorrat steht, schaut er froh oder besorgt.
- **Einräumen in Sekunden.** Barcode scannen oder Namen tippen. Name und Packungsgröße schlägt Kühli vor, den passenden Platz auch.
- **Rechnet mit Resten.** „Noch 400 ml von 1 l“ statt nur „1 Packung“.
- **Füllt den Einkaufszettel selbst.** Was immer da sein soll, landet drauf, sobald es leer ist. Beim Einräumen wird es abgehakt.
- **Nicht nur Lebensmittel.** Batterien, Toilettenpapier, Windeln, Putzmittel: eigener Platz, kein Datum nötig.
- **Alles lässt sich rückgängig machen.** Ein Fingertipp nach jeder Buchung genügt.
- **Auf allen Geräten gleichzeitig aktuell**, hell und dunkel, vom Handy bis zum Wandtablet.

## So sieht es aus

| Alles auf einen Blick | Artikel | Einräumen |
|:---:|:---:|:---:|
| <img src="docs/bilder/handy.png" width="250" alt="Übersicht auf dem Handy"> | <img src="docs/bilder/artikel.png" width="250" alt="Milch mit angebrochener Packung"> | <img src="docs/bilder/einraeumen.png" width="250" alt="Neuen Artikel einräumen"> |

| Haushalt und Bad | Einkaufszettel | Dunkel |
|:---:|:---:|:---:|
| <img src="docs/bilder/haushalt.png" width="250" alt="Toilettenpapier, Windeln und Zahnpasta"> | <img src="docs/bilder/zettel.png" width="250" alt="Einkaufszettel"> | <img src="docs/bilder/dunkel.png" width="250" alt="Dunkle Ansicht"> |

<p align="center"><img src="docs/bilder/uebersicht.png" width="820" alt="Kühli in der Seitenleiste von Home Assistant"></p>

## Installieren

**Über HACS oder den Marketplace in Home Assistant**

1. Eigenes Repository hinzufügen: `https://github.com/riwacode/ha-Kuehli`, Kategorie **Integration**
2. **Kühli** herunterladen und Home Assistant neu starten
3. **Einstellungen → Geräte & Dienste → Integration hinzufügen → Kühli**

**Von Hand:** den Ordner `custom_components/kuehli` nach `/config/custom_components/` kopieren, neu starten, weiter mit Schritt 3.

Danach steht Kühli links in der Seitenleiste. Die Karte ist schon eingebunden und lässt sich auch in jedes Dashboard setzen:

```yaml
type: custom:kuehli-card
```

Getestet mit Home Assistant 2026.12.

## Einstellen

Alles freiwillig, unter **Einstellungen → Geräte & Dienste → Kühli → Konfigurieren**:

| Feld | Wofür |
|---|---|
| Vorhandene Einkaufsliste | Kühli nutzt deine Liste statt einer eigenen |
| Sensor mit Rezeptideen, MQTT-Thema | Für einen eigenen Rezept-Bot. Ohne beides bleibt der Bereich ausgeblendet |

## Für Automationen

`sensor.kuhli_bald_fallig` zählt, was in den nächsten drei Tagen abläuft oder schon drüber ist. Die Liste steht im Attribut `items`. Jeden Morgen eine Nachricht:

```yaml
alias: Kühli am Morgen
triggers:
  - trigger: time
    at: "08:10:00"
conditions:
  - condition: numeric_state
    entity_id: sensor.kuhli_bald_fallig
    above: 0
actions:
  - action: notify.notify
    data:
      title: Das muss bald weg
      message: >-
        {{ state_attr('sensor.kuhli_bald_fallig', 'items') | map(attribute='name') | unique | join(', ') }}
```

## Barcodes scannen

- **Home-Assistant-App:** Knopf neben dem Suchfeld, nutzt die Kamera.
- **Handscanner** am PC oder Tablet: einfach scannen, Kühli erkennt ihn von selbst.

## Deine Daten

Der Vorrat liegt nur in deinem Home Assistant und ist in dessen Backup enthalten. Zum Nachschlagen eines unbekannten Barcodes fragt Kühli bei [Open Food Facts](https://world.openfoodfacts.org) nach und schickt dabei nur die Barcodenummer. Entfernst du die Integration, wird auch der Vorrat gelöscht.

## Mitbauen

```bash
npm test               # Logik von Karte und Vorrat
tests/ha.sh start      # leeres Home Assistant in Docker auf Port 8199
node tests/ha.mjs      # alle Befehle im echten Home Assistant
```

Fehler gefunden oder eine Idee? Gern als [Issue](https://github.com/riwacode/ha-Kuehli/issues).

## Lizenz

[MIT](LICENSE)
