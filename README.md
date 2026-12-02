# Vuorosuunnittelu (demo)

**Kokeile verkossa:** [https://vuoro-demo.fly.dev](https://vuoro-demo.fly.dev)  
**Käyttöohje (testaus, suomeksi):** [KAYTTOOHJE.md](KAYTTOOHJE.md)  
**Dokumentaatio kehittäjille:** [DEMO.md](DEMO.md)  
**Lähdekoodi:** [github.com/ninja-in-the-shade/vuoro-demo](https://github.com/ninja-in-the-shade/vuoro-demo)

Siivousyrityksen työvuorosuunnittelun demo: vuoron CRUD, näkyvät lounas- ja siirtymäblokit, hallitut ilmoitukset (esikatselu), sekä siivoojan vahvistus.

**Jaettu verkko-demo:** kun hostattu Fly.io:lla, sama SQLite-tietokanta kaikille vierailijoille.

## Teknologia

- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma + SQLite (paikallinen demo)
- Auth.js (Credentials) — kaksi roolia: työvuorosuunnittelija ja siivooja

## Käynnistys (paikallinen)

```bash
cp .env.example .env
# Aseta AUTH_SECRET ja DEMO_SEED_PASSWORD (.env)
npm ci
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Avaa [http://localhost:3000](http://localhost:3000).

Node **20+** suositeltu. Vahvistus: `npm run test:domain` ja `npm run build`.

## Fly.io-hostaus (lyhyt)

1. `brew install flyctl && fly auth login`
2. Luo volume (sama region kuin `fly.toml`): `fly volumes create vuoro_data --region arn --size 1`
3. `fly secrets set AUTH_SECRET="..." DATABASE_URL="file:/data/demo.db" AUTH_TRUST_HOST=true DEMO_SEED_PASSWORD="..." DEMO_RESET_SECRET="..." DEMO_RESET_ENABLED=true`
4. `fly launch` tai `fly deploy` (app-nimi `vuoro-demo` tai päivitä `fly.toml`)
5. Päivitä tämän README:n **Kokeile verkossa** -linkki

## Kirjautuminen

Demotilien sähköpostit ja salasana eivät ole julkisessa dokumentaatiossa. Täytä paikallinen [TUNNUSTIEDOT.esimerkki.md](TUNNUSTIEDOT.esimerkki.md) → `TUNNUSTIEDOT.md` (gitignore). Jaa verkko-demossa erikseen testaajille.

Demo käyttää esiasetettua päivää (tiistai 2.12.2025). Verkon jaetun demon nollaus: `/demo/nollaa` (avain vain yksityisessä ohjeessa).

## Ilmoituspolitiikka (demo)

| Tilanne | Lähetysjono |
|---------|-------------|
| Toistuva asiakas, vuoro jo kalenterissa (seed / RECURRING) | Ei riviä uuden lisäyksen yhteydessä |
| Ensimmäinen käynti (`Uusi Asiakas Demo`, FIRST_VISIT) tai varaslottiin kohdistus | Uusi vuoro → asiakas + siivooja |
| Asiakasvaihto (toistuva → toistuva) | Ei riviä; aiempi lähettämätön rivi poistuu |
| Asiakasvaihto uuteen FIRST_VISIT -asiakkaaseen | Kuten uusi vuoro → asiakas + siivooja |
| Ajan muutos, siirto | Yleensä asiakas ja/tai siivooja |
| Peruutus (toistuva) | Jonoon vain jos vuorosta on jo lähetetty tai REASSIGN; pelkkä seed-peruutus ei luo riviä |

Kuukausikalenteri on hiljainen; poikkeukset menevät **Lähetä ilmoitukset** -jonoon.

## Mitä demo kattaa

- **Vuoron hallinta:** luo, muokkaa, peruuta (yhtenäinen lomake)
- **Varaslotti:** klikkaa → kohdista asiakas
- **Aikajana / lista:** klikattavat siivoukset, lounas; matkahintit ilman TRAVEL-rivejä
- **Varoitus:** liian lyhyt siirtymä (esim. Matti A→B)
- **Ilmoitukset:** muutosten jälkeen **Lähetä ilmoitukset** → lähetysjono + `/demo/viesti/[token]`
- **Vahvistus:** siivooja vahvistaa muutokset (ei sairauspäivänä)
- **Sairausseloste:** siivooja ilmoittaa sairauden; suunnittelija siirtää vuorot tuuraajalle

## Demoskripti (suositus)

1. Kirjaudu suunnittelijana — Mattin päivä on valmiina; **lähetysjono tyhjä** (toistuvat vuorot, ei insert-spämmiä).
2. Huomaa **siirtymävaroitus** (Kalvola → Nordic, liian lyhyt väli).
3. Muokkaa vuoron **alkuaikaa** → lähetysjono (**Alkuaika** → lähetä molemmille) → avaa esikatselu.
4. Matti **Ilmoita sairaus** → siivoojan **vahvistettavat** eivät näy; suunnittelija: **Sairaspoikkeamat** → siirrä vuoro Turulle → lähetä ilmoitukset → Turo vahvistaa.
5. Valitse Matti uudelleen: **sairas-merkintä**, ei “käsittele jonosta” kun vuorot käsitelty.
6. (Valinnainen) **Lisää päivään** asiakkaalle **Uusi Asiakas Demo** → ensimmäinen käynti → jono (asiakas + siivooja). Toistuville asiakkaan lisäyksille ei automaattista jonoriviä.

## Testaus: tyhjennä data

```bash
npm run db:seed
```

Täysi reset: `npx prisma migrate reset`

## Ympäristömuuttujat

Kopioi `.env.example` → `.env`: `DATABASE_URL`, `AUTH_SECRET`, `DEMO_SEED_PASSWORD`