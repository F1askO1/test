import { exportGpx } from "./gpx-export";
import { useSkiData } from "./ski/useSkiData";
import { useAnalysis } from "./useAnalysis";
import { LiftCard } from "./ski/LiftCard";
import { NativeRecorderPanel } from "./ski/NativeRecorderPanel";
import { matchLift, matchPiste, type SkiLine } from "../../shared/ski";
import { aggregate } from "./metrics";
import { periodActivities } from "./activity-data";
declare const __SLOPEMATE_BUILD__: string;
import React, {
  useEffect,
  useMemo,
  useState,
  useRef,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Map as MapIcon,
  ChartNoAxesCombined,
  UserRound,
  ArrowUpRight,
  ArrowDownRight,
  Upload,
  ChevronRight,
  Trash2,
  LocateFixed,
  ChevronLeft,
  AlertTriangle,
  WifiOff,
  ListOrdered,
} from "lucide-react";
import {
  api,
  tg,
  km,
  speed,
  duration,
  date,
  type Me,
  type Session,
} from "./api";
const LazyMap = lazy(() => import("./Map"));
function TrackMap(props: React.ComponentProps<typeof LazyMap>) {
  return (
    <Suspense
      fallback={
        <div className="map-loading" role="status">
          Загружаем карту…
        </div>
      }
    >
      <LazyMap {...props} />
    </Suspense>
  );
}
import { RiderMark, Splash, LoadingScreen } from "./components/Brand";
import {
  type HistoryState,
  ScreenHeader,
  MetricStrip,
  ElevationChart,
  RidePanel,
  ProgressScreen,
  HistoryScreen,
  ProfileScreen,
  ResortScreen,
  Achievements,
  WeatherScreen,
  ResortSearch,
} from "./components/Concept";
import { Home } from "./screens/Home";
import { Metrics, Empty, MapLegend, ProfileForm } from "./components/UI";
import { useRecorder } from "./useRecorder";
import { type Point } from "../../shared/track";
import { demoNames } from "../../shared/demo";
import "./style.css";
import "./concept.css";
const tabs = [
  { id: "home", label: "Главная", Icon: House },
  { id: "history", label: "Записи", Icon: ListOrdered },
  { id: "progress", label: "Прогресс", Icon: ChartNoAxesCombined },
  { id: "map", label: "Карта", Icon: MapIcon },
  { id: "profile", label: "Профиль", Icon: UserRound },
];
function App() {
  const [me, setMe] = useState<Me | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  const [showSplash, setShowSplash] = useState(true);
  const [splashDismissed, setSplashDismissed] = useState(false);
  useEffect(() => {
    if (!me) return;
    const timer = setTimeout(() => setSplashDismissed(true), 180);
    return () => clearTimeout(timer);
  }, [me]);
  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 1200);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    tg?.ready();
    tg?.expand();
    tg?.setHeaderColor?.("#0B1520");
    tg?.setBackgroundColor?.("#0B1520");
    const safe = () => {
      document.documentElement.style.setProperty(
        "--tg-top",
        `${(tg?.safeAreaInset?.top ?? 0) + (tg?.contentSafeAreaInset?.top ?? 0)}px`,
      );
      document.documentElement.style.setProperty(
        "--tg-bottom",
        `${Math.max(tg?.safeAreaInset?.bottom ?? 0, tg?.contentSafeAreaInset?.bottom ?? 0)}px`,
      );
    };
    safe();
    tg?.onEvent?.("safeAreaChanged", safe);
    tg?.onEvent?.("contentSafeAreaChanged", safe);
    api<Me>("/me")
      .then(setMe)
      .catch((e) => setError(e.message));
    return () => {
      tg?.offEvent?.("safeAreaChanged", safe);
      tg?.offEvent?.("contentSafeAreaChanged", safe);
    };
  }, [attempt]);
  if (!me && !error) return showSplash ? <Splash /> : <LoadingScreen />;
  if (!me)
    return (
      <main className="gate">
        <RiderMark />
        <h1>SlopeMate</h1>
        <p>{error || "Готовим твою следующую линию…"}</p>
        {error && (
          <button
            className="primary"
            onClick={() => {
              setError("");
              setAttempt(attempt + 1);
            }}
          >
            Повторить
          </button>
        )}
      </main>
    );
  return (
    <>
      <Workspace me={me} setMe={setMe} />
      {showSplash && !splashDismissed && <Splash exiting />}
    </>
  );
}
const EMPTY_POINTS: Point[] = [];
const EMPTY_LINES: SkiLine[] = [];
function Workspace({ me, setMe }: { me: Me; setMe: (m: Me) => void }) {
  const [tab, setTab] = useState("home"),
    [sessions, setSessions] = useState<Session[]>([]),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<Session | null>(null),
    [run, setRun] = useState<number | undefined>(),
    [online, setOnline] = useState(navigator.onLine),
    [resort, setResort] = useState(me.profile.resort),
    [rideTrip, setRideTrip] = useState(""),
    [importDemo, setImportDemo] = useState(false);
  const [aux, setAux] = useState("");
  const historyMemory = useRef<HistoryState | null>(null);
  const [expandedMap, setExpandedMap] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const stored: unknown = JSON.parse(
        localStorage.getItem(`slopemate:favorites:${me.user.id}`) || "[]",
      );
      return Array.isArray(stored)
        ? stored.filter((v): v is string => typeof v === "string")
        : [];
    } catch {
      return [];
    }
  });
  const toggleFavorite = (id: string) => {
    const next = favoriteIds.includes(id)
      ? favoriteIds.filter((x) => x !== id)
      : [...favoriteIds, id];
    setFavoriteIds(next);
    try {
      localStorage.setItem(
        `slopemate:favorites:${me.user.id}`,
        JSON.stringify(next),
      );
    } catch {
      setError("Не удалось сохранить избранное на устройстве");
    }
  };
  const rec = useRecorder(me.user.id);
  const ski = useSkiData();
  const current = useAnalysis(
    rec.draft?.points ?? EMPTY_POINTS,
    ski.bundle?.lines ?? EMPTY_LINES,
    ski.bundle?.areas,
  );
  const liftMatch = useMemo(
    () =>
      matchLift((rec.draft?.points ?? []).slice(-40), ski.bundle?.lines ?? []),
    [rec.draft, ski.bundle],
  );
  const pisteMatch = useMemo(
    () =>
      matchPiste((rec.draft?.points ?? []).slice(-5), ski.bundle?.lines ?? []),
    [rec.draft, ski.bundle],
  );
  const hasFreshFix =
    rec.active &&
    Boolean(current.points.length) &&
    rec.now - current.points.at(-1)!.t < 20000;

  const reload = async () => {
    const data = await api<Session[]>("/sessions");
    setSessions(data);
    setLoaded(true);
  };
  useEffect(() => {
    reload().catch((e) => setError(e.message));
    const change = () => setOnline(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, []);
  useEffect(() => {
    const back = () => {
      if (expandedMap) {
        setExpandedMap(false);
        return;
      }
      if (aux) {
        setAux(aux === "weather" ? "resort" : "");
        return;
      }
      if (tab === "ride") {
        setTab("home");
        return;
      }
      setSelected(null);
      setRun(undefined);
    };
    if (selected || aux || tab === "ride" || expandedMap) {
      tg?.BackButton?.show();
      tg?.BackButton?.onClick(back);
    } else tg?.BackButton?.hide();
    return () => tg?.BackButton?.offClick(back);
  }, [selected, aux, tab, expandedMap]);
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const go = (id: string) => {
    setTab(id);
    setExpandedMap(false);
    setAux("");
    setSelected(null);
    setRun(undefined);
    tg?.HapticFeedback?.impactOccurred("light");
    window.scrollTo({ top: 0 });
  };
  const details = async (id: string) =>
    act(async () => {
      setSelected(await api<Session>(`/sessions/${id}`));
      setRun(undefined);
    });
  const real = sessions.filter((s) => s.source !== "demo");
  const summary = aggregate(periodActivities(real, "season"));
  const latest = real[0];
  const save = () =>
    act(async () => {
      if (!rec.draft) return;
      rec.pause();
      const result = await api<Session>("/sessions", {
        method: "POST",
        body: JSON.stringify({
          ...rec.draft,
          skiResortId: ski.id || undefined,
        }),
      });
      rec.clear();
      await reload();
      setSelected(result);
      setTab("history");
    });
  const importFile = (file: File) =>
    act(async () => {
      if (file.size > 5 * 1024 * 1024) throw new Error("Файл больше 5 МБ");
      const form = new FormData();
      form.set("file", file);
      const digest = await crypto.subtle.digest(
        "SHA-256",
        await importKeyBytes(file, me.user.id, importDemo),
      );
      const hex = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      )
        .join("")
        .slice(0, 32);
      const stableId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
      form.set("id", stableId);
      form.set("resort", resort);
      form.set("trip", rideTrip);
      form.set("demo", String(importDemo));
      const s = await api<Session>("/import", { method: "POST", body: form });
      await reload();
      setTab("history");
      setSelected(s);
    });
  return (
    <div className={`shell app-enter page-${selected ? "details" : tab}`}>
      {!online && (
        <div className="alert">
          <WifiOff size={18} /> Нет интернета. GPS сохраняется локально;
          синхронизация — после восстановления связи.
        </div>
      )}
      {error && (
        <div role="alert" className="alert error">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Закрыть ошибку">
            ×
          </button>
        </div>
      )}
      {rec.active && rec.draft && tab !== "ride" && (
        <button className="draft-strip" onClick={() => go("ride")}>
          <span className="live-dot" />
          {rec.active ? "Идёт запись" : "Есть незавершённая запись"} ·{" "}
          {rec.draft.points.length} точек <ChevronRight size={16} />
        </button>
      )}
      <main>
        {aux ? (
          <>
            {aux === "settings" && (
              <>
                <ScreenHeader title="Настройки" back={() => setAux("")} />
                <ProfileForm
                  profile={me.profile}
                  busy={busy}
                  onSave={(p) =>
                    act(async () => {
                      await api("/profile", {
                        method: "PUT",
                        body: JSON.stringify(p),
                      });
                      setMe({ ...me, profile: p });
                    })
                  }
                />
                <NativeRecorderPanel />
                <section className="privacy">
                  <LocateFixed />
                  <p>
                    GPS-треки приватны. Настройки профиля сохраняются на
                    сервере.
                  </p>
                </section>
              </>
            )}
            {aux === "achievements" && (
              <Achievements sessions={real} onBack={() => setAux("")} />
            )}
            {aux === "weather" && (
              <WeatherScreen ski={ski} onBack={() => setAux("resort")} />
            )}
            {aux === "resort" && (
              <ResortScreen
                ski={ski}
                onBack={() => setAux("")}
                onMap={() => go("map")}
                onWeather={() => setAux("weather")}
                onSearch={() => setAux("search")}
              />
            )}
            {(aux === "search" || aux === "favorites") && (
              <>
                <ResortSearch
                  ski={ski}
                  onBack={() => setAux("")}
                  onSelect={() => setAux("resort")}
                  favorites={aux === "favorites" ? favoriteIds : undefined}
                  selectedFavoriteIds={favoriteIds}
                  onFavorite={toggleFavorite}
                />
                {aux === "favorites" && (
                  <button className="primary" onClick={() => setAux("search")}>
                    Добавить из каталога
                  </button>
                )}
              </>
            )}
            {aux === "about" && (
              <>
                <ScreenHeader title="О приложении" back={() => setAux("")} />
                <section className="concept-card">
                  <h2>SlopeMate</h2>
                  <p>
                    GPS-трекер катания. Карты © OpenStreetMap contributors.
                    Запись в Telegram WebView доступна при активном приложении.
                    Треки и анализ не подтверждают безопасность маршрута.
                  </p>
                  <p className="fine">Сборка {__SLOPEMATE_BUILD__}</p>
                </section>
              </>
            )}
          </>
        ) : selected ? (
          <>
            <ScreenHeader
              title={selected.resort || "Запись"}
              back={() => {
                setSelected(null);
                setRun(undefined);
              }}
            >
              <small>
                {date(selected.started_at)} ·{" "}
                {new Date(selected.started_at).toLocaleTimeString("ru", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                –
                {new Date(
                  selected.analysis.points.at(-1)?.t ?? selected.started_at,
                ).toLocaleTimeString("ru", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
            </ScreenHeader>
            <small className="source-badge">
              {selected.source === "demo"
                ? "ДЕМО · СИНТЕТИЧЕСКИЙ ТРЕК"
                : selected.source === "gpx"
                  ? "ИМПОРТ GPX"
                  : selected.source === "native"
                    ? "IOS-РЕКОРДЕР"
                    : "GPS-ЗАПИСЬ"}
            </small>
            <div className={`detail-map ${expandedMap ? "expanded" : ""}`}>
              <button
                className="detail-expand"
                aria-label={expandedMap ? "Свернуть карту" : "Развернуть карту"}
                onClick={() => setExpandedMap(!expandedMap)}
              >
                {expandedMap ? "×" : "⤢"}
              </button>
              <TrackMap
                points={selected.analysis.points}
                analysis={selected.analysis}
                ski={ski}
                run={
                  run === undefined ? undefined : selected.analysis.runs[run]
                }
              />
            </div>
            <MetricStrip
              values={[
                {
                  value: `${km(selected.analysis.distance)} км`,
                  label: "Дистанция",
                },
                {
                  value:
                    selected.analysis.drop == null
                      ? "—"
                      : `${Math.round(selected.analysis.drop)} м`,
                  label: "Вертикальный спуск",
                },
                {
                  value: String(selected.analysis.runs.length),
                  label: "Спусков",
                },
              ]}
            />
            <MetricStrip
              values={[
                {
                  value: `${speed(selected.analysis.avgSpeed)} км/ч`,
                  label: "Ср. скорость",
                },
                {
                  value: `${speed(selected.analysis.maxSpeed)} км/ч`,
                  label: "Макс. скорость",
                },
              ]}
            />
            <section className="concept-card">
              <h2>Профиль высоты</h2>
              <ElevationChart points={selected.analysis.points} />
              <p className="fine">
                Подтверждённый сброс:{" "}
                {selected.analysis.drop == null
                  ? "нет точных высот"
                  : `${Math.round(selected.analysis.drop)} м`}
              </p>
            </section>
            <button
              className="text-button"
              onClick={() => downloadGPX(selected)}
            >
              Экспортировать GPX
            </button>
            <details className="analysis-details">
              <summary>Спуски и подробная аналитика</summary>
              <MapLegend />
              <Metrics a={selected.analysis} />
              {selected.analysis.terrain && (
                <section className="section" aria-label="Трассы и фрирайд">
                  <h2>Трассы и фрирайд</h2>
                  <p>
                    По известным трассам:{" "}
                    {(selected.analysis.terrain.pisteDistance / 1000).toFixed(
                      2,
                    )}{" "}
                    км
                  </p>
                  <p>
                    Вероятный фрирайд:{" "}
                    {(
                      selected.analysis.terrain.offPisteDistance / 1000
                    ).toFixed(2)}{" "}
                    км ·{" "}
                    {Math.round(selected.analysis.terrain.offPisteSeconds / 60)}{" "}
                    мин · {selected.analysis.terrain.offPisteCount} участков
                  </p>
                  <p>
                    Не определено:{" "}
                    {Math.round(selected.analysis.terrain.unknownShare * 100)}%
                    дистанции.
                  </p>
                  <p className="fine">
                    {selected.analysis.terrain.mapCoverage === "none"
                      ? "Для этой записи нет сохранённой привязки к карте."
                      : "Карта неполная: вне известных трасс не означает доказанный фрирайд."}{" "}
                    Пурпурные точки — вероятный фрирайд, серый штрих — не
                    определено, фиолетовая линия — личный трек. Это аналитика
                    движения, не рекомендация маршрута и не оценка безопасности.
                  </p>
                </section>
              )}
              <p className="fine">
                Анализ: GPS Engine {selected.analysis.engineVersion ?? 1}.{" "}
                {selected.analysis.altitudeQuality === "inferred"
                  ? "Направление по высоте предварительное; точный перепад неизвестен."
                  : ""}
              </p>
              {!!selected.analysis.pisteMatches?.length && (
                <section>
                  <h2>Предположительно распознанные трассы</h2>
                  {selected.analysis.pisteMatches.map((p) => (
                    <p key={p.id}>
                      {p.name} · {Math.round(p.distance)} м · вероятная
                      привязка, не полное прохождение
                    </p>
                  ))}
                </section>
              )}
              <p className="fine">
                {selected.analysis.rejected} точек отфильтровано ·{" "}
                {selected.analysis.gaps} разрывов. Цвета трасс обозначают
                сложность OSM; личный GPS-трек отображается отдельно.
              </p>
              <section className="section">
                <div className="section-title">
                  <h2>Спуски</h2>
                  <span>{selected.analysis.runs.length}</span>
                </div>
                {!selected.analysis.runs.length ? (
                  <Empty
                    text="Спуски не определены"
                    detail="Для надёжной классификации нужны точные высоты. Маршрут и дистанция доступны независимо от этого."
                  />
                ) : (
                  <>
                    <button className="chip" onClick={() => setRun(undefined)}>
                      Весь маршрут
                    </button>
                    {selected.analysis.runs.map((r, i) => (
                      <button
                        key={i}
                        className={`session-row ${run === i ? "chosen" : ""}`}
                        onClick={() => setRun(i)}
                      >
                        <span className="row-icon">
                          <ArrowDownRight />
                        </span>
                        <span>
                          <strong>Спуск {i + 1}</strong>
                          <small>
                            {km(r.distance)} км · {duration(r.seconds)}
                          </small>
                        </span>
                        <span>
                          {r.drop == null ? "—" : Math.round(r.drop) + " м"}
                        </span>
                      </button>
                    ))}
                  </>
                )}
              </section>
            </details>
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Удалить запись и все её GPS-точки? Это действие нельзя отменить.",
                  )
                )
                  act(async () => {
                    await api(`/sessions/${selected.id}`, { method: "DELETE" });
                    setSelected(null);
                    await reload();
                  });
              }}
            >
              <Trash2 size={17} /> Удалить запись
            </button>
          </>
        ) : (
          <>
            {tab === "home" && (
              <Home
                summary={summary}
                latest={latest}
                hasDraft={Boolean(rec.draft)}
                onRide={() => go("ride")}
                onResort={() => setAux(ski.id ? "resort" : "search")}
                onSettings={() => setAux("settings")}
                resort={ski.bundle?.resort.name || ""}
                onDetails={details}
              />
            )}
            {tab === "ride" && (
              <>
                <button
                  className="ride-back text-button"
                  onClick={() => go("home")}
                >
                  <ChevronLeft size={18} />
                  Главная
                </button>
                <RidePanel
                  rec={rec}
                  analysis={current}
                  onStart={() => rec.start(resort, rideTrip)}
                  onSave={save}
                  onMap={() => go("map")}
                  busy={busy}
                  liveFix={
                    hasFreshFix &&
                    (current.points.at(-1)?.accuracy ?? Infinity) <= 30
                  }
                />
                <details className="ride-tools">
                  <summary>Параметры, импорт GPX и демо</summary>
                  <TrackMap
                    points={rec.draft?.points ?? EMPTY_POINTS}
                    analysis={current}
                    live={rec.active}
                    ski={ski}
                  />
                  <LiftCard
                    match={rec.active && hasFreshFix ? liftMatch : null}
                  />
                  {pisteMatch && rec.active && (
                    <p className="fine">
                      Предположительно трасса: {pisteMatch.name}
                    </p>
                  )}
                  <div className="record-card">
                    <details className="record-options">
                      <summary>Параметры записи</summary>
                      <button
                        className="text-button"
                        onClick={() => go("profile")}
                      >
                        Запись с заблокированным экраном: iOS-рекордер
                      </button>
                      {!rec.draft && (
                        <div className="form-grid">
                          <label>
                            Курорт (необязательно)
                            <input
                              maxLength={100}
                              value={resort}
                              onChange={(e) => setResort(e.target.value)}
                              placeholder="Например, Роза Хутор"
                            />
                          </label>
                          <label>
                            Поездка (для группировки)
                            <input
                              maxLength={100}
                              value={rideTrip}
                              onChange={(e) => setRideTrip(e.target.value)}
                              placeholder="Например, Кавказ · январь"
                            />
                          </label>
                        </div>
                      )}
                      {!rec.active && (
                        <label className="provider-label">
                          Источник координат
                          <select
                            value={rec.provider}
                            onChange={(e) =>
                              rec.setProvider(
                                e.target.value as "browser" | "telegram",
                              )
                            }
                          >
                            <option value="browser">
                              GPS браузера · watchPosition
                            </option>
                            <option value="telegram">
                              Telegram LocationManager · опрос 5 с
                            </option>
                          </select>
                        </label>
                      )}
                    </details>
                    {rec.draft && (
                      <button
                        className="text-button"
                        onClick={() => {
                          if (
                            window.confirm(
                              "Удалить незавершённый трек с устройства?",
                            )
                          )
                            rec.clear();
                        }}
                      >
                        Сбросить запись
                      </button>
                    )}
                    <p className="fine">
                      Нажимая «Начать», вы разрешаете запись своей геолокации.
                      Трек приватный. При сбое сети завершённую запись можно
                      отправить повторно.
                    </p>
                  </div>
                  <section className="section">
                    <h2>Своя линия из GPX</h2>
                    <p className="muted">
                      До 5 МБ и 40 000 точек. Координаты и время с часовым
                      поясом обязательны. Обычный импорт входит в личную
                      статистику.
                    </p>
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={importDemo}
                        onChange={(e) => setImportDemo(e.target.checked)}
                      />{" "}
                      Учебный GPX — сохранить как демо, без личных рекордов
                    </label>
                    <label
                      className={`upload-button ${busy ? "disabled" : ""}`}
                    >
                      <Upload size={19} /> Импортировать GPX
                      <input
                        aria-label="Импортировать GPX"
                        type="file"
                        accept=".gpx,application/gpx+xml,application/xml,text/xml"
                        disabled={busy}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) importFile(f);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </section>
                  <section id="demo" className="section">
                    <div className="section-title">
                      <h2>Исследуй без гор</h2>
                      <span className="badge">ДЕМО</span>
                    </div>
                    <p className="muted">
                      Синтетические маршруты для проверки. Не входят в реальные
                      рекорды. Каждый запуск создаёт отдельную демо-запись.
                    </p>
                    {demoNames.map((name, i) => (
                      <button
                        className="session-row"
                        key={name}
                        disabled={busy}
                        onClick={() =>
                          act(async () => {
                            const s = await api<Session>("/demo", {
                              method: "POST",
                              body: JSON.stringify({ index: i }),
                            });
                            await reload();
                            setSelected(s);
                            setTab("history");
                          })
                        }
                      >
                        <span className="demo-number">0{i + 1}</span>
                        <span>
                          <strong>{name.split(" · ")[0]}</strong>
                          <small>Учебный трек · 15 минут</small>
                        </span>
                        <ArrowUpRight size={20} />
                      </button>
                    ))}
                  </section>
                </details>
              </>
            )}
            {tab === "map" && (
              <TrackMap
                points={rec.draft?.points ?? EMPTY_POINTS}
                analysis={current}
                live={rec.active}
                ski={ski}
                large
              />
            )}
            {tab === "history" && (
              <HistoryScreen
                memory={historyMemory}
                sessions={sessions}
                loaded={loaded}
                onDetails={details}
                onRide={() => go("ride")}
              />
            )}
            {tab === "progress" && (
              <ProgressScreen
                sessions={real}
                onRide={() => go("ride")}
                onDetails={details}
              />
            )}
            {tab === "profile" && (
              <ProfileScreen
                me={me}
                summary={summary}
                onOpen={(screen) =>
                  screen === "progress" ? go("progress") : setAux(screen)
                }
              />
            )}
          </>
        )}
      </main>
      {busy && (
        <div className="busy" role="status">
          Сохраняем линию…
        </div>
      )}
      {tab !== "ride" && (
        <nav className="bottom-nav" aria-label="Основная навигация">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              aria-current={tab === id ? "page" : undefined}
              className={tab === id ? "active" : ""}
              onClick={() => go(id)}
            >
              <Icon size={21} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
function downloadGPX(session: Session) {
  const blob = new Blob(
    [exportGpx(session.analysis.points, session.resort || "SlopeMate")],
    { type: "application/gpx+xml" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `slopemate-${session.id}.gpx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function importKeyBytes(file: File, userId: number, demo: boolean) {
  const prefix = new TextEncoder().encode(`${userId}:${demo}:`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const combined = new Uint8Array(prefix.length + bytes.length);
  combined.set(prefix);
  combined.set(bytes, prefix.length);
  return combined;
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
