import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { ChevronRight, Plus } from 'lucide-react';
import { api } from '@/lib/api.js';
import { groupStoresByLanguage, groupStoresByName } from '@/lib/store-groups.js';
import { findLanguage } from '../../shared/languages.js';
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

const GROUPINGS = [['name', 'Por tienda'], ['language', 'Por idioma']];
// Panel display preference only; the stores themselves live in Convex.
const GROUPING_KEY = 'panel.stores.grouping';

function savedGrouping() {
  try { return localStorage.getItem(GROUPING_KEY) === 'language' ? 'language' : 'name'; } catch { return 'name'; }
}

function storeGroups(stores, grouping) {
  if (grouping === 'language') return groupStoresByLanguage(stores).map(group => ({ ...group, collapsible: true }));
  return groupStoresByName(stores).map(group => ({ ...group, collapsible: group.stores.length > 1 }));
}

function GroupHeader({ group, grouping, open, onToggle }) {
  const flags = grouping === 'name' ? [...new Set(group.stores.map(store => findLanguage(store.language)?.flag).filter(Boolean))] : [];
  return <TableRow className="hover:bg-transparent">
    <TableHead scope="rowgroup" colSpan={6} style={{ '--group-hue': group.hue }}
      className="workspace-store-group h-auto border-l-4 p-0 whitespace-normal text-foreground">
      <button type="button" aria-expanded={open} onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRight aria-hidden="true" className={`size-4 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
        {group.flag && <span aria-hidden="true" className="text-base leading-none">{group.flag}</span>}
        <span className="font-semibold">{group.label}</span>
        <span className="font-normal text-muted-foreground">{group.stores.length} {group.stores.length === 1 ? 'tienda' : 'tiendas'}</span>
        {flags.length > 0 && <span aria-hidden="true" className="ms-auto flex gap-1 text-base leading-none">{flags.map(flag => <span key={flag}>{flag}</span>)}</span>}
      </button>
    </TableHead>
  </TableRow>;
}

export default function StoresPage() {
  const stores = useQuery(api.stores.list, {});
  const [grouping, setGrouping] = useState(savedGrouping);
  // Collapsed groups, as "grouping:key", so each grouping remembers its own.
  const [collapsed, setCollapsed] = useState(() => new Set());
  const groups = stores ? storeGroups(stores, grouping) : [];
  const collapsibleIds = groups.filter(group => group.collapsible).map(group => `${grouping}:${group.key}`);
  const allCollapsed = collapsibleIds.length > 0 && collapsibleIds.every(id => collapsed.has(id));

  function chooseGrouping(value) {
    setGrouping(value);
    try { localStorage.setItem(GROUPING_KEY, value); } catch { /* preference only */ }
  }
  function toggle(id) {
    setCollapsed(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function toggleAll() {
    setCollapsed(current => {
      const next = new Set(current);
      for (const id of collapsibleIds) if (allCollapsed) next.delete(id); else next.add(id);
      return next;
    });
  }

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
    {stores?.length > 0 && <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-sm font-semibold">Agrupar</span>
        <div role="group" aria-label="Agrupar tiendas" className="flex flex-wrap gap-1">{GROUPINGS.map(([value, label]) =>
          <Button key={value} variant={grouping === value ? 'secondary' : 'ghost'} aria-pressed={grouping === value} className="h-11 px-3 text-xs" onClick={() => chooseGrouping(value)}>{label}</Button>
        )}</div>
        {collapsibleIds.length > 0 && <Button variant="ghost" className="ms-auto h-11 px-3 text-xs" onClick={toggleAll}>{allCollapsed ? 'Expandir todo' : 'Contraer todo'}</Button>}
      </div>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead>Tienda</TableHead><TableHead>Principal</TableHead><TableHead>Precio</TableHead><TableHead>Estado</TableHead><TableHead>Landing</TableHead><TableHead><span className="sr-only">Acciones</span></TableHead></TableRow></TableHeader>
          {groups.map(group => {
            const id = `${grouping}:${group.key}`;
            const open = !group.collapsible || !collapsed.has(id);
            return <TableBody key={id} className="border-b last:border-0">
              {group.collapsible && <GroupHeader group={group} grouping={grouping} open={open} onToggle={() => toggle(id)} />}
              {open && group.stores.map(store => <StoreRow key={store._id} store={store} />)}
            </TableBody>;
          })}
        </Table>
      </div>
    </>}
  </div>;
}
