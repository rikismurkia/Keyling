# Keyling — įgyvendinimo planas

Gyvas dokumentas. Atnaujinamas kiekviename etape. Paskutinis atnaujinimas: 2026-11-28.

## 1. Trumpai

- **Vizualinė kryptis:** popierinė diorama. Iškirpto popieriaus sluoksniai su švelniais šešėliais, pastelinė paletė, origami stiliaus monstras, ramus judėjimas. Visa grafika originali, SVG + CSS, be išorinių vaizdų.
- **Technologijos:** React 18 + TypeScript + Vite. Vitest logikai, Playwright naršyklės testams, GitHub Actions CI, GitHub Pages talpinimui.
- **Architektūra:** grynas TypeScript branduolys (mokymas, generatorius, įvestis, žaidimo būsena, saugojimas) be React priklausomybių, o React ir SVG scena tik atvaizduoja būseną. Taip logiką galima testuoti be naršyklės.
- **Pirmas etapas:** visas vertikalus kelias nuo pirmo atidarymo iki išsaugoto ir tęsiamo progreso, jau su adaptyviu branduoliu ir testais.

## 2. Ką siūlau pakeisti promptą

### Pridėti

1. **Žaidėjų profiliai viename įrenginyje** (vardas + avataras). Adaptyvi statistika asmeninė, o vienu kompiuteriu dažnai naudojasi visa šeima. Progresas = profilis × išdėstymas. *(patvirtinta)*
2. **Pasirenkamas tikslinis tempas** vietoj vieno slenksčio: „Ramus“ (≈80 sim./min.), „Vidutinis“ (≈120), „Spartus“ (≈175, keybr numatytasis). Vaikui 175 sim./min. per daug, ir naujas klavišas niekada neatsirakintų.
3. **Ritmo metrika** apibrėžta skaičiumi: intervalų tarp teisingų paspaudimų variacijos koeficientas. Be jos apdovanojimas „už tolygų ritmą“ būtų neišmatuojamas.
4. **Išdėstymo neatitikimo aptikimas pagal `event.code` ir `event.key` porą.** Jei pasirinktas LT, o fizinis `Digit1` duoda `1` vietoj `ą`, po kelių tokių atvejų rodome vieną ramų patarimą. Tai patikimiau nei `navigator.keyboard.getLayoutMap()`, kuris veikia tik Chromium.
5. **Deterministinis atsitiktinumas (seed)** generatoriui, kad testai ir klaidų atkūrimas būtų stabilūs.
6. **Naršyklės (E2E) testai ir CI** nuo pirmo PR, kad „patikrinta“ reikštų tikrą automatinį patikrinimą.
7. **Neprisijungus veikiantis režimas (PWA)** vėlesniame etape: žaidimas be serverio, tad natūraliai gali veikti offline.

### Atimti arba atidėti iš v1

1. **Kelionės žemėlapis** → padaryta po v1 (6 etapas).
2. **Sakinių režimas** → padaryta po v1 (6 etapas).
3. **Skaičiai LT numeriniame išdėstyme** → padaryta po v1 (6 etapas), su AltGr paaiškinimu pirmoje skaičių pamokoje.
4. **Monstro išvaizdos variantai** → v1 tik 2–3 spalvų variantai, ne atskiri personažai.
5. **„Dead key“ ir IME** → v1 tik korektiškai ignoruojame kompozicijas (nelaikome klaida), mokymo nežadame.

### Pakeisti

1. **Atrakinimo kriterijus** sujungia keybr pasitikėjimo idėją (greitis prieš tikslą) su mūsų tikslumo slenksčiu ir stabilumu per kelias atkarpas (žr. 3 skyrių).
2. **Atkarpa matuojama blokelių skaičiumi**, apskaičiuotu iš žaidėjo tempo (≈45 s), o ne griežtu laiku. Taip lėtas žaidėjas nepertraukiamas vidury minties, o greitas negauna per trumpų atkarpų.
3. **Monstro tempas** nustatomas atkarpos pradžioje pagal žaidėjo naujausią medianinį tempą ir tik ribotai koreguojamas jos metu. Jokio „guminio“ prisitaikymo kiekvienam paspaudimui.

