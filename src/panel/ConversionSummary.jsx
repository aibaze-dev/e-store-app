import { useEffect, useId, useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { Popover } from 'radix-ui';
import { ErrorAlert, Field } from '@/components/Field.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { amountHint, errorText, formatDate, formatMoney, fromMinor, toMinor } from '@/lib/format.js';
import { funnelMetrics } from '@/lib/funnel-metrics.js';
import { groupSources } from '../../shared/attribution.js';

const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 2 });
const stagePercent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 });
const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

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

const metaFields = [
  ['impressions', 'Impresiones'],
  ['clicks', 'Clics en el enlace'],
  ['views', 'Visitas a la página de destino'],
];

function metaCount(raw) {
  if (!/^\d+$/.test(raw ?? '')) return null;
  const count = Number(raw);
  return Number.isSafeInteger(count) ? count : null;
}

function MetaTraffic({ scope }) {
  const [drafts, setDrafts] = useState({});
  const draft = drafts[scope] ?? {};
  const impressions = metaCount(draft.impressions);
  const clicks = metaCount(draft.clicks);
  const views = metaCount(draft.views);
  return <details className="border-t pt-3">
    <summary className="w-fit cursor-pointer py-3 text-base font-semibold">Datos de Meta Ads (opcional)</summary>
    <div className="space-y-4 py-2">
      <p className="text-sm leading-6 text-muted-foreground">En el Administrador de anuncios, copiá las columnas que tengas para las mismas fechas y campañas. Podés dejar cualquiera en blanco.</p>
      <div className="grid gap-4 sm:grid-cols-3">{metaFields.map(([key, label]) => {
        const raw = draft[key] ?? '';
        const invalid = raw !== '' && metaCount(raw) == null;
        return <Field key={key} label={label} hint={invalid ? 'Usá un número entero, sin signos ni separadores.' : undefined}>
          {props => <Input {...props} inputMode="numeric" value={raw} aria-invalid={invalid}
            onChange={event => {
              const value = event.target.value;
              setDrafts(previous => ({ ...previous, [scope]: { ...previous[scope], [key]: value } }));
            }} />}
        </Field>;
      })}</div>
      <dl className="grid gap-x-5 sm:grid-cols-2">
        <Metric label="CTR del enlace" value={clicks != null && impressions > 0 ? percent.format(clicks / impressions) : '—'} formula="Clics en el enlace ÷ impresiones × 100">Indica cuántos clics recibió el enlace por cada 100 impresiones. Compará anuncios de la misma campaña para ver cuál invita mejor a entrar.</Metric>
        <Metric label="Visitas de destino por clic" value={views != null && clicks > 0 ? percent.format(views / clicks) : '—'} formula="Visitas a la página de destino en Meta ÷ clics en el enlace × 100">Compara los dos conteos de Meta. Si hay muchos clics y pocas visitas registradas, comprobá el enlace, la carga en móvil y la medición de la página.</Metric>
      </dl>
    </div>
  </details>;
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

function SavedInvestment({ saved }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const minutes = Math.max(0, Math.floor((now - saved.updatedAt) / 60_000));
  const unit = minutes < 60 ? 'minute' : minutes < 1440 ? 'hour' : 'day';
  const elapsed = unit === 'day' ? Math.floor(minutes / 1440) : unit === 'hour' ? Math.floor(minutes / 60) : minutes;
  const relative = minutes === 0 ? 'Ahora mismo' : new Intl.RelativeTimeFormat('es').format(-elapsed, unit);
  return <div className="rounded-xl border p-4">
    <p className="text-sm font-medium">Última actualización de la inversión histórica</p>
    <time className="my-1 block text-3xl font-semibold tracking-tight sm:text-4xl" dateTime={new Date(saved.updatedAt).toISOString()}>{relative}</time>
    <p className="text-sm text-muted-foreground">{formatMoney(saved.amount, saved.currency)} guardados · {formatDate(saved.updatedAt)}</p>
  </div>;
}

export default function ConversionSummary({ total, sources = [], currencies, investment }) {
  const id = useId();
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [scope, setScope] = useState('');
  const [selectedCode, setSelectedCode] = useState('');
  const [inputs, setInputs] = useState({});
  const campaigns = groupSources(sources, 'campaign').filter(row => row.key);
  const campaign = campaigns.find(row => row.key === scope);
  const { landingViews, checkoutViews, revenue } = campaign ?? total;
  const purchases = campaign ? campaign.purchases : total.checkoutPurchases;
  const codes = Object.keys(revenue).sort();
  const saved = investment?.saved;
  const options = [...new Set([...(codes.length ? codes : currencies), ...(!campaign && investment ? [investment.currency, ...(saved ? [saved.currency] : [])] : [])])];
  const preferred = !campaign && investment?.lifetime && saved ? saved.currency : options[0];
  const code = options.includes(selectedCode) ? selectedCode : preferred;
  const inputKey = JSON.stringify([campaign?.key ?? '', code]);
  const useSaved = !campaign && investment?.lifetime && saved?.currency === code;
  const savedValue = saved?.currency === code ? fromMinor(saved.amount, code) || '0' : '';
  const baseSpend = inputs[inputKey] ?? (useSaved ? savedValue : '');
  const open = editor?.key === inputKey;
  const rawSpend = open && !editor.total ? editor.value : baseSpend;
  const parsed = toMinor(rawSpend, code);
  const spend = Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
  const editAmount = open ? toMinor(editor.value, code) : NaN;
  const validEdit = Number.isSafeInteger(editAmount) && editAmount >= 0;
  const amount = revenue[code] ?? 0;
  const mixed = codes.some(currency => currency !== code);
  const m = funnelMetrics({ landingViews, checkoutViews, purchases, revenue: amount, spend, singleCurrency: !mixed });
  const money = value => value == null ? '—' : formatMoney(value, code);
  const rate = (value, formatter = stagePercent) => value == null ? '—' : formatter.format(value);
  const visits = number.format(landingViews), checkouts = number.format(checkoutViews), orders = number.format(purchases);

  function edit() {
    setError('');
    setEditor({ key: inputKey, value: baseSpend, total: Boolean(useSaved && inputs[inputKey] == null), updatedAt: saved?.updatedAt ?? null });
  }

  function leaveScope() {
    if (open && !editor.total) setInputs(previous => ({ ...previous, [inputKey]: editor.value }));
    setEditor(null);
  }

  async function calculate(event) {
    event.preventDefault();
    if (!validEdit || busy) return;
    setError('');
    if (editor.total) {
      setBusy(true);
      try {
        await investment.save(editAmount, code, editor.updatedAt);
        setInputs(previous => ({ ...previous, [inputKey]: undefined }));
      } catch (cause) {
        setError(errorText(cause, 'No se pudo guardar el gasto. Volvé a intentar.'));
        return;
      } finally { setBusy(false); }
    } else {
      setInputs(previous => ({ ...previous, [inputKey]: editor.value }));
    }
    setEditor(null);
  }

  return <section className="dashboard-card space-y-6 p-5 sm:p-6" aria-label="Rendimiento del embudo">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <h2 className="text-xl font-semibold tracking-tight">Rendimiento del embudo</h2>
      <div className="flex max-w-full flex-wrap items-end gap-3">
        {campaigns.length > 0 && <Field label="Campaña" className="min-w-0 max-w-full">{props =>
          <NativeSelect {...props} disabled={busy} value={campaign?.key ?? ''} onChange={e => { leaveScope(); setScope(e.target.value); }}>
            <option value="">Todo el período</option>
            {campaigns.map(row => <option key={row.key} value={row.key}>{row.name}{row.id && row.id !== row.name ? ' · ' + row.id : ''}</option>)}
          </NativeSelect>}
        </Field>}
        {options.length > 1 && <Field label="Moneda">{props =>
          <NativeSelect {...props} disabled={busy} value={code} onChange={e => { leaveScope(); setSelectedCode(e.target.value); }}>{options.map(c => <option key={c}>{c}</option>)}</NativeSelect>}
        </Field>}
        {!open && <Button variant="outline" aria-expanded={false} aria-controls={id} onClick={edit}><Calculator aria-hidden="true" />Calcular ROAS</Button>}
      </div>
    </header>
    {saved && !campaign && <SavedInvestment saved={saved} />}
    {open && <form id={id} onSubmit={calculate} className="space-y-3" aria-busy={busy}>
      <Field label={`Gasto publicitario ${editor.total ? 'histórico de la tienda' : campaign ? 'de esta campaña' : 'total del período'} (${code})`} hint={editor.value && !validEdit ? 'Ingresá un importe válido. ' + amountHint(code) : amountHint(code)} className="max-w-md">
        {props => <Input {...props} autoFocus disabled={busy} inputMode="decimal" value={editor.value} aria-invalid={Boolean(editor.value && !validEdit)} onChange={e => setEditor({ ...editor, value: e.target.value })} />}
      </Field>
      {investment && !campaign && <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" className="size-5" checked={editor.total} disabled={busy} onChange={e => setEditor({ ...editor, total: e.target.checked,
          value: e.target.checked && !editor.value ? savedValue : editor.value })} />
        Este importe es el total invertido en esta tienda desde el inicio.
      </label>}
      {editor.total && <p className="text-sm text-muted-foreground">Al calcular, se guardará este total en la tienda y se usará con las ventas y visitas de todo su historial.</p>}
      <ErrorAlert>{error}</ErrorAlert>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy || !validEdit}><Calculator aria-hidden="true" />{busy ? 'Guardando…' : 'Calcular ROAS'}</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setEditor(null)}>Cancelar</Button>
      </div>
    </form>}
    <div className="space-y-3">
      <dl className="grid gap-3 sm:grid-cols-3">
        <Metric featured label="Costo por visita a la landing" value={money(m.costPerVisit)} formula={`Gasto (${money(spend)}) ÷ visitas a la landing (${visits})`}>Cuánto gastaste en publicidad por cada visita registrada. Comparalo con el ingreso por visita para ver si esa visita cubre su costo.</Metric>
        <Metric featured label="Ingreso por visita a la landing" value={money(m.incomePerVisit)} formula={`Facturación (${money(amount)}) ÷ visitas a la landing (${visits})`}>Cuánto generó en promedio cada visita, contando pedidos principales y ofertas post-compra.</Metric>
        <Metric featured label="Conversión de visita a compra" value={rate(m.conversion, percent)} formula={`Compras principales (${orders}) ÷ visitas a la landing (${visits}) × 100`}>Cuántas compras pagas hubo por cada 100 visitas, contando el quiz como parte de la landing.</Metric>
      </dl>
      <p className="text-sm leading-6 text-muted-foreground">{visits} visitas a la landing · {checkouts} visitas al checkout · {orders} compras principales · {money(amount)} facturados en {code}.</p>
      {spend == null && <p className="text-sm">Ingresá el gasto en «Calcular ROAS» para ver los costos y el retorno.</p>}
      {spend === 0 && <p className="text-sm">El gasto es cero. El ROAS se puede calcular cuando hay inversión publicitaria.</p>}
      {mixed && <p className="text-sm">Los importes de facturación y retorno consideran solo los cobros en {code}. Las visitas y compras abarcan todas las monedas.</p>}
    </div>
    <dl className="grid gap-x-5 sm:grid-cols-2 lg:grid-cols-3">
      <Metric label="Costo por compra (CPA)" value={money(m.cpa)} formula={`Gasto (${money(spend)}) ÷ compras principales (${orders})`}>Cuánto costó conseguir un pedido principal pagado. Comparalo con el CPA máximo para ver cuánto margen queda para otros costos.</Metric>
      <Metric label="ROAS estimado" value={m.roas == null ? '—' : number.format(m.roas) + '×'} formula={`Facturación (${money(amount)}) ÷ gasto (${money(spend)})`}>Cuánto facturaste por cada unidad monetaria invertida. A 1× cubrís exactamente la publicidad, antes de comisiones y otros costos.</Metric>
      <Metric label="Costo por visita al checkout" value={money(m.checkoutCost)} formula={`Gasto (${money(spend)}) ÷ visitas al checkout (${checkouts})`}>Cuánto gastaste por cada visita a la página de pago. Usalo para comparar cuánto le cuesta a cada campaña llevar gente hasta allí.</Metric>
      <Metric label="Paso de landing a checkout" value={rate(m.checkoutRate)} formula={`Visitas al checkout (${checkouts}) ÷ visitas a la landing (${visits}) × 100`}>Si una campaña trae visitas baratas y pocas llegan al checkout, compará la promesa del anuncio con la oferta que encuentran al entrar.</Metric>
      <Metric label="Paso de checkout a compra" value={rate(m.purchaseRate)} formula={`Compras principales (${orders}) ÷ visitas al checkout (${checkouts}) × 100`}>Si llegan al checkout y pocas personas compran, revisá cuántas intentan pagar y qué pagos se aprueban.</Metric>
    </dl>
    <p className="text-xs leading-5 text-muted-foreground">Los porcentajes comparan volúmenes del período. El checkout admite accesos directos. {campaign ? 'Esta vista usa las visitas y ventas atribuidas a la campaña seleccionada.' : 'El total incluye ventas de todos los canales.'}</p>
    <BreakEven metrics={m} money={money} spend={spend} mixed={mixed} purchases={purchases} />
    <MetaTraffic scope={campaign?.key ?? ''} />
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
