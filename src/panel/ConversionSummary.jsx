import { createContext, useContext, useEffect, useState } from 'react';
import { CalendarRange, ChevronDown, Info } from 'lucide-react';
import { Popover } from 'radix-ui';
import { Field } from '@/components/Field.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { amountHint, formatDate, formatMoney } from '@/lib/format.js';
import { funnelMetrics } from '@/lib/funnel-metrics.js';
import { adDraftFrom, parseAdDraft } from '@/lib/ad-totals.js';
import { groupSources } from '../../shared/attribution.js';

const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 2 });
const stagePercent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 });
const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

// Open/closed state of «Métricas de Meta Ads», shared by the page so it survives period changes.
export const MetaDisclosure = createContext(null);

function Metric({ label, value, formula, children, featured = false }) {
  return <div className={featured ? 'min-w-0 rounded-xl bg-muted px-4 pb-4 pt-2' : 'min-w-0 border-t pb-2 pt-1'}>
    <dt className="flex items-center justify-between gap-1 text-sm font-medium">
      {label}
      <Popover.Root>
        <Popover.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label={'Cómo interpretar ' + label} className="text-muted-foreground"><Info aria-hidden="true" /></Button>
        </Popover.Trigger>
        <Popover.Portal><Popover.Content sideOffset={4} collisionPadding={12} aria-label={label}
          className="z-50 w-72 max-w-[calc(100vw-1.5rem)] space-y-2 rounded-lg border bg-popover p-4 text-sm leading-5 text-popover-foreground shadow-lg">
          <p className="font-semibold">{formula}</p><p>{children}</p>
          <Popover.Arrow className="fill-popover" />
        </Popover.Content></Popover.Portal>
      </Popover.Root>
    </dt>
    <dd className="break-words text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</dd>
  </div>;
}

function BreakEven({ metrics, money, spend, mixed, purchases }) {
  const { cpa, ticket, targetConversion, requiredSales, maxVisitCost } = metrics;
  return <section className="space-y-3" aria-label="Metas para cubrir publicidad">
    <h3 className="text-lg font-semibold">Metas para cubrir publicidad</h3>
    <p className="text-sm leading-6">{mixed
      ? 'Hay cobros en varias monedas. Para calcular un punto de equilibrio necesitás la facturación completa en una moneda común.'
      : ticket == null || ticket === 0
        ? 'Para estimar las metas hace falta al menos un pedido principal pagado y facturación positiva en este período.'
        : <>Por cada pedido principal ingresaron <strong>{money(ticket)}</strong> en promedio. {cpa != null && <>La publicidad costó <strong>{money(cpa)}</strong> por pedido. </>}
          Para cubrir también comisiones y otros costos, el CPA tiene que ser menor que ese ingreso.</>}</p>
    <dl className="grid gap-x-5 sm:grid-cols-2 lg:grid-cols-4">
      <Metric label="CPA máximo" value={money(ticket)} formula="Facturación ÷ compras principales">Es el ingreso medio por pedido, incluidas las ofertas post-compra. Si el CPA supera este importe, la facturación no alcanza para cubrir publicidad.</Metric>
      <Metric label="Conversión necesaria" value={targetConversion == null ? '—' : percent.format(targetConversion)} formula="Costo por visita ÷ ingreso medio por pedido">Porcentaje de visitas que tendrían que comprar si mantenés el costo por visita y el ingreso por pedido actuales.</Metric>
      <Metric label="Ventas necesarias" value={requiredSales == null ? '—' : number.format(requiredSales)} formula="Gasto ÷ ingreso medio por pedido">Cantidad total de pedidos para cubrir el gasto del período al ingreso medio actual. Se redondea hacia arriba a una venta entera.</Metric>
      <Metric label="Costo máximo por visita" value={money(maxVisitCost)} formula="Conversión actual × ingreso medio por pedido">Si la conversión y el ingreso por pedido se mantienen, este es el máximo que podés gastar por cada visita a la landing.</Metric>
    </dl>
    {targetConversion > 1 && <p className="text-sm">La conversión necesaria supera el 100 %. Con una compra por visita, también tendrías que bajar su costo o aumentar el ingreso por pedido.</p>}
    {spend > 0 && ticket > 0 && <p className="text-sm">{metrics.roas >= 1
      ? 'La facturación del período cubre el gasto publicitario ingresado.'
      : `Con el mismo ingreso medio por pedido, faltan ${number.format(requiredSales - purchases)} para cubrir el gasto. Podés bajar el costo por visita, aumentar la conversión o combinar ambas mejoras.`}</p>}
  </section>;
}

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function relativeTime(now, at) {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes === 0) return 'ahora mismo';
  const unit = minutes < 60 ? 'minute' : minutes < 1440 ? 'hour' : 'day';
  const elapsed = unit === 'day' ? Math.floor(minutes / 1440) : unit === 'hour' ? Math.floor(minutes / 60) : minutes;
  return new Intl.RelativeTimeFormat('es').format(-elapsed, unit);
}