## 3. keybr principai ir mūsų sprendimai

Perskaityta iš keybr šaltinio (`packages/keybr-lesson`, `packages/keybr-result`). Kodo neperkeliame.

| Tema | keybr (dokumentuota kode) | Keyling (mūsų sprendimas) |
|---|---|---|
| Pradinis rinkinys | 6 dažniausios kalbos raidės | Atraminių klavišų poros pagal išdėstymą: F J → D K → S L → A ; → G H … |
| Klavišo greitis | Glotnintas „time to type“ kiekvienam klavišui | Tas pats principas: eksponentinis glotninimas (α konfigūruojamas) |
| Pasitikėjimas | `tikslinis laikas / glotnintas laikas`, ≥ 1 reiškia įvaldytą | Tas pats santykis, bet tikslas pagal pasirinktą tempą |
| Naujas klavišas | Kai visi įtraukti klavišai pasiekė pasitikėjimą ≥ 1 | Plius: ≥ 20 bandymų, ≥ 95 % naujausių pirmųjų bandymų tikslumas, išlaikyta ≥ 2 atkarpose |
| Fokusas | Vienas silpniausias klavišas | Svoriai 50 % silpniausi / 30 % nauji / 20 % įvaldyti, normalizuojama |
| Tekstas | Fonetinio modelio pseudožodžiai | Pradžioje simbolių sekos su rankų kaitaliojimu, vėliau bigramų pseudožodžiai ir tikri žodžiai iš žodyno |
| Klaidos | Klaidos skaičiuojamos į tikslumą | Tas pats; plius: klaidų serija didina pagalbą ir lėtina monstrą |
| Laikas | Laikas tarp paspaudimų | Tas pats; pauzės, paslėptas skirtukas ir intervalai > 3 s neįskaičiuojami į greitį |

Visi slenksčiai vienoje vietoje: `src/core/learning/config.ts`.

## 4. Architektūra

```
src/
  core/                 grynas TS, be React
    layouts/            išdėstymų tipai ir duomenys (us-qwerty, lt-numeric)
    languages/          pratimų kalbos: abėcėlė, žodynas (en, lt)
    input/              KeyboardEvent → normalizuotas įvesties įvykis
    learning/           klavišų statistika, įvaldymas, atrakinimas, config
    exercise/           pratimų generatorius (seeded RNG)
    game/               sesija, atkarpos, monstro tempas, laikrodis
    storage/            versijuotas localStorage, migracijos, eksportas/importas
  i18n/                 sąsajos kalbos (lt, en)
  scene/                SVG diorama, personažas, monstras, blokeliai
  ui/                   React ekranai: pradžia, nustatymai, žaidimas, rezultatai
tests/e2e/              Playwright
```

Trys nepriklausomi pasirinkimai: `uiLanguage`, `exerciseLanguage`, `layoutId`. Progresas raktuojamas `profileId + layoutId`, todėl sąsajos kalbos keitimas jo neliečia.

**Įvesties principas:** simbolį imame iš `KeyboardEvent.key` (ką sistema iš tikrųjų įvedė), fizinę vietą iš `KeyboardEvent.code` (pirštų vedimui ir išdėstymo neatitikimui). `event.repeat` ignoruojamas, `isComposing` ir `Dead` laikomi kompozicija, o ne klaida. Kiekvienas `keydown` apdorojamas vieną kartą; `input` įvykiai naudojami tik kompozicijos rezultatui. Įklijavimas blokuojamas.

**Laikas:** žaidimo laikrodis sustoja per pauzę ir paslėptą skirtuką; animacijos remiasi `dt`, ne kadrų skaičiumi. Įvestis apdorojama iškart, nelaukiant animacijų.

