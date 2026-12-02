# Vuorosuunnittelu — käyttöohje (demo)

Dokumentaatio on suunnattu henkilöille, jotka testaavat demoa selaimella. Tekninen asennusohje on [README.md](README.md).

## Lyhyt yhteenveto

- **Verkko-demo:** [https://vuoro-demo.fly.dev](https://vuoro-demo.fly.dev)
- **Demopäivä:** tiistai 2.12.2025 (kiinteä)
- **Roolit:** työvuorosuunnittelija ja siivooja — kirjautumistiedot saat erikseen (ei tässä ohjeessa)
- **Yhteinen tieto:** verkkoversion kaikki käyttäjät näkevät saman aikataulun — toisen tekemät muutokset näkyvät sinullekin
- **Hidas lataus:** jos linkkiä ei ole käytetty vähään aikaan, ensimmäinen avaus voi kestää noin 5–15 sekuntia (palvelin herää). Sen jälkeen toimii tavallisesti nopeammin
- **Ensimmäisen käynnin lisäys** (Uusi Asiakas Demo) voi hetken näyttää hitaalta — odota kunnes sivu päivittyy

### Jaettu demo ja nollaus

Useat testaajat käyttävät samaa dataa. Voit palauttaa alkutilan (skenaariot uudestaan) osoitteessa **/demo/nollaa** — nollausavain saat saman yksityisen viestin yhteydessä kuin kirjautumisen. Nollaus vaikuttaa kaikkiin.

---

## Näkymät

**Suunnittelijan päiväsuunnittelu** — siivoojan valinta, aikajana, vuorojen lisäys ja muokkaus, lähetettävät ilmoitukset.

**Lähetysjono** — mitä viestejä on lähetetty ja odottaa siivoojan kuittausta.

**Siivoojan oma sivu** — päivän vuorot, sairausilmoitus, muutosten vahvistaminen.

**Viestin esikatselu** — demo-linkki asiakkaalle/siivoojalle (token-URL lähetyksen jälkeen).

---

## Värit ja merkinnät (aikajana)

| Ulkoasu | Merkitys |
|---------|----------|
| Tummansininen vasen reunus | Normaali siivousvuoro |
| Vaaleansininen reunus + teksti *Odottaa ilmoitusta* | Muutos tallennettu; lähetä ilmoitukset valikosta |
| Violetti reunus + teksti *Odottaa vahvistusta* | Ilmoitus lähetetty; siivoojan pitää vahvistaa |
| Keltainen/amber vasen reunus | Lounas |
| Katkoviiva, harmaa | Varaslotti (ei vielä asiakasta) |
| Punainen reunus aikajanalla | Varoitus (esim. liian lyhyt siirtymä) |

Sairas siivooja: punainen **· sairas** valitsimessa; tyhjällä aikajanalla ohje *Sairaspoikkeama — käsittele vuorot Sairaspoikkeamat-jonosta*; **Lisää päivään** ei käytössä koko sairauspäivän ajan.

---

## Toiminnot askel askeleelta

### Päivän selaus ja siivoojan vaihto

1. Kirjaudu suunnittelijana.
2. Valitse siivooja yläreunan painikkeista (esim. Matti).
3. Vaihda **Aikajana** / **Lista**.

*Mitä pitäisi näkyä:* Mattilla valmiit toistuvat vuorot; lähetysjono tyhjä, jos et ole tehnyt muutoksia.

### Vuoron muokkaus ja ilmoitus

1. Klikkaa vuoroa aikajanalla.
2. Muuta esim. alkuaikaa → **Tallenna**.
3. Avaa **Lähetä ilmoitukset** (yläreuna) → valitse rivi → lähetä.
4. Tarkista **Lähetysjono** ja esikatselulinkki.

*Mitä pitäisi näkyä:* Vuorossa vaaleansininen tila (*Odottaa ilmoitusta*) ennen lähetystä; lähetyksen jälkeen violetti (*Odottaa vahvistusta*), kunnes siivooja kuittaa.

### Siirtymävaroitus ja tallennus

1. Mattin päivällä voi näkyä punainen matkarivi (Kalvola → Nordic) — demo näyttää, jos kaksi käyntiä on liian lähellä toisiaan ajallisesti.
2. Kun muokkaat vuoron aikaa lomakkeella, **myöhemmät rivit samana päivänä** voivat siirtyä myöhemmäksi tai aikaisemmaksi, jotta päivä pysyy peräkkäisenä. Tässä tilassa matka-aikoja **ei aina lisätä automaattisesti** jokaisen vuoron väliin (erilainen kuin järjestäminen alla).
3. Jos tallennus estetään päällekkäisten aikojen takia, voit lomakkeessa valita **tallennuksen varoituksesta huolimatta** (suunnittelijan harkinta).

### Järjestäminen (⋮⋮)

1. Vedä riviä **⋮⋮**-kahvasta (mobiilissa: pitkä painallus, sitten vedä).
2. Järjestys tallentuu automaattisesti.
3. **Huom — kellonajat voivat muuttua laajasti:** kun vaihdat rivien järjestystä, demo **laskee koko päivän kellonajat uudelleen** järjestyksen mukaan. Laskenta lähtee päivän alkuaikataulusta (esim. ensimmäinen vuoro klo 8) ja huomioi **matka-ajat asiakkaiden välillä**, jos tiedot on syötetty järjestelmään. Pelkkä järjestyksen vaihto voi siis muuttaa usean vuoron kellonaikaa — ei vain niitä kahta riviä, joita siirsit.
4. Jos päivään ei mahdu (yli klo 24), järjestystä **ei tallenneta** ja näet virheilmoituksen. Demo on **yksi päivä**; ylimääräistä vuoroa ei siirretä automaattisesti seuraavalle päivälle.
5. **Demo-rajoite:** järjestäminen ja yksittäisen vuoron ajan muokkaus toimivat **eri logiikalla**. Suunnittelijan “tarkoituksellinen” aamu-alku voi järjestämisen jälkeen näyttää erilaiselta kuin ennen. Tämä on tunnettu rajoite — katso [tuleva parannus](#tulevaisuuden-kehitysideat) alla.

### Varaslotti

1. Avaa harmaaksi merkitty varaslotti.
2. Kohdista asiakas ja tallenna.

### Lounas

1. Klikkaa keltaista lounaslohkoa tarvittaessa muokataksesi aikaa (manuaalinen lounas).

### Sairaus ja tuuraaja

1. Kirjaudu **Matti** (siivooja) → **Ilmoita sairaus (tänään)**.
2. Kirjaudu suunnittelijana → **Sairaspoikkeamat** → avaa vuoro → siirrä **Turulle** → tallenna.
3. Lähetä ilmoitukset; kirjaudu **Turo** → vahvista muutokset.

*Mitä pitäisi näkyä:* Mattin aikajana tyhjä ja sairas-tila; sairaana uusia merkintöjä ei voi lisätä. Siivoojalla ei vahvistettavia sairauspäivänä.

### Ensimmäinen käynti (Uusi Asiakas Demo)

1. Valitse siivooja, jolla on tilaa (esim. Turo).
2. **Lisää päivään** → asiakas **Uusi Asiakas Demo** → tallenna.
3. Lähetysjono: asiakas ja siivooja.

*Huom:* Toistuville asiakkaille ei tule automaattista “uusi vuoro” -jonoriviä demossa.

### Siivoojan vahvistus

1. Kun suunnittelija on lähettänyt ilmoituksen, kirjaudu siivoojana.
2. Hyväksy *Vahvistettavat* -listasta.

---

## Testausskenaariot

### S1 — Perusmuutos ja lähetys

1. Kirjaudu **suunnittelijana**, valitse **Matti**, avaa vuoro (esim. K-Super Kalvola) ja muuta **alkuaikaa** → **Tallenna**.
2. Avaa **Lähetä ilmoitukset** → lähetä kyseinen rivi (asiakas ja/tai siivooja).
3. Kirjaudu **siivoojana Matti** → **Vahvistettavat tiedonannot** → vahvista.

**Odotus:** Tallennuksen jälkeen vuoro näyttää *Odottaa ilmoitusta* (vaaleansininen). Lähetyksen jälkeen *Odottaa vahvistusta* (violetti) ja Matti näkee vahvistettavan viestin.

### S2 — Matkavaroitus

1. Valitse **Matti** — aikajanalla punainen matkarivi (K-Super Kalvola → Toimisto Nordic).
2. Voit tallentaa ajan muutoksen **ilman kytkintä**, jos tallennus ei ole estynyt — varoitus voi silti näkyä.
3. Jos tallennus **estyy päällekkäisten aikojen** takia, käytä lomakkeen kytkintä **Tallenna päällekkäisyydestä huolimatta**.

**Odotus:** Lyhyt siirtymä näkyy seed-datassa varoituksena; esto tulee vasta päällekkäisyydestä, ei pelkästä matkavaroituksesta.

### S3 — Sairaus kokonaisuudessaan

1. Kirjaudu **Matti** (siivooja) → **Ilmoita sairaus (tänään)**.
2. Kirjaudu **suunnittelijana** → **Sairaspoikkeamat** → siirrä jokainen Mattin vuoro **Turulle** (Turo) ja tallenna.
3. Lähetä ilmoitukset; kirjaudu **Turo** ja vahvista.

**Odotus:** Matti poistuu *Sairaspoikkeamat*-listalta kun vuorot on siirretty. Suunnittelijan Matti-näkymässä banneri *Sairaspoikkeama kirjattu — vuorot käsitelty* ja aikajana tyhjä (ei uusia lisäyksiä sairaana).

### S4 — Ensimmäinen käynti

1. Suunnittelijana valitse **Turo** → **Lisää päivään** → asiakas **Uusi Asiakas Demo** → tallenna.

**Odotus:** **Lähetä ilmoitukset** -jonossa rivi, josta voi lähettää sekä **asiakkaalle** että **siivoojalle** (ensimmäinen käynti -asiakas).

### S5 — Järjestys

1. Suunnittelijana **Matti** → vaihda kahden siivousrivin järjestystä ⋮⋮-kahvalla.

**Odotus:** Rivien järjestys vaihtuu ja **kellonajat päivittyvät** (koko päivä lasketaan uudelleen — katso kohta *Järjestäminen* yllä).

### S6 — Siivooja sairaana

1. Ilmoita sairaus (Matti) **ilman** että suunnittelija on siirtänyt vuoroja.

**Odotus:** Mattin **oma sivu**: ei päivän vuorolistaa, ei vahvistettavia viestejä; sairausilmoitus näkyy. Suunnittelijan Matti-näkymä: *Sairaspoikkeama — käsittele jonosta* ja tyhjä aikajana.

### S7 — Verkko (valinnainen)

1. Jätä välilehti 15 min pois → avaa uudelleen.
2. Kokeile kahta laitetta samaan aikaan.

**Odotus:** Ensimmäinen lataus voi viivästyä; yhteinen data päivittyy molemmille.

---

## Ilmoituspolitiikka (lyhyesti)

- Toistuva asiakas, vuoro jo kalenterissa: ei automaattista uuden vuoron jonoriviä.
- Ensimmäinen käynti tai varaslottiin kohdistus: jono.
- Ajan muutos / siirto: yleensä jono.
- Toistuvan peruutus: jono vain jos vuorosta on jo lähetetty tai siirretty tuuraajalle (pelkkä seed-peruutus ei luo riviä demossa).

---

## Mitä demo ei vielä tee

- Kuukausikalenteri tai usean päivän näkymä
- Erillinen varaslotti-/peruutusprosessi tuotantotasolla
- Asiakkaan oma hyväksyntäsovellus
- Erottelu “asiakas on luvannut vuoron kalenteriin” vs. seed-data
- **Yhtenäinen “älykäs aikataulu”** — tässä demossa järjestyksen vaihto ja vuoron ajan muokkaus säätävät kellonaikoja eri tavoin; tuotannossa haluttaisiin yksi selkeä sääntö (esim. vain tarvittavat rivit siirtyvät tai erillinen “optimoi päivä” -toiminto)

---

## Tulevaisuuden kehitysideat

**Asiakasvahvistukset** — Muutosehdotukset asiakkaan omaan sovellukseen (hyväksy/hylkää). Kun sekä siivooja että asiakas hyväksyvät, vuoro lukittuu suunnittelijan kalenteriin automaattisesti.

**Ilmoitusten tarkennus** — Ensimmäisestä käynnistä ilmoitus luonnin yhteydessä; toistuville, etukäteen sovituille käynneille hiljaisuus (tuotantopäätös erikseen).

**Ad hoc / poikkeamakäynnit** — Lisäkäynnit toistuville asiakkaille ilman että toistuvuusmalli rikkoutuu.

**Päivän aikojen yhtenäinen laskenta (suunnittelijan kontrolli)** — Yksi selkeä malli: rivien järjestyksen vaihto ei yllättäen siirrä koko päivää, ellei suunnittelija niin halua; vuoron ajan muokkaus ja matka-ajat käyttävät samaa logiikkaa; mahdollinen erillinen “täytä päivä matkoilla” -toiminto. *(Teknisesti: yhtenäistetty pakkaus järjestyksen ja käsin syötetyn ajan välillä — ei demo-version laajuudessa.)*

**Muuta:** Kuukausinäkymä, automaattiset testit, isompi tietokanta tuotantoon.

---

## Jos jotain menee pieleen verkossa

- Odota 10–15 s ja päivitä sivu (idle-herätys).
- Älä paina Tallenna useita kertaa peräkkäin — odota vastausta.
- Jos virhe jatkuu, kokeile uudelleen myöhemmin tai paikallista asennusta (README).