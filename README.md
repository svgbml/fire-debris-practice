# Brandsporen Oefenen

Oefen met brandonderzoek: lees brandpatronen op een wand en in een kamer, en herken ontbrandbare vloeistoffen in chromatogrammen. Elk antwoord wordt meteen nagekeken, met uitleg.

*English: practise fire investigation: read burn patterns on a wall and in a room, and recognise ignitable liquids in chromatograms, with an explanation for every answer. Use the English button at the top right.*

![Een kamer met het kwart waar de brand begon](docs/kamer.png)

**Alle wanden, kamers en chromatogrammen zijn door het programma gemaakt. Er zit geen echt zaakmateriaal in.**

## Gebruiken

1. Download `Fire-Debris-Practice.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan *Wand*, *Kamer* of *Chromatogram*.

Installeren is niet nodig.

## Wat het kan

- **Wand:** herken een omgekeerde kegel, kolom, V, U of ventilatiepatroon. Bepaal daarna waar de brandstof stond, hoe ver de brand was en van welke kant de hitte kwam.
- **Kamer:** zoek het kwart waar de brand begon met het V-patroon en de verkoolde kanten van de meubels. Beoordeel daarna of een conclusie volgt uit een bevinding, bijvoorbeeld over een grillige vloer of gebarsten glas.
- **Chromatogram:** bepaal de klasse en het bereik van een vloeistof en kies wat er in het rapport mag. Je kunt het monster vergelijken met een vergelijkingsmonster, elf referenties van vloeistoffen en drie verbrande materialen. Klik op een piek voor de naam.
- **Niet te bepalen** en **geen herkenbare vloeistof** zijn ook goede antwoorden.
- **Drie niveaus:** hogere niveaus hebben rommeliger patronen, kamers die na flashover doorbrandden, meer verdamping en meer stoffen uit verbrand materiaal.
- **Codes:** een code zoals `C2-4821` geeft altijd dezelfde oefening, zodat je die kunt delen.
- **Voortgang:** onder *Uitleg* staat een link die je totalen op [één pagina](https://svgbml.github.io/#voortgang) zet met die van de andere oefentools. Ze blijven in je browser.

![Benzine vergeleken met het vergelijkingsmonster](docs/chromatogram.png)

## Waar je op moet letten

- Dit is oefenmateriaal. Gebruik het niet voor zaken, en gebruik de pieken niet als referentie voor een echt monster.
- De patronen volgen de regels uit de bronnen. Het is geen natuurkundige simulatie, en echte brandplekken zijn rommeliger.
- De plaats en hoogte van de pieken zijn benaderd en niet nagemeten met echte vloeistoffen. De verdamping is een eenvoudig model waarin elk extra koolstofatoom de snelheid ongeveer drie keer zo klein maakt.
- De bronnen zijn het niet eens over het stadium dat bij een kolom hoort. Daarom stelt het programma die vraag niet.
- Hoe vaak *niet te bepalen* en *geen vloeistof* voorkomen, is een eigen keuze en zegt niets over echte zaken.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een brandonderzoeker.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

Onder *Uitleg* staat ook een link om feedback te geven. Die opent een bericht op GitHub met alleen de versie, je browser en de taal ingevuld; je verstuurt het zelf.

## Bronnen

- [Lentini: Fire Patterns and Their Interpretation (2013)](https://accessdl.state.al.us/AventaCourses/access_courses/forensic_sci_ua_v22/06_unit/06-04/lentini.pdf), voor V, U, kegel, ventilatie, vloerpatronen, beton en de proef met het kwart
- [Gorbett e.a.: Use of damage in fire investigation (2015)](https://doi.org/10.1186/s40038-015-0008-4), voor schaduwen, de hoek van de V en de diepte van verkoling
- [Lentini: The Mythology of Arson Investigation](https://www.propertyinsurancecoveragelaw.com/wp-content/uploads/2024/05/The-Mythology-of-Arson-Investigation.pdf), voor gebarsten glas en glimmende blazen
- [Behavior of Glass at Elevated Temperatures (1992)](https://ojp.gov/ncjrs/virtual-library/abstracts/behavior-glass-elevated-temperatures), samenvatting van de proeven met glas
- [NIJ: Impact of Ventilation on Burn Patterns (2020)](https://nij.ojp.gov/topics/articles/understanding-impact-ventilation-burn-patterns-can-aid-arson-investigations)
- [OSAC 2022-S-0004](https://www.nist.gov/document/osac-2022-s-0004-standard-classification-ignitable-liquids-encountered-fire-debris-analysis) en [OSAC 2022-S-0005](https://www.nist.gov/document/osac-2022-s-0005-standard-test-method-interpretation-gas-chromatography-electron-ionization), voorstellen uit 2021 voor de indeling van vloeistoffen en de interpretatie van GC-MS

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat je er dan zonder installatie mee kunt oefenen, ook op een telefoon. Er zijn geen dependencies. `fire.js` berekent de hitte op wanden en in kamers, `gc.js` maakt de chromatogrammen, `exercise.js` maakt de oefeningen en antwoorden, `draw.js` tekent en `app.js` doet de rest van het scherm. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter). Het lettertype is [Barlow](https://github.com/jpt/barlow) (SIL Open Font License, zie `barlow-LICENSE.txt`).

```
node --test       # tests; ze lezen de antwoorden terug uit de patronen en de pieken
node build.js     # maakt dist/Fire-Debris-Practice.html
node look.js      # maakt oefeningen in een browser en bewaart schermafbeeldingen (heeft Playwright nodig)
```

Een wijziging in `fire.js`, `gc.js` of `exercise.js` kan bestaande codes een andere oefening geven.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, pas `release-notes.md` aan en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt.
