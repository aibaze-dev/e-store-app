import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import business from '@/config/businessData.json';

const labels = { mobile: 'Celular', desktop: 'Computadora', tablet: 'Tablet', unknown: 'Sin identificar' };
const number = new Intl.NumberFormat(business.locale);
const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 });

function Count({ value, total }) {
  return <TableCell className="text-right tabular-nums">
    <span className="font-semibold">{number.format(value)}</span>
    {total > 0 && <span className="block text-xs text-muted-foreground">{percent.format(value / total)}</span>}
  </TableCell>;
}

export default function DeviceBreakdown({ devices, total }) {
  return <section className="dashboard-card p-5 sm:p-6" aria-labelledby="devices-heading">
    <h2 id="devices-heading" className="mb-3 text-lg font-semibold tracking-tight">Visitas y compras por dispositivo</h2>
    {total.views || total.purchases ? <Table aria-labelledby="devices-heading">
      <TableHeader><TableRow>
        <TableHead>Dispositivo</TableHead>
        <TableHead className="text-right">Visitas</TableHead>
        <TableHead className="whitespace-normal text-right">Compras pagas</TableHead>
      </TableRow></TableHeader>
      <TableBody>{Object.entries(labels).map(([key, label]) => {
        const { views, purchases } = devices[key];
        if (key === 'unknown' && !views && !purchases) return null;
        return <TableRow key={key}>
          <TableHead scope="row" className="whitespace-normal text-sm text-foreground">{label}</TableHead>
          <Count value={views} total={total.views} />
          <Count value={purchases} total={total.purchases} />
        </TableRow>;
      })}</TableBody>
    </Table> : <p className="text-sm text-muted-foreground">Sin visitas ni compras en este período.</p>}
  </section>;
}
