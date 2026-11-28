import { useQuery } from 'convex/react';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api.js';
import { formatMoney } from '@/lib/format.js';
import { storePath } from '@/lib/panel-routes.js';
import { EmptyState, PageSkeleton } from '@/components/Field.jsx';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import PeriodAnalytics from './PeriodAnalytics.jsx';

export default function GlobalAnalyticsResults({ data }) {
  const stores = useQuery(api.stores.list, {});
  if (stores === undefined) return <PageSkeleton label="Cargando tiendas del informe" />;
  if (!data.total.views && !data.total.purchases) return <EmptyState title="Sin actividad en este período">
    <p>Cuando se registren visitas o pagos en tus tiendas, aparecerán acá.</p>
  </EmptyState>;

  const metrics = new Map(data.stores.map(row => [row.storeId, row]));
  const rows = stores.map(store => ({ store, ...metrics.get(store._id) }))
    .sort((a, b) => (b.purchases || 0) - (a.purchases || 0) || (b.views || 0) - (a.views || 0) || a.store.name.localeCompare(b.store.name));

  return <div className="space-y-6">
    <PeriodAnalytics data={data} />
    <section className="dashboard-card p-5 sm:p-6" aria-labelledby="stores-heading">
      <h2 id="stores-heading" className="mb-4 text-lg font-semibold">Resultados por tienda</h2>
      <Table>
        <TableHeader><TableRow><TableHead>Tienda</TableHead><TableHead className="text-right">Visitas</TableHead><TableHead className="text-right">Ventas pagas</TableHead><TableHead className="text-right">Facturación</TableHead></TableRow></TableHeader>
        <TableBody>{rows.map(({ store, views = 0, purchases = 0, revenue = {} }) => <TableRow key={store._id}>
          <TableCell><Link to={storePath(store._id) + '/analiticas'} className="font-medium underline underline-offset-4">{store.name}</Link>{store.subdomain && <span className="block text-xs text-muted-foreground">{store.subdomain}</span>}</TableCell>
          <TableCell className="text-right tabular-nums">{views}</TableCell>
          <TableCell className="text-right tabular-nums">{purchases}</TableCell>
          <TableCell className="text-right whitespace-nowrap tabular-nums">{purchases
            ? Object.keys(revenue).sort().map(code => <span className="block" key={code}>{formatMoney(revenue[code], code)}</span>)
            : 'Sin ventas'}</TableCell>
        </TableRow>)}</TableBody>
      </Table>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">Las ventas incluyen las ofertas post-compra. La facturación se agrupa por fecha de pago y moneda del cobro.</p>
    </section>
  </div>;
}