## 5. Etapai

Kiekvienas etapas yra atskiras PR su veikiančia versija.

1. **Vertikalus kelias.** Karkasas, CI, išdėstymai (US, LT numerinis), įvestis, statistika, generatorius, pirmo paleidimo nustatymai, pirštų paaiškinimas, F/J pamoka, scena su blokeliais ir monstru (mokymosi režimas), rezultatai, išsaugojimas, tęsimas. Testai.
2. **Adaptyvumas.** *(PR #2)* Pagalba mažėja pagal klavišo įvaldymą: nauji ir silpni klavišai rodomi su rankų schema, besimokomi tik klaviatūroje, įvaldyti paryškinami po 1,2 s dvejonės, ilgai stabilūs po 3 s; klaida pagalbą grąžina. Naujas klavišas pristatomas kortele prieš atkarpą. Pradžios ekrane ir tarp atkarpų rodoma, ko trūksta iki naujo klavišo. Gebėjimų patikrinimas: žingsniai po grupę, sustoja ties pirma nepatogia (≥ 90 % tikslumas, mediana ≤ 1,35 × tikslo), stabilumo nesuteikia. Pradinis aprašas: Silpnų klavišų svoriai, atrakinimas su paaiškinimu („Šiandien daugiau K…“), pagalbos mažinimas, gebėjimų patikrinimas patyrusiems.
2b. **Vizualinis šlifavimas ir BabyType pojūtis.** Tarpas mokomas nuo pirmos pamokos kartu su F ir J; klaidų juosta (10 klaidų, 6 teisingi iš eilės atima vieną; pilna juosta = monstras pasiveja, ne pralaimėjimas). Rankų schema po klaviatūra fiksuotoje vietoje, realistiškesnės rankos. Origami personažai su ėjimo, kvėpavimo, mirksėjimo ir uodegos animacijomis. Kiekviena atkarpa keliauja į naują vietovę (6 vietovės, sklandus perėjimas).
3. **Režimai ir kalbos.** *(PR #5)* Iššūkio režimas (pagavimas baigia atkarpą, progresas lieka) ir greitas režimo pasirinkimas pradžios ekrane. Nuo 6 raidžių grupelės virsta pseudožodžiais, sudarytais pagal pratimų kalbos raidžių poras ir pasvertais pagal silpnus klavišus; nuo 8 raidžių vis daugiau tikrų žodžių. Skyrybos ženklai (; , . /) žodžių stadijoje dedami žodžio gale. Didžiosios raidės mokomos kaip atskiras žingsnis „⇧“ po visų raidžių: pristatymo kortelė, dalis žodžių prasideda didžiąja, jų statistika skaičiuojama Shift žingsniui.
4. **Motyvacija.** *(PR #6)* 11 pasiekimų (pirmoji atkarpa, naujas klavišas, 100/1000/5000 teisingų simbolių, atraminė eilė, ≥ 95 % tikslumas, atkarpa be klaidų, 3 sesijos, iššūkis nepagautam, didžiosios raidės). Kiekvienas atrakina kosmetinį daiktą: 6 aksesuarai, 3 personažo spalvos, 2 monstro spalvos. Pasiekimai rodomi tarp atkarpų ir rezultatuose, daiktai užsidedami Spintoje (užrakinti rodo, kaip juos gauti). Nustatymas „Rodyti pasiekimus ir apdovanojimus“ viską paslepia, pasiekimai toliau skaičiuojami. Fonai atidėti, nes vietovės jau keičiasi kiekvieną atkarpą. Taisyklės: `src/core/rewards/rewards.ts`.
4b. **Statistika, greičio testas ir rekordai (pagal 10fastfingers).** *(PR #7)* 1 minutės testas iš 200 dažniausių žodžių (tarpas patvirtina žodį, Backspace taiso; WPM = teisingi paspaudimai / 5 per minutę), rezultatas su paspaudimais, tikslumu, teisingais ir klaidingais žodžiais, asmeniniu rekordu. Statistikos ekranas: rekordai ir dienų serija, greičio ir tikslumo grafikai pagal dienas, testų grafikas, klavišų tikslumo žemėlapis, silpniausi klavišai, sesijų ir testų istorija. Rekordų lentelė tarp šio įrenginio profilių pagal kalbą. Pasaulinei lentelei reikėtų serverio, todėl ji atidėta.
5. **Statistika ir šlifavimas.** *(PR #8, likusi dalis)* Klavišų žemėlapis ir sesijų istorija padaryti 4b etape; garsai, reduced motion, eksportas/importas jau buvo. PR #8: PWA (manifestas, ikonos, service worker, kuris po pirmo apsilankymo leidžia žaisti be interneto ir atsinaujina kitą kartą) ir profilių valdymas nustatymuose (vardas, avataras, trynimas su patvirtinimu).
6. **Auditas ir atidėtos funkcijos.** Audito pataisymai *(PR #9)*: amžiaus grupės pasirinkimas pradžioje (vaikas, paauglys, suaugęs) nustato tempą, sesijos trukmę ir teksto dydį; ramiausias tempas „gentle“; didelio teksto režimas; kontrastas pagal WCAG AA; dialogai su fokuso gaudymu ir apsauga nuo netyčinio paspaudimo; importo patvirtinimas; įspėjimas, kai nepavyksta išsaugoti. Kelionės žemėlapis: vingiuotas takas su stotelėmis kiekvienai klavišų grupei ir regionais (namų eilė, tolimesni klavišai, lietuviškos raidės, didžiosios, skaičiai), `src/core/journey`. Sakinių režimas: tikri sakiniai iš jau išmoktų klavišų, parenkami pagal silpnus klavišus, atsirakina, kai tinka bent 6 sakiniai, `src/core/exercise/sentences.ts`. Skaičiai: penkios paskutinės grupės (4 7, 5 6, 3 8, 2 9, 1 0), skaičiai pratimuose rašomi atskirais skaičiais, ne žodžių viduje; LT numeriniame išdėstyme renkami su AltGr.
7. **Stilius pagal amžių.** Nustatymas „Stilius“ (`look`), kurį pradžioje parenka amžiaus grupė ir kurį galima pakeisti nustatymuose. Žaismingas (jaunesniems vaikams): ryškesnė ir apvalesnė tema, personažai didesnėmis galvomis ir akimis, monstriukas be nagų ir dantų, jokio drebėjimo ar blyksnių, raminantys tekstai. Ryškus (vyresniems vaikams ir paaugliams): įprasta diorama, scena pulsuoja, kai monstras arti, ir sudreba, kai pagauna. Santūrus (suaugusiems): neutrali tema, prislopintų spalvų paprasti personažai, mažesnė scena, tempas ir klaidos rodomi tik kaip informacija.

## 6. Patikrinimas

- Vitest: visi 14 skyriaus testai iš prompto, plius išdėstymų duomenų vientisumas.
- Playwright Chromium (ir Firefox, jei aplinka leis): pagrindinis kelias, greitas spausdinimas, klaidų serija, pauzė, fokuso praradimas, kalbos keitimas, progresas po perkrovimo.
- Rezultatų ataskaitoje rašome tik tai, kas iš tikrųjų patikrinta.

## 7. Priimti sprendimai

- LT išdėstymas v1: LT numerinis (Windows „Lithuanian“, xkb `lt basic`). LST 1582 ir LT (US) vėliau, duomenų struktūra tam paruošta.
- Vizualinė kryptis: popierinė diorama.
- Profiliai: taip, paprasti (vardas + avataras) jau v1.
- Darbo eiga: PR kas etapą, Artūras peržiūri ir merge'ina; po merge automatiškai atnaujinamas GitHub Pages.
