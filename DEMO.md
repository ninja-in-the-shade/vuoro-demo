# Vuorosuunnittelu — demonstraatio

Interaktiivinen demo siivousyrityksen **päiväsuunnittelusta**: vuorot, lounas, siirtymävaroitukset, ilmoitusjono, siivoojan vahvistus ja sairauspoikkeus.

## Ongelma

Toistuvat siivousvuorot, poikkeukset ja ilmoitukset hajallaan eri työkaluissa. Demo näyttää yhden päivän suunnittelun, inhimilliset varoitukset ja hallitun ilmoituspolun.

## Keskeiset valinnat

- **SQLite + Prisma** — yksinkertainen paikallinen ja Fly-hostattu demo (ei tuotantotietokantaa).
- **Yksi demo-päivä** (2.12.2025) — ei kuukausikalenteria.
- **Hiljainen toistuva kalenteri** — RECURRING-asiakkaille ei automaattista insert-jonoriviä; poikkeukset (FIRST_VISIT, aika, siirto jne.) jono.
- **Peruutus jonoon** vain jos vuorosta on jo lähetetty ilmoitus tai REASSIGN-historia — ei pelkän seed-vuoron peruutukselle (katso alla).
- **Matkavaroitukset** ilman erillisiä TRAVEL-rivejä aikajanalla.
- **Kaksi roolia** — suunnittelija ja siivooja (Credentials, demotilit).

## Jakaminen

| | |
|---|---|
| **Kokeile verkossa** | [https://vuoro-demo.fly.dev](https://vuoro-demo.fly.dev) |
| **Lähdekoodi** | [github.com/ninja-in-the-shade/vuoro-demo](https://github.com/ninja-in-the-shade/vuoro-demo) |
| **Käyttöohje (testaajille)** | [KAYTTOOHJE.md](KAYTTOOHJE.md) — ei salasanoja |
| **Yksityiset tunnukset** | `TUNNUSTIEDOT.md` (paikallinen, ei repo) |
| **Tekninen docs** | Tämä tiedosto + [README.md](README.md) |

**Jaettu demo-tietokanta:** useat käyttäjät voivat muokata samaa dataa. Tuotannossa tämä olisi eriytetty.

## Testaus

**Automaattinen:**

```bash
npm run test:domain
```

**Manuaalinen:** [KAYTTOOHJE.md](KAYTTOOHJE.md) (testausskenaariot S1–S7). Automaattinen savu: `npm run test:scenarios` (S1–S6, paikallinen DB reseed).

**Hostattu savu-testi:** kirjautuminen, vuoron muokkaus, lähetysjono, sivun päivitys (data säilyy).

**Mobiili:** vuoron järjestys aikajanalla ⋮⋮-kahvasta (kosketusnäytöllä pitkä painallus, sitten vedä).

## Tunnettu rajoite (demo)

- Ei kuukausi- tai toistuvuusnäkymää; “vuoro asiakkaan kalenterissa” ei mallinnettu erikseen.
- Toistuvan asiakkaan **peruutus** ei mene lähetysjonoon, jos asiakasta ei ole aiemmin ilmoitettu — demo: näytä peruutus muuttamalla ensin alkuaikaa (jono) tai dokumentoi käytäntö.
- Varaslotti / peruutus → varaslotti ei erillistä ohjatun työnkulun UI:ta; käytä nykyisiä toimintoja (README).
- **Aikataulun pakkaus:** drag-reorder (`packDayFromOrder`, ankkuri `workDayStart` + matkat) vs. käsin muokatun vuoron ketjutus (`cascadeFromBlock`, ei matkaa seuraaviin) — eri polut; testaajille [KAYTTOOHJE.md](KAYTTOOHJE.md). Ylin ylitys estetään (`isWithinScheduleDay`).

## Keskeneräinen / tuleva työ

- **Yhtenäinen päivän aikojen laskenta** — jaettu `pack`-logiikka järjestyksen vaihdolle ja vuoron muokkaukselle; ankkuri ensimmäisen rivin ajasta tai “vain muuttuneet rivit”; valinnainen “optimoi päivä”. Rajoite dokumentoitu KAYTTOOHJEessa.
- Kuukausikalenteri ja selkeä “kalenterissa”-lippu (esim. `customerCalendarNotifiedAt`).
- RECURRING-peruutuspolitiikka laajassa ympäristössä.
- CI (test:domain + build), E2E, halutessasi Turso/Postgres tuotantoon.

## Paikallinen ajo

README → [Käynnistys](README.md#käynnistys) ja [Ympäristömuuttujat](README.md#ympäristömuuttujat).