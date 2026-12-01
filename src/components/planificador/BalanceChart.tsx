"use client";

import { useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthBalance } from "@/lib/planning/savings-plan";
import { cn, formatCurrency } from "@/lib/utils";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { MONTH_LABELS, MONTH_NAMES } from "@/components/planificador/constants";

type View = "balance" | "flows" | "total";

/** Personal y negocio conservan su color en las tres vistas (validados para daltonismo). */
const PERSONAL = "#338ced";
const BUSINESS = "#e76624";
const REAL = "#f4f4f5";
const PLAN_LINE = "#a1a1aa";

const VIEWS: { value: View; label: string }[] = [
  { value: "balance", label: "Balance" },
  { value: "flows", label: "Entra y sale" },
  { value: "total", label: "Dinero total" },
];

const TITLES: Record<View, { title: string; hint: string }> = {
  balance: {
    title: "Balance de cada mes",
    hint: "Lo que deja o cuesta cada parte: arriba de cero suma, abajo de cero resta.",
  },
  flows: {
    title: "Lo que entra y lo que sale",
    hint: "Arriba de cero, ingresos. Abajo de cero, gastos.",
  },
  total: {
    title: "Dinero total acumulado",
    hint: "Cuánto dinero tendrías al cierre de cada mes según el plan y cuánto tienes de verdad.",
  },
};

