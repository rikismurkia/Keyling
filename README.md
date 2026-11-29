# Keyling

Naršyklinis spausdinimo dešimčia pirštų žaidimas: personažas keliauja pirmyn naikindamas raidžių blokelius, iš paskos seka origami monstras, o keybr principais paremtas adaptyvus mokymas po truputį įveda naujus klavišus.

![Žaidimo scena](docs/screenshots/game.png)

Planas ir etapai: [docs/PLAN.md](docs/PLAN.md).

## Paleidimas

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: logikos testai
npm run e2e        # Playwright: naršyklės testai (paleidžia build + preview)
npm run build      # produkcinė versija į dist/
```

Jei Playwright naršyklė įdiegta ne standartinėje vietoje, nurodykite ją: `PW_CHROMIUM_PATH=/kelias/iki/chrome npm run e2e`.

## Kas veikia (1 etapas)

- Pirmas atidarymas: sąsajos kalba, vardas ir personažas, pratimų kalba, išdėstymas, tikslinis tempas.
- Trumpas atraminės padėties paaiškinimas su klaviatūra ir rankų schema.
- F/J pamoka: blokelių naikinimas, monstras mokymosi arba ramiame režime, pauzė (Esc, fokuso praradimas, paslėptas skirtukas).
- Adaptyvus branduolys: klavišų statistika, silpnų klavišų svoriai, atrakinimas tik su pakankamais duomenimis ir stabiliu rezultatu.
- Atkarpos ir sesijos rezultatai, progresas localStorage, keli profiliai, JSON eksportas ir importas.
- Pagalbos mažinimas, naujo klavišo pristatymas, atrakinimo eigos paaiškinimas, gebėjimų patikrinimas patyrusiems (2 etapas).
- Tarpo klavišas nuo pirmos pamokos (F, J ir tarpas), klaidų juosta: pilna juosta reiškia, kad monstras pasiveja.
- Origami personažai su animacija (ėjimas, kvėpavimas, mirksėjimas, uodega), realistiška rankų schema po klaviatūra, kiekviena atkarpa nauja vietovė: pieva, ruduo, kopos, sniegas, pajūris, prieblanda.
- Išdėstymai: US QWERTY ir lietuvių numerinis (Windows „Lithuanian“, Linux xkb `lt`).

- 3 etapas: žodžių kelias (grupelės → pseudožodžiai pagal kalbos raidžių poras → vis daugiau tikrų LT/EN žodžių), skyryba žodžių gale, didžiosios raidės kaip atskirai mokomas „Shift“ žingsnis, trys režimai (mokymasis, ramus, iššūkis) su greitu pasirinkimu pradžios ekrane.
- 4 etapas: pasiekimai ir kosmetiniai apdovanojimai (aksesuarai, personažo ir monstro spalvos), Spinta, galimybė viską išjungti nustatymuose.
- 1 minutės greičio testas (WPM), statistika su grafikais ir klavišų žemėlapiu, sesijų istorija, rekordų lentelė tarp profilių.
- Įdiegiama kaip programėlė (PWA) ir veikia be interneto; profilio vardo, avataro keitimas ir trynimas nustatymuose.

## Kur kas konfigūruojama

| Ką keisti | Kur |
|---|---|
| Mokymo slenksčiai, mišinys 50/30/20, tempai | `src/core/learning/config.ts` |
| Pasiekimai, jų sąlygos ir daiktai | `src/core/rewards/rewards.ts` (`ACHIEVEMENTS`, `ITEMS`, `REWARD_RULES`) |
| Greičio testo trukmė ir žodžių kiekis | `src/core/speedtest/speedTest.ts` (`TEST_SECONDS`, `TEST_TOP_WORDS`) |
| Atkarpos ir sesijos trukmė | `src/core/game/session.ts` (`SEGMENT_SECONDS`, `SESSION_SECONDS`) |
| Monstro tempas | `src/core/game/monster.ts` |
| Pagalbos mažinimo uždelsimai | `src/core/learning/assist.ts` |
| Gebėjimų patikrinimo slenksčiai | `src/core/learning/placement.ts` (`PLACEMENT`) |
| Kada prasideda pseudožodžiai ir tikri žodžiai, skyrybos ženklai | `src/core/exercise/generator.ts` (`PSEUDO_FROM`, `WORDS_FROM`, `PUNCTUATION`) |
| Klaidų juostos talpa ir „atidirbimas“ | `src/core/game/mistakeMeter.ts` (`MISTAKE_METER`) |
| Vietovės ir jų spalvos | `src/scene/Backdrop.tsx` (`BIOMES`, `STYLES`) |

## Kaip pridėti

**Sąsajos kalbą:** `src/i18n/strings.ts` nukopijuok `en` lentelę, išversk ir įtrauk į `STRINGS`; pridėk kodą prie `UiLanguage` (`src/core/storage/model.ts`). Testas patikrins, kad netrūksta raktų ir vietos žymų.

**Pratimų kalbą:** `src/core/languages/languages.ts` aprašyk abėcėlę ir žodžių sąrašą (tik tos kalbos raidės), įtrauk į `LANGUAGES` ir `ExerciseLanguageId`.

**Klaviatūros išdėstymą:** `src/core/layouts/layouts.ts` aprašyk simbolius kiekvienam fiziniam klavišui (`base`, `shift`, `altgr`, `altgrShift`), mokymo tvarką ir šaltinį, pagal kurį patikrinai. Kol duomenys nepatikrinti, laikyk `status: "draft"`: tokie išdėstymai žaidėjams nerodomi.

## Žinomi ribojimai

- Skaičiai lietuviškame numeriniame išdėstyme renkami per AltGr; jų pamokos dar nėra.
- „Dead key“ ir IME kompozicijos neskaitomos klaida, bet jų mokymo nėra.
- Naršyklė negali patikimai nustatyti sistemos išdėstymo; žaidimas tik pasiūlo patikrinti nustatymus, jei klavišai nuolat duoda kitus simbolius.
- Automatiškai patikrinta tik Chromium.
