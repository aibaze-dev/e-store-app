import { useEffect, useState } from 'react';
import { useAction, useConvexAuth, useMutation, useQuery } from 'convex/react';
import { BarChart3, CalendarDays, LoaderCircle, RefreshCw, Save } from 'lucide-react';
import GlobalAnalyticsResults from './GlobalAnalyticsResults.jsx';
import RecentSales from './RecentSales.jsx';
import LiveAnalytics from './LiveAnalytics.jsx';
import PeriodAnalytics from './PeriodAnalytics.jsx';
import AnalyticsCharts from './AnalyticsCharts.jsx';
import CampaignAnalytics from './CampaignAnalytics.jsx';
import { MetaDisclosure } from './ConversionSummary.jsx';
import { api } from '@/lib/api.js';
import { errorText, formatDate } from '@/lib/format.js';
import business from '@/config/businessData.json';
import { dateKey, shiftDate, validRange } from '../../shared/analytics.js';
import { parseAdDraft, sameAsSaved } from '@/lib/ad-totals.js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, ErrorAlert, Field, PageSkeleton } from '@/components/Field.jsx';
import { useStoreWorkspace } from './StoreWorkspace.jsx';

const number = value => new Intl.NumberFormat(business.locale).format(value);
function presetRange(days) {
  const to = dateKey(Date.now(), business.timeZone);
  return { from: shiftDate(to, 1 - days), to };
}
// Business days are YYYY-MM-DD keys already in business.timeZone; noon UTC keeps the same date.
const dayFormat = new Intl.DateTimeFormat(business.locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dayLabel = day => dayFormat.format(new Date(`${day}T12:00:00Z`));
const rangeLabel = (from, to) => from === to ? dayLabel(from) : `${dayLabel(from)} — ${dayLabel(to)}`;

// One line under the buttons so each period says exactly which dates it covers.
function periodNote(preset, custom, valid) {
  if (preset === '12h') return 'Las 12 horas anteriores a este momento, hora por hora. Se actualiza cada minuto.';
  if (preset === '1') return `${dayLabel(presetRange(1).to)}, desde las 00:00. Se actualiza cada minuto.`;
  if (preset === 'all') return 'Desde el día en que se creó la tienda hasta hoy. Es el único período que usa los datos de Meta guardados (gasto, impresiones, clics y visitas).';
  if (preset === 'custom') return valid ? `Del ${dayLabel(custom.from)} al ${dayLabel(custom.to)}, ambos incluidos.` : '';
  const { from, to } = presetRange(Number(preset));
  return `Del ${dayLabel(from)} al ${dayLabel(to)}, hoy incluido.`;
}

export function AnalyticsResults({ data, currency, investment }) {
  const { total } = data;
  const count = (uniques, views) => views > 0 && uniques === 0 ? '—' : number(uniques);
  const cards = [
    { label: 'Personas en tu tienda', value: count(total.uniques, total.views), note: 'Total del período, sin repetir entre páginas ni días' },
    { label: 'Vieron la landing', value: count(total.landingUniques, total.landingViews), note: 'Personas que llegaron a tu oferta' },
    { label: 'Llegaron al checkout', value: count(total.checkoutUniques, total.checkoutViews), note: 'Personas que abrieron el checkout' },
  ];
  return <div className="space-y-6">
    <PeriodAnalytics data={data} currency={currency} investment={investment} />
    <CampaignAnalytics sources={data.sources} currency={currency} />
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">Audiencia del período</h2>
      <div className="grid gap-4 sm:grid-cols-3">{cards.map(card => <section key={card.label} className="dashboard-card space-y-2 p-5">
        <h3 className="text-sm font-medium text-muted-foreground">{card.label}</h3>
        <p className="text-2xl font-semibold tabular-nums">{card.value}</p>
        <p className="text-xs leading-5 text-muted-foreground">{card.note}</p>
      </section>)}</div>
    </div>
    {total.unknownIpViews > 0 && total.uniques > 0 && <p className="rounded-xl border bg-card p-4 text-sm leading-6">Hay actividad que no pudimos incluir en la estimación de personas.</p>}
    {total.views === 0 ? <EmptyState title="No hay visitas registradas en este período">
      <p>El historial de visitas empieza cuando se activa esta medición. Las compras se muestran aunque no haya visitas registradas.</p>
    </EmptyState> : total.uniques === 0 ? <EmptyState title="Todavía no podemos estimar cuántas personas llegaron">
      <p>Hay actividad registrada, pero falta información para distinguir a los visitantes.</p>
    </EmptyState> : null}
    {data.days && (total.views > 0 || total.purchases > 0) && <>
      <details className="dashboard-card p-5"><summary className="cursor-pointer text-sm font-medium">Ver evolución diaria de la audiencia</summary><div className="mt-4"><AnalyticsCharts data={data} /></div></details>
      <section className="dashboard-card p-5 sm:p-6" aria-label="Detalle diario de personas y compras">
        <details><summary className="cursor-pointer text-sm font-medium">Ver personas y compras por día</summary>
          <div className="mt-4 max-h-96 overflow-auto"><Table><TableHeader><TableRow><TableHead>Fecha</TableHead><TableHead>En la tienda</TableHead><TableHead>En la landing</TableHead><TableHead>En el checkout</TableHead><TableHead>Compras pagadas</TableHead></TableRow></TableHeader>
            <TableBody>{data.days.map(day => <TableRow key={day.day}><TableCell className="whitespace-nowrap">{day.day}</TableCell><TableCell>{count(day.uniques, day.views)}</TableCell><TableCell>{count(day.landingUniques, day.landingViews)}</TableCell><TableCell>{count(day.checkoutUniques, day.checkoutViews)}</TableCell><TableCell className="font-semibold text-[var(--order-paid)]">{day.purchases === undefined ? '—' : number(day.purchases)}</TableCell></TableRow>)}</TableBody>
          </Table></div>
        </details>
      </section>
    </>}
    <div className="space-y-2 text-xs leading-6 text-muted-foreground">
      <details><summary className="w-fit cursor-pointer">Cómo estimamos las personas</summary>
        <p className="mt-2 max-w-3xl">Usamos la IP para reconocer visitantes sin contar sus recargas. Es una aproximación: varias personas pueden compartir una IP y una persona puede cambiar de conexión. El total del período cuenta cada identificador una sola vez, aunque aparezca en varios días o páginas.</p>
      </details>
      <p>Ventas y facturación incluyen las ofertas post-compra. Los importes se agrupan por moneda y fecha de pago confirmado.</p>
    </div>
  </div>;
}

const periods = [
  ['12h', 'Últimas 12 horas'], ['1', 'Hoy'], ['7', 'Últimos 7 días'], ['30', 'Últimos 30 días'], ['all', 'Todo el historial'], ['custom', 'Personalizado'],
];
// The global report has no 12-hour view and no store to take a start date from.
const globalPeriods = periods.filter(([key]) => key !== '12h' && key !== 'all');

function PeriodReport({ store, globalView, preset, from, to, adTotals }) {
  const lifetime = preset === 'all';
  const globalReport = useAction(api.analytics.globalReport);
  const storeId = store?._id;
  const daily = useAction(api.analytics.report);
  const rolling = useAction(api.analytics.rollingActivity);
  const [result, setResult] = useState({ data: null, error: '' });
  const [retry, setRetry] = useState(0);
  const hourly = preset === '12h';
  useEffect(() => {
    let active = true;
    let pending = false;
    async function load() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const range = preset === 'custom' ? { from, to } : hourly || lifetime ? null : presetRange(Number(preset));
        const singleDay = range && range.from === range.to;
        let data;
        if (globalView) data = await globalReport(range);
        else if (hourly || singleDay) data = await rolling({ storeId, ...(singleDay ? { day: range.from } : {}) });
        else data = await daily({ storeId, ...range });
        if (active) setResult({ data, error: '' });
      } catch (error) {
        if (active) setResult({ data: null, error: errorText(error, 'No se pudieron cargar las analíticas del período.') });
      } finally {
        pending = false;
      }
    }
    load();
    const timer = hourly || preset === '1' ? window.setInterval(load, 60_000) : undefined;
    document.addEventListener('visibilitychange', load);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [globalView, globalReport, daily, rolling, storeId, hourly, lifetime, preset, from, to, retry]);
  const { data, error } = result;
  return <>
    {error ? <div className="space-y-3"><ErrorAlert>{error}</ErrorAlert><Button variant="outline" onClick={() => setRetry(value => value + 1)}>Volver a intentar</Button></div>
      : data ? <>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">{hourly ? 'Últimas 12 horas' : data.day ? dayLabel(data.day) : (lifetime ? 'Todo el historial · ' : '') + rangeLabel(data.days[0].day, data.days.at(-1).day)}</h2>
          <p className="text-xs text-muted-foreground">Actualizado {formatDate(data.asOf)} · {business.timeZone}</p>
        </div>
        {globalView ? <GlobalAnalyticsResults data={data} /> : <AnalyticsResults data={data} currency={store.currency} investment={{ ...adTotals, lifetime, currency: store.currency }} />}
      </> : <PageSkeleton label="Calculando las métricas del período" />}
  </>;
}

