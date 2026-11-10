import { Mountain, Play, ChevronRight, Settings } from "lucide-react";
import { km, type Session } from "../api";
import { SessionRow, Empty } from "../components/UI";
import { MetricStrip, seasonBounds } from "../components/Concept";
export type SeasonSummary = {
  distance: number;
  maxSpeed: number;
  runs: number;
  days: number;
  movingSeconds: number;
  drop: number | null;
};
export function Home({
  summary,
  latest,
  hasDraft,
  onRide,
  onResort,
  onSettings,
  resort,
  onDetails,
}: {
  summary: SeasonSummary;
  latest?: Session;
  hasDraft: boolean;
  onRide: () => void;
  onResort: () => void;
  onSettings: () => void;
  resort: string;
  onDetails: (id: string) => void;
}) {
  return (
    <>
      <header className="home-header">
        <div>
          <Mountain />
          <strong>SlopeMate</strong>
        </div>
        <button
          className="icon-button"
          aria-label="Настройки"
          onClick={onSettings}
        >
          <Settings size={21} />
        </button>
      </header>
      <section className="home-hero mountain-photo">
        <h1>Привет!</h1>
        <p>Готов к катанию?</p>
      </section>
      <button className="primary home-cta" onClick={onRide}>
        <Play fill="currentColor" size={18} />
        {hasDraft ? "Продолжить запись" : "Начать запись"}
      </button>
      <button className="menu-row home-resort" onClick={onResort}>
        <Mountain />
        <strong>{resort || "Выбрать курорт"}</strong>
        <ChevronRight />
      </button>
      <section className="home-season">
        <h2>{seasonBounds().label}</h2>
        <MetricStrip
          values={[
            { value: String(summary.days), label: "Дней" },
            { value: `${km(summary.distance)} км`, label: "Дистанция" },
            {
              value:
                summary.drop == null ? "—" : `${Math.round(summary.drop)} м`,
              label: "Вертикальный спуск",
            },
            { value: String(summary.runs), label: "Спусков" },
          ]}
        />
      </section>
      <section className="home-last">
        <h2>Последняя запись</h2>
        {latest ? (
          <SessionRow s={latest} onClick={() => onDetails(latest.id)} />
        ) : (
          <Empty
            text="История начинается с тебя"
            detail="Здесь появится первая сохранённая запись"
          />
        )}
      </section>
    </>
  );
}