function compact(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(".0", "")}M`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

function signed(value: number) {
  if (value === 0) return formatCurrency(0);
  return `${value > 0 ? "+" : "−"}${formatCurrency(Math.abs(value))}`;
}

function Swatch({ color, faded = false }: { color: string; faded?: boolean }) {
  return <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: color, opacity: faded ? 0.55 : 1 }} />;
}

function Legend({ view }: { view: View }) {
  const item = "flex items-center gap-1.5";
  if (view === "total") {
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
        <span className={item}><span aria-hidden="true" className="w-4 border-t-2 border-dashed" style={{ borderColor: PLAN_LINE }} />Según el plan</span>
        <span className={item}><span aria-hidden="true" className="h-0.5 w-4" style={{ background: PERSONAL }} />Real</span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
      <span className={item}><Swatch color={PERSONAL} />Personal</span>
      <span className={item}><Swatch color={BUSINESS} />Negocio</span>
      {view === "balance" ? (
        <span className={item}>
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-zinc-950" style={{ background: REAL, boxShadow: `0 0 0 1px ${REAL}` }} />
          Real del mes
        </span>
      ) : null}
    </div>
  );
}

function Row({ label, value, tone, strong = false }: { label: string; value: string; tone?: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className={cn("text-zinc-400", strong && "font-semibold text-zinc-200")}>{label}</dt>
      <dd className={cn("num font-mono", strong && "font-semibold", tone ?? "text-zinc-100")}>{value}</dd>
    </div>
  );
}

const balanceTone = (value: number) => (value < 0 ? "text-rose-300" : value > 0 ? "text-emerald-300" : "text-zinc-400");

/** Una parte (personal o negocio) del mes: entra, sale y lo que deja. */
function Part({ color, title, income, spend, balance }: { color: string; title: string; income: number; spend: number; balance: number }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
      <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
        <Swatch color={color} />
        {title}
      </p>
      <dl className="space-y-1 text-[13px]">
        <Row label="Entra" value={formatCurrency(income)} />
        <Row label="Sale" value={formatCurrency(spend)} />
        <Row label="Balance" value={signed(balance)} tone={balanceTone(balance)} strong />
      </dl>
    </div>
  );
}

function ChartTooltip({ active, label, balances }: { active?: boolean; label?: string; balances: MonthBalance[] }) {
  if (!active || !label) return null;
  const item = balances[MONTH_LABELS.indexOf(label)];
  if (!item) return null;
  return (
    <div className="min-w-[210px] rounded-xl border border-white/10 bg-[#0b0b0d] p-3 text-xs shadow-xl">
      <p className="mb-2 text-sm font-bold capitalize text-zinc-100">{MONTH_NAMES[item.month]}</p>
      <dl className="space-y-1">
        <div className="flex items-center gap-1.5 font-semibold text-zinc-300"><Swatch color={PERSONAL} />Personal</div>
        <Row label="Entra" value={formatCurrency(item.personalIncome)} />
        <Row label="Sale" value={formatCurrency(item.personalSpend)} />
        <Row label="Balance" value={signed(item.personalBalance)} tone={balanceTone(item.personalBalance)} strong />
        <div className="flex items-center gap-1.5 pt-1.5 font-semibold text-zinc-300"><Swatch color={BUSINESS} />Negocio</div>
        <Row label="Entra" value={formatCurrency(item.businessIncome)} />
        <Row label="Sale" value={formatCurrency(item.businessSpend)} />
        <Row label="Balance" value={signed(item.businessBalance)} tone={balanceTone(item.businessBalance)} strong />
        <div className="mt-1.5 border-t border-white/10 pt-1.5">
          <Row label="Total del mes (plan)" value={signed(item.net)} tone={balanceTone(item.net)} strong />
          <Row label="Real del mes" value={item.real === null ? "Sin registrar" : signed(item.real)} tone={item.real === null ? "text-zinc-500" : balanceTone(item.real)} />
        </div>
      </dl>
    </div>
  );
}

/**
 * Balance mensual del plan separado en personal y negocio, con el real encima.
 * Tres vistas con un solo eje cada una; al tocar un mes, su resumen queda fijo
 * debajo para no tener que abrir el desglose.
 */
export function BalanceChart({ balances, currentMonth }: { balances: MonthBalance[]; currentMonth: number }) {
  const [view, setView] = useState<View>("balance");
  const fallback = currentMonth >= 0 && currentMonth < 12 ? currentMonth : (balances.find((b) => b.net !== 0)?.month ?? 0);
  const [picked, setPicked] = useState<number | null>(null);
  const selected = balances[picked ?? fallback] ?? balances[0];

  const data = balances.map((item) => ({
    label: MONTH_LABELS[item.month],
    personalBalance: item.personalBalance,
    businessBalance: item.businessBalance,
    real: item.real,
    personalIncome: item.personalIncome,
    businessIncome: item.businessIncome,
    personalOut: -item.personalSpend,
    businessOut: -item.businessSpend,
    planAccumulated: item.planAccumulated,
    realAccumulated: item.realAccumulated,
  }));

  const description =
    view === "balance"
      ? "Balance planeado de cada mes separado en personal y negocio, con el ahorro real del mes"
      : view === "flows"
        ? "Ingresos y gastos planeados de cada mes separados en personal y negocio"
        : "Dinero total acumulado según el plan contra el real";

  return (
    <section className="surface p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-zinc-100">{TITLES[view].title}</h2>
          <p className="mt-0.5 text-xs text-zinc-500">{TITLES[view].hint}</p>
        </div>
        <SegmentedControl ariaLabel="Qué muestra la gráfica" size="sm" options={VIEWS} value={view} onChange={setView} />
      </div>
      <div className="mb-2">
        <Legend view={view} />
      </div>

      <div className="h-72 w-full" role="img" aria-label={description}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 640, height: 288 }}>
          <ComposedChart
            data={data}
            margin={{ top: 10, right: 4, bottom: 0, left: 0 }}
            barGap={2}
            stackOffset="sign"
            onClick={(state) => {
              const index = MONTH_LABELS.indexOf(String(state?.activeLabel ?? ""));
              if (index >= 0) setPicked(index);
            }}
          >
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={6} />
            <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={compact} width={44} />
            <ReferenceLine y={0} stroke="rgba(255,255,255,0.28)" />
            <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={<ChartTooltip balances={balances} />} />
            {view === "balance" ? (
              <>
                <Bar dataKey="personalBalance" name="Personal" fill={PERSONAL} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
                <Bar dataKey="businessBalance" name="Negocio" fill={BUSINESS} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
                <Line dataKey="real" name="Real del mes" stroke="none" strokeWidth={0} dot={{ r: 4.5, fill: REAL, stroke: "#0b0b0d", strokeWidth: 2 }} activeDot={false} connectNulls={false} isAnimationActive={false} />
              </>
            ) : null}
            {view === "flows" ? (
              <>
                <Bar dataKey="personalIncome" name="Entra · personal" stackId="mes" fill={PERSONAL} stroke="#0b0b0d" strokeWidth={1} maxBarSize={22} isAnimationActive={false} />
                <Bar dataKey="businessIncome" name="Entra · negocio" stackId="mes" fill={BUSINESS} stroke="#0b0b0d" strokeWidth={1} maxBarSize={22} isAnimationActive={false} />
                <Bar dataKey="personalOut" name="Sale · personal" stackId="mes" fill={PERSONAL} fillOpacity={0.55} stroke="#0b0b0d" strokeWidth={1} maxBarSize={22} isAnimationActive={false} />
                <Bar dataKey="businessOut" name="Sale · negocio" stackId="mes" fill={BUSINESS} fillOpacity={0.55} stroke="#0b0b0d" strokeWidth={1} maxBarSize={22} isAnimationActive={false} />
              </>
            ) : null}
            {view === "total" ? (
              <>
                <Line type="linear" dataKey="planAccumulated" name="Según el plan" stroke={PLAN_LINE} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
                <Line type="linear" dataKey="realAccumulated" name="Real" stroke={PERSONAL} strokeWidth={2.5} dot={{ r: 3.5, fill: "#0b0b0d", stroke: PERSONAL, strokeWidth: 2 }} connectNulls={false} isAnimationActive={false} />
              </>
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 border-t border-white/[0.05] pt-4" aria-live="polite">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold capitalize text-zinc-100">
            {MONTH_NAMES[selected.month]}
            {selected.month === currentMonth ? <span className="ml-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold normal-case text-sky-200">En curso</span> : null}
          </h3>
          <label className="flex items-center gap-2 text-xs text-zinc-500">
            Ver otro mes
            <select
              value={selected.month}
              onChange={(event) => setPicked(Number(event.target.value))}
              className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-xs capitalize text-zinc-200"
            >
              {balances.map((item) => (
                <option key={item.month} value={item.month}>
                  {MONTH_NAMES[item.month]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Part color={PERSONAL} title="Personal" income={selected.personalIncome} spend={selected.personalSpend} balance={selected.personalBalance} />
          <Part color={BUSINESS} title="Negocio" income={selected.businessIncome} spend={selected.businessSpend} balance={selected.businessBalance} />
          <div className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-300">Total del mes</p>
            <dl className="space-y-1 text-[13px]">
              <Row label="Plan" value={signed(selected.net)} tone={balanceTone(selected.net)} strong />
              <Row
                label="Real"
                value={selected.real === null ? "Sin registrar" : signed(selected.real)}
                tone={selected.real === null ? "text-zinc-500" : balanceTone(selected.real)}
                strong
              />
              <Row
                label="Diferencia"
                value={selected.real === null ? "—" : signed(selected.real - selected.net)}
                tone={selected.real === null ? "text-zinc-500" : balanceTone(selected.real - selected.net)}
              />
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
