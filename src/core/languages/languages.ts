import { SENTENCES_EN, SENTENCES_LT } from "./sentences";

/**
 * Exercise languages: which letters the language needs and a small list of
 * common real words. Words are only used when every letter is unlocked.
 */
export interface ExerciseLanguage {
  id: "en" | "lt";
  /** Lowercase letters of the alphabet. */
  letters: readonly string[];
  /** Common words, lowercase, most frequent first. */
  words: readonly string[];
  /** Short sentences for the sentence mode. */
  sentences: readonly string[];
}

export const en: ExerciseLanguage = {
  id: "en",
  sentences: SENTENCES_EN,
  letters: "abcdefghijklmnopqrstuvwxyz".split(""),
  words: (
    "the of and to in is it you that he was for on are as with his they at be this have from or one had by " +
    "but not what all were we when your can said there use an each which she do how their if will up other " +
    "about out many then them these so some her would make like him into time has look two more write go see " +
    "number no way could people my than first water been call who oil its now find long down day did get come " +
    "made may part over new sound take only little work know place year live me back give most very after thing " +
    "our just name good sentence man think say great where help through much before line right too mean old any " +
    "same tell boy follow came want show also around form three small set put end does another well large must " +
    "big even such because turn here why ask went men read need land different home us move try kind hand picture " +
    "again change off play spell air away animal house point page letter mother answer found study still learn " +
    "should world high every near add food between own below country plant last school father keep tree never " +
    "start city earth eye light thought head under story saw left few while along might close something seem next " +
    "hard open example begin life always those both paper together got group often run important until children " +
    "side feet car mile night walk white sea began grow took river four carry state once book hear stop without " +
    "second later miss idea enough eat face watch far really almost let above girl sometimes mountain cut young " +
    "talk soon list song being leave family fall flask salad glass fade lass sad dad ask jade desk lake"
  ).split(" "),
};

export const lt: ExerciseLanguage = {
  id: "lt",
  sentences: SENTENCES_LT,
  letters: "aąbcčdeęėfghiįyjklmnoprsštuųūvzž".split(""),
  words: (
    "ir kad yra su į tai jis ne bet kaip o iš už buvo jo apie tik jau dar kai mes jie aš labai per kur ji " +
    "taip gali būti kas metų metai dabar viskas laikas namai mama tėtis vaikas diena naktis rytas vakaras " +
    "saulė mėnulis žemė vanduo ugnis oras medis miškas upė jūra ežeras kalnas kelias gatvė miestas kaimas " +
    "mokykla knyga žodis raidė sakinys kalba draugas šuo katė paukštis žuvis gėlė obuolys duona pienas " +
    "sūris sriuba arbata kava stalas kėdė langas durys lova kambarys virtuvė sodas laukas dangus debesis " +
    "lietus sniegas vėjas žiema pavasaris vasara ruduo geras gera blogas didelis mažas naujas senas ilgas " +
    "trumpas šiltas šaltas greitai lėtai šiandien rytoj vakar visada niekada čia ten eiti bėgti skaityti " +
    "rašyti žaisti mokytis dirbti valgyti gerti miegoti matyti girdėti kalbėti dainuoti šokti juoktis " +
    "ačiū prašom labas sveikas taip ne vienas du trys keturi penki šeši septyni aštuoni devyni dešimt " +
    "ranka koja galva akis ausis nosis burna širdis pirštas klavišas žaidimas monstras kelionė " +
    "sala salas lapas lapai sakė dalis kada jau ką čia šis ši tas ta"
  ).split(" "),
};

export const LANGUAGES: readonly ExerciseLanguage[] = [en, lt];

export function getLanguage(id: string): ExerciseLanguage {
  const lang = LANGUAGES.find((l) => l.id === id);
  if (!lang) throw new Error(`Unknown exercise language: ${id}`);
  return lang;
}
