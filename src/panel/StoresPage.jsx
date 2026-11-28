import { Link } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { Plus } from 'lucide-react';
import { api } from '@/lib/api.js';
import { groupStoresByName } from '@/lib/store-groups.js';
import { formatMoney } from '@/lib/format.js';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, PageSkeleton } from '@/components/Field.jsx';

function StoreRow({ store }) {
  return <TableRow>
    <TableCell className="min-w-48 font-medium">{store.name}</TableCell>
    <TableCell className="min-w-40">{store.mainProductName || '—'}</TableCell>
    <TableCell className="whitespace-nowrap">{formatMoney(store.price, store.currency)}</TableCell>
    <TableCell><Badge variant={store.status === 'active' ? 'secondary' : 'outline'}>{store.status === 'active' ? 'Activa' : 'Borrador'}</Badge></TableCell>
    <TableCell className="whitespace-nowrap">{store.subdomain ? <>{store.subdomain} · {store.published ? 'publicada' : 'sin publicar'}</> : 'Sin landing'}</TableCell>
    <TableCell><div className="flex justify-end gap-2">
      <Button asChild><Link to={`/panel/tiendas/${store._id}`}>Entrar<span className="sr-only"> a {store.name}</span></Link></Button>
      <Button asChild variant="outline"><Link to={`/panel/tiendas/${store._id}/configuracion`}>Configurar<span className="sr-only"> {store.name}</span></Link></Button>
      <Button asChild variant="outline"><Link to={`/panel/tiendas/${store._id}/landing`}>Landing<span className="sr-only"> de {store.name}</span></Link></Button>
    </div></TableCell>
  </TableRow>;
}

export default function StoresPage() {
  const stores = useQuery(api.stores.list, {});
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Tiendas</h1>
        <p className="text-sm leading-6 text-muted-foreground">Cada tienda es una campaña: un ebook principal con sus bonos, extras y landing.</p>
      </div>
      <Button asChild><Link to="/panel/tiendas/nueva"><Plus aria-hidden="true" />Nueva tienda</Link></Button>
    </div>

    {stores === undefined && <PageSkeleton label="Cargando tiendas" />}
    {stores?.length === 0 && <EmptyState title="Todavía no hay tiendas">
      <p>Creá una tienda con su nombre, subdominio, moneda e idioma. Arranca con el producto principal por defecto; la oferta y la landing se ajustan después.</p>
      <Button asChild><Link to="/panel/tiendas/nueva"><Plus aria-hidden="true" />Nueva tienda</Link></Button>
    </EmptyState>}
    {stores?.length > 0 && <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader><TableRow><TableHead>Tienda</TableHead><TableHead>Principal</TableHead><TableHead>Precio</TableHead><TableHead>Estado</TableHead><TableHead>Landing</TableHead><TableHead><span className="sr-only">Acciones</span></TableHead></TableRow></TableHeader>
        {groupStoresByName(stores).map(group => {
          const grouped = group.stores.length > 1;
          return <TableBody key={group.stores[0]._id} className="border-b last:border-0">
            {grouped && <TableRow>
              <TableHead scope="rowgroup" colSpan={6} style={{ '--group-hue': group.hue }}
                className="workspace-store-group border-l-4 whitespace-normal text-foreground">
                <span className="font-semibold">{group.label}</span>{' '}
                <span className="ml-1 font-normal">{group.stores.length} tiendas</span>
              </TableHead>
            </TableRow>}
            {group.stores.map(store => <StoreRow key={store._id} store={store} />)}
          </TableBody>;
        })}
      </Table>
    </div>}
  </div>;
}