// Floating bar shown while the Meta totals of «Todo el historial» have unsaved changes. It
// stays across periods, so changing the period never drops what was typed.
function AdTotalsSaveBar({ drafts, totals, storeId, onSaved, onDiscard }) {
  const save = useMutation(api.adTotals.save);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const entries = Object.entries(drafts);
  const parsed = entries.map(([campaign, entry]) => ({ campaign, entry, ...parseAdDraft(entry.draft, entry.currency) }));
  const invalid = parsed.some(row => row.invalid.length);
  async function saveAll() {
    if (busy || invalid) return;
    setBusy(true);
    setError('');
    try {
      for (const { campaign, entry, values } of parsed) {
        await save({ storeId, campaign, ...values, expectedUpdatedAt: entry.base });
        onSaved(campaign);
      }
    } catch (cause) {
      setError(errorText(cause, 'No se pudieron guardar los datos de Meta. Volvé a intentar.'));
    } finally { setBusy(false); }
  }
  const names = entries.map(([, entry]) => entry.label).join(', ');
  return <div className="analytics-save-bar" role="region" aria-label="Datos de Meta sin guardar">
    <p className="min-w-0 flex-1 text-sm leading-5" role="status">{error
      ? <span className="text-destructive">{error}</span>
      : invalid ? 'Corregí los campos marcados en «Datos de Meta Ads» para guardar.'
        : <>Cambios sin guardar en los datos de Meta: <strong>{names}</strong>.</>}</p>
    <div className="flex gap-2">
      <Button variant="ghost" disabled={busy} onClick={() => { setError(''); onDiscard(); }}>Descartar</Button>
      <Button disabled={busy || invalid || totals === undefined} onClick={saveAll}>{busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}{busy ? 'Guardando…' : 'Guardar'}</Button>
    </div>
  </div>;
}

