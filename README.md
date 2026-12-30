# Hot Girl Homework

Elke dag een klein menu om bij te leren: nieuws, iets om te lezen, te beluisteren en te bekijken.

## Wat staat waar

| Map of bestand | Wat het is |
|---|---|
| `sources.json` | Alle bronnen, één per regel. Zet `"aan"` op `false` om een bron uit te schakelen. |
| `site/instellingen.json` | De naam van de app. Dit is de enige plek waar je die aanpast. |
| `site/` | De app zelf. Alleen deze map komt online. |
| `ophaler/ophalen.mjs` | Leest de bronnen en maakt de menu's, 7 dagen vooruit. |
| `ophaler/controle.mjs` | Kijkt de menu's na: volledig, geen dubbels, geen dode links, niets betalends. |
| `voorraad/` | Geheugen van de ophaler. Niet zelf aanpassen. |
| `.github/workflows/bijwerken.yml` | Laat GitHub de ophaler vijf keer per dag draaien. |

## Belangrijk

- Zet hier nooit notities, wachtwoorden of sleutels in: deze map is openbaar.
- Je notities en bewaarde items staan alleen op je eigen toestel. Maak af en toe een back-up via Mijn schriftje.
- De app toont alleen titels, korte beschrijvingen en links. De artikels zelf blijven bij de bron.