const adFields = [
  ['impressions', 'Impresiones'],
  ['clicks', 'Clics en el enlace'],
];

// Saved totals of the current scope, so the last save is visible from every period.
function SavedTotals({ row, label }) {
  const now = useNow();
  const parts = [row.spend && formatMoney(row.spend.amount, row.spend.currency), ...adFields.map(([field, name]) => row[field] != null && `${number.format(row[field])} ${name.toLowerCase()}`)].filter(Boolean);
  return <div className="rounded-xl border p-4">
    <p className="text-sm font-medium">Datos de Meta guardados · {label}</p>
    <time className="my-1 block text-2xl font-semibold tracking-tight first-letter:uppercase sm:text-3xl" dateTime={new Date(row.updatedAt).toISOString()}>{relativeTime(now, row.updatedAt)}</time>
    <p className="text-sm text-muted-foreground">{parts.join(' · ')} · {formatDate(row.updatedAt)}</p>
  </div>;
}

// Spend, impressions and clicks from Ads Manager: always the saved totals of the store or
// campaign since it started (the floating bar saves them), whatever the period. Only
// «Todo el historial» uses them in the calculations, because they cover those same dates.
// Landing page views are not typed: they are the page views of the landing and the quiz
// measured by the store in the period.
function AdTotalsForm({ draft, spendCurrency, currencyOptions, invalid, disabled, lifetime, onChange, onSpendCurrency, onShowLifetime, scopeLabel, visits }) {
  return <section className="space-y-4 rounded-xl border p-4 sm:p-5" aria-label="Datos de Meta Ads">
    <div className="space-y-1">
      <h3 className="text-base font-semibold">Datos de Meta Ads · {scopeLabel}</h3>
      <p className="text-sm leading-6 text-muted-foreground">Copiá del Administrador de anuncios los totales desde que empezó la tienda (o la campaña). Se guardan con el botón flotante «Guardar» y quedan para la próxima vez.</p>
      {!lifetime && <>
        <p className="text-sm leading-6 text-muted-foreground">Como son totales de todo el historial, los costos y el retorno con estos datos se calculan en «Todo el historial».</p>
        <Button variant="link" className="h-auto px-0" onClick={onShowLifetime}><CalendarRange aria-hidden="true" />Ver los costos en «Todo el historial»</Button>
      </>}
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Field label={`Gasto publicitario (${spendCurrency})`} hint={invalid.includes('spend') ? 'Ingresá un importe válido. ' + amountHint(spendCurrency) : amountHint(spendCurrency)}>
        {props => <Input {...props} inputMode="decimal" disabled={disabled} value={draft.spend} aria-invalid={invalid.includes('spend')} onChange={e => onChange('spend', e.target.value)} />}
      </Field>
      {adFields.map(([field, label]) => <Field key={field} label={label} hint={invalid.includes(field) ? 'Usá un número entero, sin signos ni separadores.' : undefined}>
        {props => <Input {...props} inputMode="numeric" disabled={disabled} value={draft[field]} aria-invalid={invalid.includes(field)} onChange={e => onChange(field, e.target.value)} />}
      </Field>)}
      <div className="space-y-2">
        <p className="text-sm font-medium">Visitas a la página de destino</p>
        <p className="flex h-9 items-center text-base font-semibold tabular-nums">{visits}</p>
        <p className="text-xs text-muted-foreground">Vistas de la landing y el quiz en este período. Se calculan solas.</p>
      </div>
    </div>
    {currencyOptions.length > 1 && <Field label="Moneda del gasto" className="max-w-48">{props =>
      <NativeSelect {...props} disabled={disabled} value={spendCurrency} onChange={e => onSpendCurrency(e.target.value)}>{currencyOptions.map(c => <option key={c}>{c}</option>)}</NativeSelect>}
    </Field>}
  </section>;
}