export default function StoreAnalyticsPage({ globalView = false }) {
  const { store } = useStoreWorkspace();
  const { isAuthenticated } = useConvexAuth();
  const [preset, setPreset] = useState('7');
  const [custom, setCustom] = useState(() => presetRange(7));
  const [refresh, setRefresh] = useState(0);
  const metaDisclosure = useState(false);
  const totals = useQuery(api.adTotals.list, !globalView && store && isAuthenticated ? { storeId: store._id } : 'skip');
  // Unsaved Meta totals of «Todo el historial», per campaign ('' = toda la tienda).
  const [adDrafts, setAdDrafts] = useState({});
  const pendingDrafts = Object.fromEntries(Object.entries(adDrafts).filter(([campaign, entry]) => {
    const { invalid, values } = parseAdDraft(entry.draft, entry.currency);
    return invalid.length || !sameAsSaved(values, totals?.find(row => row.campaign === campaign));
  }));
  const unsaved = Object.keys(pendingDrafts).length > 0;
  useEffect(() => {
    if (!unsaved) return;
    const warn = event => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);
  const adTotals = {
    totals, drafts: adDrafts, showLifetime: () => setPreset('all'),
    // Typing the saved values back drops the draft, so the bar only counts real changes.
    setDraft: (campaign, entry) => setAdDrafts(previous => {
      const { invalid, values } = parseAdDraft(entry.draft, entry.currency);
      if (invalid.length || !sameAsSaved(values, totals?.find(row => row.campaign === campaign))) return { ...previous, [campaign]: entry };
      const { [campaign]: _same, ...rest } = previous;
      return rest;
    }),
  };
  const historical = preset === 'custom';
  const valid = !historical || validRange(custom.from, custom.to);
  const from = historical ? custom.from : undefined;
  const to = historical ? custom.to : undefined;
  const availablePeriods = globalView ? globalPeriods : periods;
  const note = periodNote(preset, custom, valid);
  if (!globalView && !store) return <EmptyState title="Seleccioná una tienda para ver sus analíticas" />;
  return <div className={unsaved ? 'space-y-5 pb-28' : 'space-y-5'}>
    <header className="space-y-2"><p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-primary uppercase"><BarChart3 className="size-4" aria-hidden="true" />{globalView ? 'Recursos globales' : store.name}</p>
      <h1 className="text-3xl font-semibold tracking-tight">{globalView ? 'Analíticas generales' : 'Analíticas'}</h1>
      {globalView && <p className="text-sm leading-6 text-muted-foreground">Visitas y ventas de todas tus tiendas, con la facturación en la moneda original de cada pago.</p>}
    </header>
    <section aria-label="Seleccionar período" className="dashboard-card space-y-4 px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="flex items-center gap-2 text-sm font-semibold"><CalendarDays size={17} aria-hidden="true" />Período</span>
        <div role="group" aria-label="Período del informe" className="flex max-w-full flex-wrap gap-1">{availablePeriods.map(([key, label]) =>
          <Button key={key} variant={preset === key ? 'secondary' : 'ghost'} aria-pressed={preset === key} className="h-11 px-3 text-xs" onClick={() => setPreset(key)}>{label}</Button>
        )}</div>
        <Button className="ms-auto h-11" variant="ghost" disabled={!valid} onClick={() => setRefresh(value => value + 1)} aria-label="Actualizar período"><RefreshCw size={16} aria-hidden="true" /></Button>
      </div>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      {historical && <div className="grid gap-3 border-t pt-3 sm:grid-cols-2">
        <Field label="Desde">{props => <Input {...props} type="date" required value={custom.from} onChange={e => setCustom({ ...custom, from: e.target.value })} />}</Field>
        <Field label="Hasta">{props => <Input {...props} type="date" required value={custom.to} onChange={e => setCustom({ ...custom, to: e.target.value })} />}</Field>
      </div>}
      {!valid && <p role="alert" className="text-sm text-destructive">Elegí fechas válidas, en orden, con un máximo de 366 días.</p>}
    </section>
    {/* Live presence does not depend on the period, so it stays mounted while the period changes. */}
    {isAuthenticated && <LiveAnalytics storeId={globalView ? undefined : store._id} />}
    {isAuthenticated && globalView && <RecentSales />}
    {valid && (isAuthenticated ? <MetaDisclosure.Provider value={metaDisclosure}><PeriodReport key={[store?._id, preset, from, to, refresh].join('/')} store={store} globalView={globalView} preset={preset} from={from} to={to} adTotals={adTotals} /></MetaDisclosure.Provider> : <PageSkeleton label="Conectando con las analíticas" />)}
    {unsaved && <AdTotalsSaveBar drafts={pendingDrafts} totals={totals} storeId={store._id}
      onSaved={campaign => setAdDrafts(({ [campaign]: _saved, ...rest }) => rest)} onDiscard={() => setAdDrafts({})} />}
  </div>;
}
