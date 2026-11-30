import { useState } from 'react';
import { Field } from '@/components/Field.jsx';
import { NativeSelect } from '@/components/ui/native-select';
import { formatMoney } from '@/lib/format.js';
import { funnelMetrics } from '@/lib/funnel-metrics.js';
import { groupSources } from '../../shared/attribution.js';
import Metric from './AnalyticsMetric.jsx';

const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 2 });
const stagePercent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 });
const number = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

export default function ConversionSummary({ total, sources = [], currencies }) {
  const [scope, setScope] = useState('');
  const [selectedCode, setSelectedCode] = useState('');
  const campaigns = groupSources(sources, 'campaign').filter(row => row.key);
  const campaign = campaigns.find(row => row.key === scope);
  const scopeKey = campaign?.key ?? '';
  const { landingViews, checkoutViews, revenue } = campaign ?? total;
  const purchases = campaign ? campaign.purchases : total.checkoutPurchases;
  const codes = Object.keys(revenue).sort();
  const options = codes.length ? codes : currencies;
  const code = options.includes(selectedCode) ? selectedCode : options[0];
  const amount = revenue[code] ?? 0;
  const mixed = codes.some(currency => currency !== code);
  const m = funnelMetrics({ landingViews, checkoutViews, purchases, revenue: amount, singleCurrency: !mixed });
  const money = value => value == null ? '—' : formatMoney(value, code);
  const rate = (value, formatter = stagePercent) => value == null ? '—' : formatter.format(value);
  const visits = number.format(landingViews), checkouts = number.format(checkoutViews), orders = number.format(purchases);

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
      {mixed && <p className="text-sm">La facturación incluye los cobros en {code}. Las visitas y compras abarcan todas las monedas.</p>}
    </div>
    <dl className="grid gap-x-5 sm:grid-cols-2">
      <Metric label="Paso de landing a checkout" value={rate(m.checkoutRate)} formula={`Visitas al checkout (${checkouts}) ÷ visitas a la landing (${visits}) × 100`}>Si una campaña trae visitas baratas y pocas llegan al checkout, compará la promesa del anuncio con la oferta que encuentran al entrar.</Metric>
      <Metric label="Paso de checkout a compra" value={rate(m.purchaseRate)} formula={`Compras principales (${orders}) ÷ visitas al checkout (${checkouts}) × 100`}>Si llegan al checkout y pocas personas compran, revisá cuántas intentan pagar y qué pagos se aprueban.</Metric>
    </dl>
    <p className="text-xs leading-5 text-muted-foreground">Los porcentajes comparan volúmenes del período. El checkout admite accesos directos. {campaign ? 'Esta vista usa las visitas y ventas atribuidas a la campaña seleccionada.' : 'El total incluye ventas de todos los canales.'}</p>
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