export default function ConversionSummary({ total, sources = [], currencies, investment }) {
  const [scope, setScope] = useState('');
  const localDisclosure = useState(false);
  const [metaOpen, setMetaOpen] = useContext(MetaDisclosure) ?? localDisclosure;
  const [selectedCode, setSelectedCode] = useState('');
  const campaigns = groupSources(sources, 'campaign').filter(row => row.key);
  const campaign = campaigns.find(row => row.key === scope);
  const scopeKey = campaign?.key ?? '';
  const scopeLabel = campaign ? campaign.name : 'toda la tienda';
  const { landingViews, checkoutViews, revenue } = campaign ?? total;
  const purchases = campaign ? campaign.purchases : total.checkoutPurchases;
  const codes = Object.keys(revenue).sort();
  const lifetime = Boolean(investment?.lifetime);
  const totals = investment?.totals;
  const saved = totals?.find(row => row.campaign === scopeKey) ?? null;
  const stored = investment?.drafts[scopeKey] ?? null;
  const baseOptions = codes.length ? codes : currencies;
  const options = [...new Set([...baseOptions, ...(investment ? [investment.currency] : []), ...(saved?.spend ? [saved.spend.currency] : []), ...(stored ? [stored.currency] : [])])];
  const savedCurrency = stored?.currency ?? saved?.spend?.currency;
  const code = options.includes(selectedCode) ? selectedCode : lifetime && savedCurrency && options.includes(savedCurrency) ? savedCurrency : options[0];
  const spendCurrency = savedCurrency ?? code;
  const draft = stored?.draft ?? adDraftFrom(saved);
  const { invalid, values: typed } = parseAdDraft(draft, spendCurrency);
  // The Meta totals cover the whole history, so only «Todo el historial» calculates with them.
  const values = lifetime ? typed : { spend: null, impressions: null, clicks: null };
  const spend = values.spend && spendCurrency === code ? values.spend.amount : null;

  function change(field, value) {
    investment.setDraft(scopeKey, { draft: { ...draft, [field]: value }, currency: spendCurrency, label: scopeLabel, base: stored?.base ?? saved?.updatedAt ?? null });
  }

  function changeSpendCurrency(currency) {
    investment.setDraft(scopeKey, { draft, currency, label: scopeLabel, base: stored?.base ?? saved?.updatedAt ?? null });
    setSelectedCode(currency);
  }

  const amount = revenue[code] ?? 0;
  const mixed = codes.some(currency => currency !== code);
  const m = funnelMetrics({ landingViews, checkoutViews, purchases, revenue: amount, spend, singleCurrency: !mixed });
  const money = value => value == null ? '—' : formatMoney(value, code);
  const rate = (value, formatter = stagePercent) => value == null ? '—' : formatter.format(value);
  const visits = number.format(landingViews), checkouts = number.format(checkoutViews), orders = number.format(purchases);
  const { impressions, clicks } = values;

  return <section className="dashboard-card space-y-6 p-5 sm:p-6" aria-label="Rendimiento del embudo">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-xl font-semibold tracking-tight">Rendimiento del embudo</h2>
      <div className="flex max-w-full flex-wrap items-end gap-3">
        {campaigns.length > 0 && <Field label="Campaña" className="min-w-0 max-w-full">{props =>
          <NativeSelect {...props} value={scopeKey} onChange={e => setScope(e.target.value)}>
            <option value="">Toda la tienda</option>
            {campaigns.map(row => <option key={row.key} value={row.key}>{row.name}{row.id && row.id !== row.name ? ' · ' + row.id : ''}</option>)}
          </NativeSelect>}
        </Field>}
        {options.length > 1 && <Field label="Moneda">{props =>
          <NativeSelect {...props} value={code} onChange={e => setSelectedCode(e.target.value)}>{options.map(c => <option key={c}>{c}</option>)}</NativeSelect>}
        </Field>}
      </div>
    </header>
    <div className="space-y-3">
      <dl className="grid gap-3 sm:grid-cols-2">
        <Metric featured label="Ingreso por visita a la landing" value={money(m.incomePerVisit)} formula={`Facturación (${money(amount)}) ÷ visitas a la landing (${visits})`}>Cuánto generó en promedio cada visita, contando pedidos principales y ofertas post-compra.</Metric>
        <Metric featured label="Conversión de visita a compra" value={rate(m.conversion, percent)} formula={`Compras principales (${orders}) ÷ visitas a la landing (${visits}) × 100`}>Cuántas compras pagas hubo por cada 100 visitas, contando el quiz como parte de la landing.</Metric>
      </dl>
      <p className="text-sm leading-6 text-muted-foreground">{visits} visitas a la landing (landing y quiz de esta tienda) · {checkouts} visitas al checkout · {orders} compras principales · {money(amount)} facturados en {code}.</p>
      {mixed && <p className="text-sm">Los importes de facturación y retorno consideran solo los cobros en {code}. Las visitas y compras abarcan todas las monedas.</p>}
    </div>
    <dl className="grid gap-x-5 sm:grid-cols-2">
      <Metric label="Paso de landing a checkout" value={rate(m.checkoutRate)} formula={`Visitas al checkout (${checkouts}) ÷ visitas a la landing (${visits}) × 100`}>Si una campaña trae visitas baratas y pocas llegan al checkout, compará la promesa del anuncio con la oferta que encuentran al entrar.</Metric>
      <Metric label="Paso de checkout a compra" value={rate(m.purchaseRate)} formula={`Compras principales (${orders}) ÷ visitas al checkout (${checkouts}) × 100`}>Si llegan al checkout y pocas personas compran, revisá cuántas intentan pagar y qué pagos se aprueban.</Metric>
    </dl>
    <p className="text-xs leading-5 text-muted-foreground">Los porcentajes comparan volúmenes del período. El checkout admite accesos directos. {campaign ? 'Esta vista usa las visitas y ventas atribuidas a la campaña seleccionada.' : 'El total incluye ventas de todos los canales.'}</p>
    <details className="group rounded-xl border" open={metaOpen} onToggle={e => setMetaOpen(e.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="space-y-0.5">
          <span className="block text-base font-semibold">Métricas de Meta Ads</span>
          <span className="block text-sm text-muted-foreground">{investment ? 'Gasto, costos, ROAS, CTR y metas para cubrir publicidad' : 'Los datos de Meta se guardan por tienda: cargalos en las analíticas de cada una'}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-6 border-t p-4 sm:p-5">
        {saved && <SavedTotals row={saved} label={scopeLabel} />}
        {/* The Meta totals are saved per store, so the report of all stores has no form. */}
        {investment && <AdTotalsForm draft={draft} spendCurrency={spendCurrency} currencyOptions={options} invalid={invalid} lifetime={lifetime}
          disabled={totals === undefined} scopeLabel={scopeLabel}
          onChange={change} onSpendCurrency={changeSpendCurrency} onShowLifetime={investment.showLifetime} visits={visits} />}
        <div className="space-y-3">
          <dl className="grid gap-x-5 sm:grid-cols-2 lg:grid-cols-3">
            <Metric label="Costo por visita a la landing" value={money(m.costPerVisit)} formula={`Gasto (${money(spend)}) ÷ visitas a la landing (${visits})`}>Cuánto gastaste en publicidad por cada visita registrada. Comparalo con el ingreso por visita para ver si esa visita cubre su costo.</Metric>
            <Metric label="Costo por compra (CPA)" value={money(m.cpa)} formula={`Gasto (${money(spend)}) ÷ compras principales (${orders})`}>Cuánto costó conseguir un pedido principal pagado. Comparalo con el CPA máximo para ver cuánto margen queda para otros costos.</Metric>
            <Metric label="ROAS estimado" value={m.roas == null ? '—' : number.format(m.roas) + '×'} formula={`Facturación (${money(amount)}) ÷ gasto (${money(spend)})`}>Cuánto facturaste por cada unidad monetaria invertida. A 1× cubrís exactamente la publicidad, antes de comisiones y otros costos.</Metric>
            <Metric label="Costo por visita al checkout" value={money(m.checkoutCost)} formula={`Gasto (${money(spend)}) ÷ visitas al checkout (${checkouts})`}>Cuánto gastaste por cada visita a la página de pago. Usalo para comparar cuánto le cuesta a cada campaña llevar gente hasta allí.</Metric>
            <Metric label="CTR del enlace" value={clicks != null && impressions > 0 ? percent.format(clicks / impressions) : '—'} formula="Clics en el enlace ÷ impresiones × 100">Indica cuántos clics recibió el enlace por cada 100 impresiones. Compará anuncios de la misma campaña para ver cuál invita mejor a entrar.</Metric>
            <Metric label="Visitas de destino por clic" value={clicks > 0 ? percent.format(landingViews / clicks) : '—'} formula={`Visitas a la página de destino (${visits}, landing y quiz) ÷ clics en el enlace × 100`}>Compara las visitas que midió la tienda con los clics que informa Meta. Si hay muchos clics y pocas visitas, comprobá el enlace, la carga en móvil y la medición de la página. Incluye visitas que no vienen de anuncios, así que puede superar el 100 %.</Metric>
          </dl>
          {values.spend && spendCurrency !== code && <p className="text-sm">El gasto está en {spendCurrency}. Elegí {spendCurrency} en «Moneda» para calcular los costos y el retorno.</p>}
          {lifetime && !values.spend && <p className="text-sm">Ingresá el gasto en «Datos de Meta Ads» para ver los costos y el retorno.</p>}
          {spend === 0 && <p className="text-sm">El gasto es cero. El ROAS se puede calcular cuando hay inversión publicitaria.</p>}
        </div>
        <BreakEven metrics={m} money={money} spend={spend} mixed={mixed} purchases={purchases} />
      </div>
    </details>
    <div className="space-y-2 border-t pt-4 text-sm leading-6">
      <h3 className="text-base font-semibold">Qué revisar en tus campañas</h3>
      <p>Compará el gasto, las visitas a la landing, las visitas al checkout y las compras de cada campaña en las mismas fechas.</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>Si una trae visitas baratas y pocas llegan al checkout, revisá si la landing cumple lo que promete el anuncio.</li>
        <li>Si ambas llegan al checkout a un costo parecido y pocas visitas terminan en compra, revisá los intentos de pago y las aprobaciones. Con pocas ventas, una compra más puede cambiar mucho los porcentajes.</li>
      </ul>
    </div>
  </section>;
}
