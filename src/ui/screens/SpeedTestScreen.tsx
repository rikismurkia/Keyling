import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRng, randomSeed } from "../../core/exercise/rng";
import { getLanguage } from "../../core/languages/languages";
import { makeTestWords, SpeedTest, TEST_TOP_WORDS, type SpeedTestRecord } from "../../core/speedtest/speedTest";
import { leaderboard, personalRank } from "../../core/stats/stats";
import type { Profile } from "../../core/storage/model";
import { formatPercent, type Translator } from "../../i18n/strings";
import { getState, updateProfile } from "../store";

export function SpeedTestScreen({ profile, t, onDone }: { profile: Profile; t: Translator; onDone: () => void }) {
  const lang = profile.settings.exerciseLanguage;
  const [run, setRun] = useState(0);
  const test = useMemo(() => new SpeedTest(makeTestWords(getLanguage(lang).words, createRng(randomSeed()))), [lang, run]);
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);
  const [record, setRecord] = useState<SpeedTestRecord | null>(null);
  const [prevBest, setPrevBest] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);

  const finish = () => {
    const r = test.record({ language: lang, layoutId: profile.settings.layoutId });
    const before = profile.speedTests.filter((x) => x.language === lang);
    setPrevBest(before.length ? Math.max(...before.map((x) => x.wpm)) : null);
    updateProfile(profile.id, (p) => ({ ...p, speedTests: [...p.speedTests, r].slice(-300) }));
    setRecord(r);
  };

  // The clock: ends the test exactly at 60 s even without typing.
  useEffect(() => {
    if (record) return;
    const id = window.setInterval(() => {
      if (test.tick(performance.now())) finish();
      rerender();
    }, 200);
    return () => window.clearInterval(id);
  }, [test, record]);

  // Keep the current word on the first visible line.
  useLayoutEffect(() => {
    const box = boxRef.current;
    const cur = currentRef.current;
    if (box && cur) box.scrollTop = cur.offsetTop - (box.firstElementChild as HTMLElement).offsetTop;
  });

  const restart = () => {
    setRecord(null);
    setValue("");
    setRun((n) => n + 1);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const onChange = (next: string) => {
    if (test.done) return;
    const now = performance.now();
    if (next.length < value.length && value.startsWith(next)) {
      for (let i = next.length; i < value.length; i++) test.backspace();
    } else if (next.startsWith(value)) {
      for (const c of [...next.slice(value.length).normalize("NFC")]) test.input(c, now);
    } else {
      // Replaced text (autocorrect, selection): rebuild the current word.
      for (let i = 0; i < [...value].length; i++) test.backspace();
      for (const c of [...next.normalize("NFC")]) test.input(c, now);
    }
    setValue(test.typed);
    if (test.done && !record) finish();
    rerender();
  };

  const secs = Math.ceil(test.remainingMs(performance.now()) / 1000);
  const ui = profile.settings.uiLanguage;
  const visibleUntil = Math.min(test.words.length, test.index + 60);

  return (
    <main className="kl-page">
      <section className="kl-card kl-card-wide kl-speedtest" aria-labelledby="st-title">
        <h1 id="st-title">{t("speedTestTitle")}</h1>
        <p className="kl-muted">
          {t("speedTestHint", { n: TEST_TOP_WORDS })} {t("speedTestLanguage", { lang: t(`lang_${lang}` as never) })}
        </p>
        {!record && (
          <>
            <div className="kl-st-words" ref={boxRef} data-testid="st-words" aria-hidden="true">
              {test.words.slice(0, visibleUntil).map((w, i) => {
                const r = test.results[i];
                const cls = r ? (r.correct ? "is-ok" : "is-bad") : i === test.index ? `is-current ${test.onTrack ? "" : "is-wrong"}` : "";
                return (
                  <span key={i} ref={i === test.index ? currentRef : undefined} className={cls}>
                    {w}
                  </span>
                );
              })}
            </div>
            <div className="kl-st-bar">
              <input
                ref={inputRef}
                className={`kl-input kl-st-input ${test.onTrack ? "" : "is-wrong"}`}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onPaste={(e) => e.preventDefault()}
                onDrop={(e) => e.preventDefault()}
                aria-label={t("speedTestInput")}
                placeholder={test.startedAt === null ? t("speedTestInput") : ""}
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-testid="st-input"
              />
              <span className="kl-st-timer" role="timer" aria-label={t("speedTestTime")} data-testid="st-timer">
                {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
              </span>
              <button className="kl-btn" onClick={restart}>{t("speedTestRestart")}</button>
            </div>
          </>
        )}
        {record && <TestResult record={record} prevBest={prevBest} profile={profile} t={t} ui={ui} />}
        <div className="kl-card-actions">
          {record && <button className="kl-btn kl-btn-primary" onClick={restart} autoFocus>{t("speedTestRestart")}</button>}
          <button className="kl-btn" onClick={onDone}>{t("back")}</button>
        </div>
      </section>
    </main>
  );
}

function TestResult({ record, prevBest, profile, t, ui }: { record: SpeedTestRecord; prevBest: number | null; profile: Profile; t: Translator; ui: string }) {
  const fresh = getState().profiles.find((p) => p.id === profile.id) ?? profile;
  const board = leaderboard(getState().profiles, record.language, 100);
  const place = board.findIndex((r) => r.profileId === profile.id && r.test.at === record.at);
  const mine = personalRank(fresh.speedTests, fresh.speedTests.find((x) => x.at === record.at) ?? record);
  return (
    <div className="kl-st-result" data-testid="st-result" role="status">
      <h2>{t("speedTestResult")}</h2>
      <div className="kl-st-wpm">
        <strong data-testid="st-wpm">{record.wpm}</strong>
        <span>{t("wpm")} · {t("wpmLong")}</span>
      </div>
      {prevBest !== null && record.wpm > prevBest && <p className="kl-st-best">{t("newBest")}</p>}
      <dl className="kl-st-grid">
        <div><dt>{t("keystrokes")}</dt><dd>{t("keystrokesValue", { ok: record.keysCorrect, bad: record.keysWrong })}</dd></div>
        <div><dt>{t("accuracy")}</dt><dd>{formatPercent(record.accuracy, ui)}</dd></div>
        <div><dt>{t("correctWords")}</dt><dd className="is-ok">{record.wordsCorrect}</dd></div>
        <div><dt>{t("wrongWords")}</dt><dd className="is-bad">{record.wordsWrong}</dd></div>
        <div><dt>{t("cpmUnit")}</dt><dd>{record.cpm}</dd></div>
      </dl>
      <p className="kl-muted">
        {prevBest !== null && record.wpm <= prevBest && <>{t("previousBest", { wpm: prevBest })} · </>}
        {t("personalRank", mine)}
        {place >= 0 && <> · {t("boardPlace", { rank: place + 1 })}</>}
      </p>
    </div>
  );
}
