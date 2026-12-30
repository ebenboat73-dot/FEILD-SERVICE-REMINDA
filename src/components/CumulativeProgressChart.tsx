import React, { useMemo, useRef, useState } from 'react';
import { BibleStudent, MinistryRecord } from '../types';
import {
  calculateMonthlyMinutesAccounting,
  formatHoursDecimal,
  formatMonthShortYear,
  getBibleStudyStatsForRecords,
  getCurrentMonthKey,
  getDaysInMonth,
  getMonthShortName,
  getTodayISO,
  parseISODate,
} from '../utils/dateUtils';

interface CumulativeProgressChartProps {
  records: MinistryRecord[];
  students: BibleStudent[];
  chartMonthKey: string;
  monthOptions: string[];
  onChangeMonth: (nextMonthKey: string) => void;
  monthlyGoal: number;
}

interface ChartPoint {
  x: number;
  y: number;
}

const CHART_LEFT = 34;
const CHART_RIGHT = 310;
const CHART_TOP = 18;
const CHART_BOTTOM = 116;
const CHART_WIDTH = CHART_RIGHT - CHART_LEFT;
const CHART_HEIGHT = CHART_BOTTOM - CHART_TOP;

function niceMaxHours(rawMax: number): number {
  if (rawMax <= 0) return 4;
  if (rawMax <= 2) return 2;
  if (rawMax <= 4) return 4;
  if (rawMax <= 6) return 6;
  if (rawMax <= 10) return Math.ceil(rawMax);
  if (rawMax <= 20) return Math.ceil(rawMax / 2) * 2;
  if (rawMax <= 50) return Math.ceil(rawMax / 5) * 5;
  return Math.ceil(rawMax / 10) * 10;
}

function niceMaxStudies(rawMax: number): number {
  if (rawMax <= 1) return 2;
  if (rawMax <= 5) return Math.ceil(rawMax);
  if (rawMax <= 10) return Math.ceil(rawMax / 2) * 2;
  return Math.ceil(rawMax / 5) * 5;
}

/**
 * Fritsch-Carlson monotone cubic interpolation so cumulative lines
 * curve smoothly without ever dipping backward or overshooting flat segments.
 */
