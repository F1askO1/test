import React, { useEffect, useRef, useState } from "react";
import {
  Mountain,
  Play,
  Pause,
  Square,
  Map as MapIcon,
  ChevronRight,
  ChevronLeft,
  Settings,
  SlidersHorizontal,
  Route,
  ArrowDownUp,
  TrendingUp,
  Trophy,
  Heart,
  Info,
  LockKeyhole,
  CloudSnow,
  LocateFixed,
  Gauge,
} from "lucide-react";
import { type Session, type Me, km, speed, date } from "../api";
import { aggregate, localDay } from "../metrics";
import { Avatar, Empty, SessionRow } from "./UI";
import type { Point, Analysis } from "../../../shared/track";
import type { SkiData } from "../ski/useSkiData";
import { namedRoutes } from "../../../shared/named-routes";
import type { useRecorder } from "../useRecorder";
import {
  seasonBounds,
  periodActivities,
  dailyActivity,
  includesTerrain,
} from "../activity-data";
export { seasonBounds } from "../activity-data";
function FilterOverlay({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const list = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          'button,input,select,[tabindex="0"]',
        ) ?? [],
      );
    list()[0]?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key === "Tab") {
        const all = list(),
          first = all[0],
          last = all.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, []);
  return (
    <div ref={ref} className="concept-sheet-backdrop">
      {children}
    </div>
  );
}
export function ScreenHeader({
  title,
  back,
  action,
  children,
}: {
  title: string;
  back?: () => void;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="screen-header">
      <span>
        {back && (
          <button className="icon-button" aria-label="Назад" onClick={back}>
            <ChevronLeft />
          </button>
        )}
      </span>
      <div>
        <h1>{title}</h1>
        {children}
      </div>
      <span>{action}</span>
    </header>
  );
}
export function MetricStrip({
  values,
}: {
  values: { value: string; label: string; icon?: React.ReactNode }[];
}) {
  return (
    <div className="metric-strip">
      {values.map((v) => (
        <div key={v.label}>
          {v.icon}
          <strong>{v.value}</strong>
          <small>{v.label}</small>
        </div>
      ))}
    </div>
  );
}
export function ElevationChart({
  points,
  id = "elevation",
}: {
  points: Point[];
  id?: string;
}) {
  const chunks: Point[][] = [];
  let chunk: Point[] = [];
  for (const p of points) {
    if (p.breakBefore || p.alt == null || !Number.isFinite(p.alt)) {
      if (chunk.length) chunks.push(chunk);
      chunk = [];
    }
    if (p.alt != null && Number.isFinite(p.alt)) chunk.push(p);
  }
  if (chunk.length) chunks.push(chunk);
  const valid = chunks.flat();
  if (valid.length < 2)
    return (
      <div className="chart-empty">Для профиля высоты нужны GPS-высоты</div>
    );
  const min = Math.min(...valid.map((p) => p.alt!)),
    max = Math.max(...valid.map((p) => p.alt!)),
    start = points[0]?.t ?? 0,
    span = Math.max(1, (points.at(-1)?.t ?? start) - start),
    range = Math.max(1, max - min);
  const coords = (p: Point) =>
    `${((p.t - start) / span) * 300},${100 - ((p.alt! - min) / range) * 90}`;
  return (
    <div className="elevation-chart">
      <div className="chart-labels">
        <span>{Math.round(max)} м</span>
        <span>{Math.round(min)} м</span>
      </div>
      <svg
        viewBox="0 0 300 110"
        preserveAspectRatio="none"
        role="img"
        aria-label="Профиль высоты по GPS-точкам"
      >
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#299dff" stopOpacity=".5" />
            <stop offset="1" stopColor="#299dff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {chunks
          .filter((c) => c.length > 1)
          .map((c, i) => {
            const d = "M" + c.map(coords).join(" L");
            return (
              <g key={i}>
                <path
                  d={`${d} L${((c.at(-1)!.t - start) / span) * 300},110 L${((c[0].t - start) / span) * 300},110 Z`}
                  fill={`url(#${id})`}
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#3aa9ff"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          })}
      </svg>
    </div>
  );
}
export function RidePanel({
  rec,
  analysis,
  onStart,
  onSave,
  onMap,
  busy,
  liveFix,
}: {
  rec: ReturnType<typeof useRecorder>;
  analysis: Analysis;
  onStart: () => void;
  onSave: () => void;
  onMap: () => void;
  busy: boolean;
  liveFix: boolean;
}) {
  const secs = rec.draft
    ? Math.max(0, Math.floor((rec.now - rec.draft.started) / 1000))
    : 0;
  const clock = [Math.floor(secs / 3600), Math.floor(secs / 60) % 60, secs % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <section
      className="ride-dashboard"
      data-recording={rec.active}
      data-state={rec.active ? "active" : rec.draft ? "paused" : "idle"}
    >
      <ScreenHeader
        title="Запись"
        action={
          <span className={`gps-pill ${liveFix ? "fresh" : ""}`}>
            <i />
            GPS
          </span>
        }
      />
      <div className="ride-hero mountain-photo">
        <div className="ride-clock" aria-label="Время с начала сессии">
          {clock}
        </div>
        <small>
          {rec.active
            ? "Запись идёт"
            : rec.draft
              ? "Запись приостановлена"
              : "Готов к старту"}
        </small>
      </div>
      <div className="ride-kpis">
        {[
          [<Route />, `${km(analysis.distance)} км`, "Дистанция"],
          [
            <ArrowDownUp />,
            analysis.drop == null ? "—" : `${Math.round(analysis.drop)} м`,
            "Вертикальный спуск",
          ],
          [
            <Gauge />,
            analysis.edges.length ? `${speed(analysis.avgSpeed)} км/ч` : "—",
            "Ср. скорость",
          ],
          [
            <Gauge />,
            analysis.edges.length ? `${speed(analysis.maxSpeed)} км/ч` : "—",
            "Макс. скорость",
          ],
        ].map(([icon, value, label], i) => (
          <div key={i}>
            {icon}
            <span>
              <strong>{value}</strong>
              <small>{label}</small>
            </span>
          </div>
        ))}
      </div>
      <ElevationChart points={analysis.points} id="live-altitude" />
      <div className="record-controls">
        {rec.active ? (
          <button
            className="round-control"
            aria-label="Приостановить"
            onClick={rec.pause}
          >
            <Pause fill="currentColor" />
          </button>
        ) : (
          <button
            className="round-control"
            disabled={!rec.ready || busy}
            aria-label={rec.draft ? "Возобновить GPS" : "Начать GPS-запись"}
            onClick={onStart}
          >
            <Play fill="currentColor" />
          </button>
        )}
        <button
          className="round-control stop"
          aria-label="Завершить и сохранить"
          disabled={busy || analysis.points.length < 2}
          onClick={onSave}
        >
          <Square fill="currentColor" />
        </button>
        <button
          className="round-control"
          aria-label="Карта записи"
          onClick={onMap}
        >
          <MapIcon />
        </button>
      </div>
      <p className="fine recorder-caveat">
        GPS сохраняется при открытом приложении. В фоне запись не гарантируется.
        Таймер — время с начала сессии; движение считается отдельно.
      </p>
      <p className="fine recorder-caveat">
        {rec.draft?.points.length ?? 0} точек ·{" "}
        {rec.active ? "GPS активен" : "GPS приостановлен"}
      </p>
      {rec.notice && (
        <p role="status" className="warning">
          {rec.notice}
        </p>
      )}
    </section>
  );
}
export function ProgressScreen({
  sessions,
  onRide,
  onDetails,
}: {
  sessions: Session[];
  onRide: () => void;
  onDetails: (id: string) => void;
}) {
  const [period, setPeriod] = useState("season");
  const bounds = seasonBounds(),
    now = new Date();
  const list = periodActivities(sessions, period),
    a = aggregate(list),
    dailyData = dailyActivity(list);
  const days = new Map(dailyData.map(([day, value]) => [day, value.distance]));
  const daily = [...days],
    max = Math.max(1, ...days.values());
  const drops = dailyData
    .map(([, v]) => v.drop)
    .filter((v): v is number => v != null);
  const maxDrop = drops.length ? Math.max(...drops) : null;
  const fastest = [...list].sort(
    (a, b) => b.analysis.maxSpeed - a.analysis.maxSpeed,
  )[0];
  return (
    <>
      <ScreenHeader title="Прогресс" />
      <div className="segmented concept-segments">
        {[
          ["season", "Сезон"],
          ["year", "Год"],
          ["all", "Всё время"],
        ].map(([id, label]) => (
          <button
            className={period === id ? "active" : ""}
            key={id}
            onClick={() => setPeriod(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {!list.length ? (
        <section className="concept-card empty-progress">
          <Mountain size={74} />
          <h2>Пока нет данных</h2>
          <p>Запиши своё первое катание, чтобы увидеть прогресс</p>
          <button className="primary" onClick={onRide}>
            <Play />
            Начать запись
          </button>
        </section>
      ) : (
        <>
          <section className="concept-card">
            <h2>
              {period === "season"
                ? bounds.label
                : period === "year"
                  ? `Год ${now.getFullYear()}`
                  : "Всё время"}
            </h2>
            <p className="fine">
              {period === "season"
                ? `${date(bounds.start)} — ${date(bounds.end - 1)}`
                : `${list.length} записей`}
            </p>
            <div className="progress-kpis">
              <MetricStrip
                values={[
                  { value: String(a.days), label: "Дней", icon: <Mountain /> },
                  {
                    value: a.drop == null ? "—" : `${Math.round(a.drop)} м`,
                    label: "Вертикальный спуск",
                    icon: <ArrowDownUp />,
                  },
                  {
                    value: `${km(a.distance)} км`,
                    label: "Дистанция",
                    icon: <LocateFixed />,
                  },
                  {
                    value: String(a.runs),
                    label: "Спусков",
                    icon: <TrendingUp />,
                  },
                ]}
              />
            </div>
          </section>
          <section className="concept-card">
            <div className="section-title">
              <h2>Дни катания</h2>
              <small>{a.days} дней</small>
            </div>
            <div
              className="activity-bars"
              role="img"
              aria-label="Дистанция по дням катания"
            >
              {daily.map(([day, distance]) => (
                <div key={day} title={`${day}: ${km(distance)} км`}>
                  <i
                    style={{
                      height: `${Math.max(2, (distance / max) * 85)}px`,
                    }}
                  />
                  <small>
                    {new Date(day + "T12:00:00").toLocaleDateString("ru", {
                      day: "numeric",
                      month: "short",
                    })}
                  </small>
                </div>
              ))}
            </div>
          </section>
          <section className="concept-card records-card">
            <h2>Личные рекорды</h2>
            <button
              className="menu-row"
              onClick={() => fastest && onDetails(fastest.id)}
            >
              <Gauge />
              <span>Макс. скорость</span>
              <b>{speed(a.maxSpeed)} км/ч</b>
              <ChevronRight />
            </button>
            <div className="menu-row">
              <ArrowDownUp />
              <span>Макс. перепад за день</span>
              <b>{maxDrop == null ? "—" : `${Math.round(maxDrop)} м`}</b>
            </div>
            <div className="menu-row">
              <Route />
              <span>Макс. дистанция за день</span>
              <b>{km(Math.max(0, ...days.values()))} км</b>
            </div>
          </section>
        </>
      )}
    </>
  );
}
export type HistoryState = {
  period: string;
  resort: string;
  day: string;
  trip: string;
  demo: boolean;
  terrain: string;
};
export function HistoryScreen({
  memory,
  sessions,
  loaded,
  onDetails,
  onRide,
}: {
  memory: React.RefObject<HistoryState | null>;
  sessions: Session[];
  loaded: boolean;
  onDetails: (id: string) => void;
  onRide: () => void;
}) {
  const [period, setPeriod] = useState(memory.current?.period ?? "all"),
    [filters, setFilters] = useState(false),
    [resort, setResort] = useState(memory.current?.resort ?? ""),
    [day, setDay] = useState(memory.current?.day ?? ""),
    [trip, setTrip] = useState(memory.current?.trip ?? ""),
    [demo, setDemo] = useState(memory.current?.demo ?? false),
    [terrain, setTerrain] = useState(memory.current?.terrain ?? "all");
  useEffect(() => {
    memory.current = { period, resort, day, trip, demo, terrain };
  }, [memory, period, resort, day, trip, demo, terrain]);
  const [draft, setDraft] = useState({
    period: "all",
    resort: "",
    day: "",
    trip: "",
    terrain: "all",
  });
  const bounds = seasonBounds();
  const list = sessions.filter(
    (s) =>
      (demo ? s.source === "demo" : s.source !== "demo") &&
      (period !== "season" ||
        (s.started_at >= bounds.start && s.started_at < bounds.end)) &&
      (!resort || s.resort === resort) &&
      (!day || localDay(s.started_at) === day) &&
      (!trip || s.trip === trip) &&
      includesTerrain(s.analysis, terrain),
  );
  const groups = new Map<string, Session[]>();
  [...list]
    .sort((a, b) => b.started_at - a.started_at)
    .forEach((s) => {
      const month = new Date(s.started_at).toLocaleDateString("ru", {
        month: "long",
        year: "numeric",
      });
      groups.set(month, [...(groups.get(month) ?? []), s]);
    });
  return (
    <>
      <ScreenHeader
        title="Записи"
        action={
          <button
            className="icon-button"
            aria-label="Фильтры"
            onClick={() => {
              setDraft({ period, resort, day, trip, terrain });
              setFilters(true);
            }}
          >
            <SlidersHorizontal />
          </button>
        }
      />
      <div className="segmented concept-segments">
        {[
          ["all", "Все"],
          ["season", "Сезон"],
          ["resorts", "Курорты"],
        ].map(([v, l]) => (
          <button
            className={period === v ? "active" : ""}
            key={v}
            onClick={() => {
              setPeriod(v);
              if (v === "resorts") {
                setDraft({ period: v, resort, day, trip, terrain });
                setFilters(true);
              }
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <label className="demo-toggle">
        <input
          type="checkbox"
          checked={demo}
          onChange={(e) => setDemo(e.target.checked)}
        />
        Демонстрация · синтетические записи
      </label>
      {!loaded ? (
        <p>Загружаем историю…</p>
      ) : !list.length ? (
        <div>
          <Empty
            text="Здесь пока чистый склон"
            detail="Измените фильтры или начните запись."
          />
          <button className="primary" onClick={onRide}>
            <Play />
            Начать запись
          </button>
        </div>
      ) : (
        [...groups].map(([month, items]) => (
          <section className="history-month" key={month}>
            <h2>{month}</h2>
            {items.map((s) => (
              <SessionRow key={s.id} s={s} onClick={() => onDetails(s.id)} />
            ))}
          </section>
        ))
      )}
      {filters && (
        <FilterOverlay onClose={() => setFilters(false)}>
          <section
            className="concept-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Фильтры"
          >
            <ScreenHeader title="Фильтры" back={() => setFilters(false)} />
            <label>
              Период
              <select
                value={draft.period}
                onChange={(e) => setDraft({ ...draft, period: e.target.value })}
              >
                <option value="all">Всё время</option>
                <option value="season">{bounds.label}</option>
                <option value="resorts">Все периоды · по курорту</option>
              </select>
            </label>
            <label>
              Курорт
              <select
                value={draft.resort}
                onChange={(e) => setDraft({ ...draft, resort: e.target.value })}
              >
                <option value="">Все курорты</option>
                {[...new Set(sessions.map((s) => s.resort))]
                  .filter(Boolean)
                  .map((r) => (
                    <option key={r}>{r}</option>
                  ))}
              </select>
            </label>
            <fieldset className="terrain-switches">
              <legend>Тип катания</legend>
              {[
                ["piste", "Трассы"],
                ["off_piste", "Вероятный фрирайд"],
                ["unknown", "Не определено"],
              ].map(([id, label]) => (
                <label className="switch-row" key={id}>
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={
                      draft.terrain === "all" ||
                      draft.terrain.split(",").includes(id)
                    }
                    onChange={(e) => {
                      const selected =
                        draft.terrain === "all"
                          ? ["piste", "off_piste", "unknown"]
                          : draft.terrain.split(",").filter(Boolean);
                      const next = e.target.checked
                        ? [...selected, id]
                        : selected.filter((v) => v !== id);
                      setDraft({
                        ...draft,
                        terrain: next.length === 3 ? "all" : next.join(","),
                      });
                    }}
                  />
                </label>
              ))}
            </fieldset>
            <details className="extra-filters">
              <summary>День и поездка</summary>
              <label>
                День
                <input
                  type="date"
                  value={draft.day}
                  onChange={(e) => setDraft({ ...draft, day: e.target.value })}
                />
              </label>
              <label>
                Поездка
                <select
                  value={draft.trip}
                  onChange={(e) => setDraft({ ...draft, trip: e.target.value })}
                >
                  <option value="">Все поездки</option>
                  {[...new Set(sessions.map((s) => s.trip))]
                    .filter(Boolean)
                    .map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                </select>
              </label>
            </details>
            <button
              className="primary"
              onClick={() => {
                setPeriod(draft.period);
                setResort(draft.resort);
                setDay(draft.day);
                setTrip(draft.trip);
                setTerrain(draft.terrain);
                setFilters(false);
              }}
            >
              Применить
            </button>
          </section>
        </FilterOverlay>
      )}
    </>
  );
}
export function ProfileScreen({
  me,
  summary,
  onOpen,
}: {
  me: Me;
  summary: ReturnType<typeof aggregate>;
  onOpen: (screen: string) => void;
}) {
  return (
    <>
      <ScreenHeader
        title="Профиль"
        action={
          <button
            className="icon-button"
            aria-label="Редактировать профиль"
            onClick={() => onOpen("settings")}
          >
            <Settings />
          </button>
        }
      />
      <section className="concept-profile">
        <Avatar me={me} />
        <h2>{me.profile.nickname || me.user.first_name}</h2>
        <p>
          {me.profile.sport === "ski" ? "Горные лыжи" : "Сноуборд"} ·{" "}
          {(
            {
              beginner: "Новичок",
              intermediate: "Средний",
              confident: "Уверенный",
              expert: "Эксперт",
            } as Record<string, string>
          )[me.profile.level] || me.profile.level}
        </p>
      </section>
      <MetricStrip
        values={[
          { value: `${km(summary.distance)} км`, label: "Дистанция" },
          {
            value: summary.drop == null ? "—" : `${Math.round(summary.drop)} м`,
            label: "Вертикальный спуск",
          },
          { value: String(summary.runs), label: "Спусков" },
        ]}
      />
      <div className="profile-menu">
        {[
          [TrendingUp, "Мой прогресс", "progress"],
          [Trophy, "Достижения", "achievements"],
          [Heart, "Избранные курорты", "favorites"],
          [Settings, "Настройки", "settings"],
          [Info, "О приложении", "about"],
        ].map(([Icon, label, screen]) => {
          const I = Icon as typeof Mountain;
          return (
            <button
              className="menu-row"
              key={String(screen)}
              onClick={() => onOpen(String(screen))}
            >
              <I />
              <span>{String(label)}</span>
              <ChevronRight />
            </button>
          );
        })}
      </div>
    </>
  );
}
export function ResortScreen({
  ski,
  onBack,
  onMap,
  onWeather,
  onSearch,
}: {
  ski: SkiData;
  onBack: () => void;
  onMap: () => void;
  onWeather: () => void;
  onSearch: () => void;
}) {
  const b = ski.bundle;
  return (
    <>
      <ScreenHeader title={b?.resort.name || "Курорт"} back={onBack} />
      <div
        className="resort-photo mountain-photo"
        role="img"
        aria-label="Декоративный зимний горный пейзаж"
      />
      <MetricStrip
        values={[
          {
            value: String(
              b
                ? namedRoutes(b).filter((r) => r.status === "osm-name-match")
                    .length
                : 0,
            ),
            label: "Именованных OSM",
          },
          {
            value: String(
              b?.lines.filter(
                (l) => l.kind === "piste" && l.geometryRole === "centerline",
              ).length ?? 0,
            ),
            label: "Линейных частей",
          },
          { value: String(b?.areas?.length ?? 0), label: "Площадных зон" },
          { value: String(b?.resort.lifts ?? 0), label: "Подъёмников" },
        ]}
      />
      <section className="resort-description">
        <h2>{b?.resort.name || "Выбери курорт"}</h2>
        <p>
          {b?.resort.region || "Данные курорта не загружены"}. Карта OSM.
          Полнота и открытие не подтверждены.
        </p>
        <small>Декоративный пейзаж, не фото курорта.</small>
      </section>
      <div className="profile-menu">
        {[
          [MapIcon, "Карта курорта", onMap],
          [Route, "Трассы и подъёмники", onMap],
          [CloudSnow, "Погода", onWeather],
          [
            LocateFixed,
            "Как добраться",
            () => {
              if (b) {
                const [lon, lat] = b.resort.center;
                window.open(
                  `https://www.openstreetmap.org/directions?to=${lat},${lon}`,
                  "_blank",
                  "noopener,noreferrer",
                );
              } else onSearch();
            },
          ],
        ].map(([Icon, label, fn]) => {
          const I = Icon as typeof Mountain;
          return (
            <button
              className="menu-row"
              key={String(label)}
              onClick={fn as () => void}
            >
              <I />
              <span>{String(label)}</span>
              <ChevronRight />
            </button>
          );
        })}
      </div>
    </>
  );
}
export function Achievements({
  sessions,
  onBack,
}: {
  sessions: Session[];
  onBack: () => void;
}) {
  const a = aggregate(sessions.filter((s) => s.source !== "demo")),
    unlocked = a.runs > 0;
  return (
    <>
      <ScreenHeader title="Достижения" back={onBack} />
      <section className="concept-card achievement-hero">
        <div className={`mountain-badge ${unlocked ? "unlocked" : ""}`}>
          <Mountain size={66} />
        </div>
        <h2>Первый спуск</h2>
        <p>
          {unlocked
            ? "В истории есть распознанный спуск"
            : "Запиши своё первое катание с распознанным спуском"}
        </p>
        <small>{unlocked ? "Получено" : "Пока заблокировано"}</small>
      </section>
      <div className="achievement-grid">
        {[
          [a.days >= 3, "3 дня катания"],
          [a.distance >= 10000, "10 км"],
          [a.runs >= 10, "10 спусков"],
          [a.days >= 10, "10 дней"],
          [a.distance >= 100000, "100 км"],
          [a.runs >= 100, "100 спусков"],
        ].map(([done, label]) => (
          <div
            className={`concept-card ${done ? "unlocked" : ""}`}
            key={String(label)}
          >
            {done ? <Trophy /> : <LockKeyhole />}
            <small>{label}</small>
          </div>
        ))}
      </div>
    </>
  );
}
export function WeatherScreen({
  ski,
  onBack,
}: {
  ski: SkiData;
  onBack: () => void;
}) {
  return (
    <>
      <ScreenHeader title="Погода на курорте" back={onBack} />
      <section className="concept-card weather-card">
        <h2>{ski.bundle?.resort.name || "Курорт не выбран"}</h2>
        <CloudSnow size={64} />
        <strong>—°</strong>
        <h3>Прогноз недоступен</h3>
        <p>
          Источник погоды пока не подключён. Температура, ветер, видимость и
          почасовой прогноз не рассчитаны.
        </p>
        <p className="fine">
          Погодная интеграция не завершена. Не используйте этот экран для оценки
          безопасности катания.
        </p>
      </section>
    </>
  );
}
export function ResortSearch({
  ski,
  onBack,
  onSelect,
  favorites,
  selectedFavoriteIds,
  onFavorite,
}: {
  ski: SkiData;
  onBack: () => void;
  onSelect: () => void;
  favorites?: string[];
  selectedFavoriteIds?: string[];
  onFavorite?: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const resorts = (ski.catalog?.resorts ?? []).filter(
    (r) =>
      (!favorites || favorites.includes(r.id)) &&
      r.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  return (
    <>
      <ScreenHeader
        title={favorites ? "Избранные курорты" : "Поиск курорта"}
        back={onBack}
      />
      <label className="search-field">
        <LocateFixed size={18} />
        <input
          aria-label="Поиск курорта"
          placeholder="Поиск курорта…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {!resorts.length && (
        <Empty
          text="Нет доступных курортов"
          detail={
            favorites
              ? "Добавьте курорт из установленного каталога"
              : "Установите настоящий пакет карт. Список не заполняется вымышленными курортами."
          }
        />
      )}
      <div className="resort-results">
        {resorts.map((r) => (
          <div className="resort-result" key={r.id}>
            <button
              onClick={() => {
                ski.select(r.id);
                onSelect();
              }}
            >
              <span className="resort-thumbnail mountain-photo" />
              <span>
                <strong>{r.name}</strong>
                <small>{r.region}</small>
              </span>
              <ChevronRight />
            </button>
            {onFavorite && (
              <button
                aria-label={`Избранное: ${r.name}`}
                aria-pressed={(selectedFavoriteIds ?? favorites ?? []).includes(
                  r.id,
                )}
                onClick={() => onFavorite(r.id)}
              >
                <Heart />
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