function buildMonotonePath(points: ChartPoint[]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M ${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;

  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = points[i + 1].x - points[i].x;
    const dyi = points[i + 1].y - points[i].y;
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dxi === 0 ? 0 : dyi / dxi);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = slopes[0];
  m[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (slopes[i - 1] + slopes[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(slopes[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / slopes[i];
      const b = m[i + 1] / slopes[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * slopes[i];
        m[i + 1] = t * b * slopes[i];
      }
    }
  }

  let d = `M ${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const third = dx[i] / 3;
    const cx1 = points[i].x + third;
    const cy1 = points[i].y + m[i] * third;
    const cx2 = points[i + 1].x - third;
    const cy2 = points[i + 1].y - m[i + 1] * third;
    d += ` C ${cx1.toFixed(2)},${cy1.toFixed(2)} ${cx2.toFixed(2)},${cy2.toFixed(2)} ${points[i + 1].x.toFixed(2)},${points[i + 1].y.toFixed(2)}`;
  }
  return d;
}

export const CumulativeProgressChart: React.FC<CumulativeProgressChartProps> = ({
  records,
  students,
  chartMonthKey,
  monthOptions,
  onChangeMonth,
  monthlyGoal,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const currentMonthKey = getCurrentMonthKey();
  const todayDay = parseISODate(getTodayISO()).getDate();
  const daysInMonth = getDaysInMonth(chartMonthKey);

  const defaultDay = chartMonthKey === currentMonthKey ? Math.min(todayDay, daysInMonth) : daysInMonth;
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const activeDay = Math.min(Math.max(1, selectedDay ?? defaultDay), daysInMonth);

  const chartData = useMemo(() => {
    const monthRecords = records.filter((r) => r.date.startsWith(chartMonthKey));
    const accounting = calculateMonthlyMinutesAccounting(chartMonthKey, records);
    const shortMonth = getMonthShortName(chartMonthKey);

    // Pre-bucket records by day of month (1..daysInMonth) so every day — including 29, 30, 31 — is plotted
    const byDay = new Map<number, MinistryRecord[]>();
    for (const rec of monthRecords) {
      const d = Number(rec.date.slice(8, 10));
      if (!Number.isFinite(d) || d < 1 || d > daysInMonth) continue;
      const list = byDay.get(d);
      if (list) list.push(rec);
      else byDay.set(d, [rec]);
    }

    const cumulativeHours: number[] = [];
    const cumulativeStudies: number[] = [];
    const runningRecords: MinistryRecord[] = [];
    let runningMinutes = accounting.carriedInMinutes;

    const recordDays = new Set<number>();
    for (let day = 1; day <= daysInMonth; day++) {
      const dayRecs = byDay.get(day);
      if (dayRecs && dayRecs.length > 0) {
        recordDays.add(day);
        for (const r of dayRecs) {
          runningMinutes += r.durationMinutes;
          runningRecords.push(r);
        }
      }
      cumulativeHours.push(Math.round((runningMinutes / 60) * 100) / 100);
      cumulativeStudies.push(getBibleStudyStatsForRecords(runningRecords, students).uniquePeopleCount);
    }

    const maxHoursVal = cumulativeHours[cumulativeHours.length - 1] ?? 0;
    const maxStudiesVal = cumulativeStudies[cumulativeStudies.length - 1] ?? 0;

    // Tight auto-scaling so even small additions visibly lift the curve immediately
    const yMaxHours = niceMaxHours(maxHoursVal);
    const yMidHours = Number.isInteger(yMaxHours / 2)
      ? String(yMaxHours / 2)
      : formatHoursDecimal(yMaxHours / 2);

    const yMaxStudies = niceMaxStudies(maxStudiesVal);

    const xForDay = (day: number) =>
      CHART_LEFT + ((day - 1) / Math.max(1, daysInMonth - 1)) * CHART_WIDTH;

    const hoursPts: ChartPoint[] = cumulativeHours.map((val, idx) => ({
      x: xForDay(idx + 1),
      y: CHART_BOTTOM - (val / yMaxHours) * CHART_HEIGHT,
    }));

    const studiesPts: ChartPoint[] = cumulativeStudies.map((val, idx) => ({
      x: xForDay(idx + 1),
      y: CHART_BOTTOM - (val / yMaxStudies) * (CHART_HEIGHT * 0.88),
    }));

    const hoursPath = buildMonotonePath(hoursPts);
    const studiesPath = buildMonotonePath(studiesPts);
    const hoursAreaPath =
      hoursPts.length > 1
        ? `${hoursPath} L ${hoursPts[hoursPts.length - 1].x.toFixed(2)},${CHART_BOTTOM} L ${hoursPts[0].x.toFixed(2)},${CHART_BOTTOM} Z`
        : '';

    const goalY =
      monthlyGoal > 0 && monthlyGoal <= yMaxHours * 1.05
        ? CHART_BOTTOM - (Math.min(monthlyGoal, yMaxHours) / yMaxHours) * CHART_HEIGHT
        : null;

    const tickDays = Array.from(
      new Set([1, 8, 15, 22, daysInMonth].filter((d) => d >= 1 && d <= daysInMonth))
    ).sort((a, b) => a - b);

    return {
      shortMonth,
      cumulativeHours,
      cumulativeStudies,
      hoursPts,
      studiesPts,
      hoursPath,
      hoursAreaPath,
      studiesPath,
      yMaxHours,
      yMidHours,
      yMaxStudies,
      maxHoursVal,
      maxStudiesVal,
      carriedInMinutes: accounting.carriedInMinutes,
      goalY,
      tickDays,
      xForDay,
      recordDays,
      hasAnyData: monthRecords.length > 0 || accounting.carriedInMinutes > 0,
    };
  }, [records, students, chartMonthKey, daysInMonth, monthlyGoal]);

  const activeIdx = activeDay - 1;
  const activeHourPt = chartData.hoursPts[activeIdx];
  const activeStudyPt = chartData.studiesPts[activeIdx];
  const activeHours = chartData.cumulativeHours[activeIdx] ?? 0;
  const activeStudies = chartData.cumulativeStudies[activeIdx] ?? 0;

  const updateDayFromPointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * 320;
    const ratio = (svgX - CHART_LEFT) / CHART_WIDTH;
    const clamped = Math.max(0, Math.min(1, ratio));
    const day = Math.round(clamped * (daysInMonth - 1)) + 1;
    setSelectedDay(day);
  };

  return (
    <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
      <header className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <h2 id="chart-heading" className="font-title text-title-md text-on-surface">
            Cumulative Progress
          </h2>
          <p className="font-label text-label-md text-on-surface-variant tabular-nums">
            {chartData.hasAnyData
              ? `${chartData.shortMonth} ${activeDay}: ${formatHoursDecimal(activeHours)} hrs · ${activeStudies} ${activeStudies === 1 ? 'study' : 'studies'}`
              : 'No records logged for this month yet'}
          </p>
        </div>
        <label className="sr-only" htmlFor="period-select">
          Reporting period
        </label>
        <select
          id="period-select"
          value={chartMonthKey}
          onChange={(e) => {
            onChangeMonth(e.target.value);
            setSelectedDay(null);
          }}
          className="rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-md py-1.5 pl-3 pr-7 cursor-pointer shrink-0"
        >
          {monthOptions.map((key) => (
            <option key={key} value={key}>
              {formatMonthShortYear(key)}
            </option>
          ))}
        </select>
      </header>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-secondary inline-block shrink-0" />
            <span className="font-label text-label-md text-on-surface tabular-nums">
              Ministry Hours ({formatHoursDecimal(chartData.maxHoursVal)})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-primary inline-block shrink-0" />
            <span className="font-label text-label-md text-on-surface tabular-nums">
              Bible Studies ({chartData.maxStudiesVal})
            </span>
          </div>
        </div>
        {chartData.carriedInMinutes > 0 && (
          <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
            +{chartData.carriedInMinutes}m carried in
          </span>
        )}
      </div>

      {/* Smooth Daily-Responsive Two-Line Interactive SVG Chart */}
      <div className="w-full pt-1 select-none">
        <svg
          ref={svgRef}
          viewBox="0 0 320 140"
          className="w-full h-44 sm:h-48 overflow-visible touch-pan-y cursor-crosshair"
          role="img"
          aria-label="Cumulative progress chart showing Ministry Hours and Bible Studies by day"
          onPointerDown={(e) => updateDayFromPointer(e.clientX)}
          onPointerMove={(e) => {
            if (e.pointerType === 'mouse' || e.buttons > 0) {
              updateDayFromPointer(e.clientX);
            }
          }}
        >
          <defs>
            <linearGradient id="fs-hours-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#277C78" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#277C78" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          <line
            x1={CHART_LEFT}
            y1={CHART_TOP}
            x2={CHART_RIGHT}
            y2={CHART_TOP}
            stroke="#E5E2DC"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <line
            x1={CHART_LEFT}
            y1={(CHART_TOP + CHART_BOTTOM) / 2}
            x2={CHART_RIGHT}
            y2={(CHART_TOP + CHART_BOTTOM) / 2}
            stroke="#E5E2DC"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <line
            x1={CHART_LEFT}
            y1={CHART_BOTTOM}
            x2={CHART_RIGHT}
            y2={CHART_BOTTOM}
            stroke="#E5E2DC"
            strokeWidth="1"
          />

          {/* Optional Goal Reference Line when within visible scale */}
          {chartData.goalY !== null && (
            <line
              x1={CHART_LEFT}
              y1={chartData.goalY}
              x2={CHART_RIGHT}
              y2={chartData.goalY}
              stroke="#90BE6D"
              strokeWidth="1.25"
              strokeDasharray="4 3"
            />
          )}

          {/* Left Y-Axis Labels (Hours) */}
          <text
            x={CHART_LEFT - 6}
            y={CHART_TOP + 3.5}
            textAnchor="end"
            className="fill-on-surface-variant text-[10px] font-label tabular-nums"
          >
            {chartData.yMaxHours}h
          </text>
          <text
            x={CHART_LEFT - 6}
            y={(CHART_TOP + CHART_BOTTOM) / 2 + 3.5}
            textAnchor="end"
            className="fill-on-surface-variant text-[10px] font-label tabular-nums"
          >
            {chartData.yMidHours}h
          </text>
          <text
            x={CHART_LEFT - 6}
            y={CHART_BOTTOM + 3.5}
            textAnchor="end"
            className="fill-on-surface-variant text-[10px] font-label tabular-nums"
          >
            0
          </text>

          {/* X-Axis Day Labels (covers full month including 29/30/31) */}
          {chartData.tickDays.map((day) => (
            <text
              key={day}
              x={chartData.xForDay(day)}
              y="132"
              textAnchor="middle"
              className="fill-on-surface-variant text-[10px] font-label tabular-nums"
            >
              {day}
            </text>
          ))}

          {/* Active Day Vertical Crosshair */}
          {activeHourPt && (
            <line
              x1={activeHourPt.x}
              y1={CHART_TOP}
              x2={activeHourPt.x}
              y2={CHART_BOTTOM}
              stroke="#73777F"
              strokeOpacity="0.35"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          )}

          {/* Soft Area Fill under Ministry Hours Curve */}
          {chartData.hoursAreaPath && (
            <path d={chartData.hoursAreaPath} fill="url(#fs-hours-area)" />
          )}

          {/* Smooth Cumulative Hours Curve */}
          <path
            d={chartData.hoursPath}
            fill="none"
            stroke="#277C78"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Smooth Cumulative Bible Studies Curve */}
          <path
            d={chartData.studiesPath}
            fill="none"
            stroke="#F9844A"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Subtle Markers on Days with Logged Records */}
          {Array.from(chartData.recordDays).map((day) => {
            if (day === activeDay) return null;
            const hp = chartData.hoursPts[day - 1];
            if (!hp) return null;
            return (
              <circle
                key={`rd-${day}`}
                cx={hp.x}
                cy={hp.y}
                r={2.5}
                fill="#277C78"
                opacity="0.75"
              />
            );
          })}

          {/* Active Day Highlight Points */}
          {activeStudyPt && (
            <circle
              cx={activeStudyPt.x}
              cy={activeStudyPt.y}
              r={5}
              fill="#F9844A"
              stroke="#FFFFFF"
              strokeWidth={2}
              className="transition-all duration-150 ease-out"
            />
          )}
          {activeHourPt && (
            <circle
              cx={activeHourPt.x}
              cy={activeHourPt.y}
              r={5.5}
              fill="#277C78"
              stroke="#FFFFFF"
              strokeWidth={2}
              className="transition-all duration-150 ease-out"
            />
          )}
        </svg>
        <p className="font-label text-label-sm text-on-surface-variant text-center mt-1">
          Tap or drag along the curve to inspect any day of {chartData.shortMonth}
        </p>
      </div>
    </article>
  );
};
