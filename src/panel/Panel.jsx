const LandingsPage = lazy(() => import('./LandingsPage.jsx'));
const QuizEditor = lazy(() => import('./QuizEditor.jsx'));
const CustomLandingPage = lazy(() => import('./CustomLandingPage.jsx'));
const QuizContacts = lazy(() => import('./QuizContacts.jsx'));
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { useConvexAuth, useQuery } from 'convex/react';
import { DropdownMenu } from 'radix-ui';
import { ArrowUpRight, BadgePercent, Bell, LifeBuoy, BarChart3, BookOpen, Check, ChevronDown, CreditCard, LayoutDashboard, Globe, LayoutGrid, LoaderCircle, LogOut, Menu, MailX, PanelTop, Plus, Settings2, ShoppingBag, ShoppingCart, Sparkles, X } from 'lucide-react';
import brand from '@/config/brandData.json';
import { api } from '@/lib/api.js';
import { authClient } from '@/lib/auth-client.js';
import { productsPath, storePath, storeSwitchPath } from '@/lib/panel-routes.js';
import { groupStoresByName } from '@/lib/store-groups.js';
import { findLanguage } from '../../shared/languages.js';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import ErrorBoundary from '@/components/ErrorBoundary.jsx';
import { InternalTheme, ThemeToggle } from '@/components/InternalTheme.jsx';
import { EmptyState, ErrorAlert, PageSkeleton } from '@/components/Field.jsx';
import { StoreWorkspaceContext } from './StoreWorkspace.jsx';
import GlobalResourcesPage, { globalResources } from './GlobalResourcesPage.jsx';
import ProductsPage from './ProductsPage.jsx';
import ArtifactsPage from './ArtifactsPage.jsx';
import LanguagesPage from './LanguagesPage.jsx';
import ProductFormPage from './ProductFormPage.jsx';
import StoresPage from './StoresPage.jsx';
import StoreFormPage from './StoreFormPage.jsx';
import LandingEditPage from './LandingEditPage.jsx';
import LandingPreviewPage from './LandingPreviewPage.jsx';
import OrdersPage from './OrdersPage.jsx';
import StoreDashboardPage from './StoreDashboardPage.jsx';
import StoreCheckoutPage from './StoreCheckoutPage.jsx';
import ChangePasswordDialog from './ChangePasswordDialog.jsx';
const StoreAnalyticsPage = lazy(() => import('./StoreAnalyticsPage.jsx'));
const SupportInboxPage = lazy(() => import('./SupportInboxPage.jsx'));
const FailedCheckoutsPage = lazy(() => import('./FailedCheckoutsPage.jsx'));

const NAV_GROUPS = [
  { id: 'overview', label: 'Tienda', items: [
    { path: '', label: 'Inicio', icon: LayoutDashboard },
    { path: 'analiticas', label: 'Analíticas', icon: BarChart3 },
  ] },
  { id: 'offer', label: 'Oferta', items: [
    { path: 'productos', label: 'Productos y oferta', icon: BookOpen },
    { path: 'post-compra', label: 'Oferta post-compra', icon: Sparkles },
    { path: 'downsell', label: 'Downsell', icon: BadgePercent },
  ] },
  { id: 'experience', label: 'Experiencia de compra', items: [
    { path: 'landings', label: 'Landings', icon: PanelTop },
    { path: 'checkout', label: 'Checkout', icon: CreditCard },
  ] },
  { id: 'management', label: 'Gestión', items: [
    { path: 'contactos', label: 'Contactos y respuestas', icon: BookOpen },
    { path: 'cobros', label: 'Cobros y entregas', icon: ShoppingCart },
    { path: 'fallidos', label: 'Checkouts fallidos', icon: MailX, badge: 'failed' },
    { path: 'soporte', label: 'Soporte', icon: LifeBuoy, badge: 'support' },
    { path: 'configuracion', label: 'Configuración', icon: Settings2 },
  ] },
];
const SECTIONS = NAV_GROUPS.flatMap(group => group.items);
const BADGE_LABELS = { support: 'abiertas', failed: 'sin enviar' };

function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function signOut() {
    setBusy(true); setError('');
    try {
      const result = await authClient.signOut();
      if (result.error) setError('No se pudo cerrar la sesión. Volvé a intentar.');
    } catch { setError('No se pudo conectar. Volvé a intentar.'); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="ghost" onClick={signOut} disabled={busy} aria-label="Cerrar sesión">
      {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <LogOut aria-hidden="true" />}<span className="hidden sm:inline">{busy ? 'Cerrando…' : 'Salir'}</span>
    </Button>
    {error && <div className="basis-full"><ErrorAlert>{error}</ErrorAlert></div>}
  </>;
}

// Pending work across every store, so nothing waiting in another store is missed: open
// support requests and people of "Checkouts fallidos" who were not emailed yet.
const NOTIFICATION_KINDS = [
  { id: 'support', field: 'open', path: 'soporte', title: 'Soporte abierto', icon: LifeBuoy, one: 'mensaje', many: 'mensajes' },
  { id: 'failed', field: 'unsent', path: 'fallidos', title: 'Checkouts fallidos sin enviar', icon: MailX, one: 'persona', many: 'personas' },
];
function NotificationsBell() {
  const navigate = useNavigate();
  const support = useQuery(api.contactRequests.openByStore, {});
  const failed = useQuery(api.recovery.unsentByStore, {});
  const sources = { support, failed };
  const loading = support === undefined || failed === undefined;
  // A store's count stops past the limit, so a total that includes one is only a minimum.
  const kinds = NOTIFICATION_KINDS.map(kind => {
    const data = sources[kind.id];
    const rows = (data?.stores || []).map(row => ({ ...row, count: row[kind.field] }));
    const over = rows.some(row => row.count > data.limit);
    const total = rows.reduce((sum, row) => sum + Math.min(row.count, data.limit), 0);
    return { ...kind, rows, total, limit: data?.limit, over };
  });
  const total = kinds.reduce((sum, kind) => sum + kind.total, 0);
  const capped = (count, limit) => count > limit ? `${limit}+` : String(count);
  const summary = kinds.filter(kind => kind.total).map(kind => `${kind.title.toLowerCase()}: ${kind.total}${kind.over ? '+' : ''} ${kind.total === 1 ? kind.one : kind.many}`).join(', ');
  const label = loading && !total ? 'Notificaciones: cargando' : total ? `Notificaciones: ${summary}` : 'Notificaciones: nada pendiente';
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger asChild>
      <Button type="button" variant="outline" size="icon" className="relative" aria-label={label} title={label}>
        <Bell aria-hidden="true" />
        {total > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-primary px-1 text-center text-[11px] leading-5 font-semibold text-primary-foreground" aria-hidden="true">{total > 99 ? '99+' : total}</span>}
      </Button>
    </DropdownMenu.Trigger>
    <DropdownMenu.Content className="workspace-store-menu workspace-support-menu" sideOffset={8} align="end" collisionPadding={12}>
      {loading && !total && <p className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" />Cargando…</p>}
      {!loading && !total && <p className="px-3 py-3 text-sm text-muted-foreground">No hay mensajes de soporte abiertos ni checkouts fallidos sin enviar en ninguna tienda.</p>}
      {kinds.filter(kind => kind.rows.length).map((kind, index) => <DropdownMenu.Group key={kind.id}>
        {index > 0 && <DropdownMenu.Separator className="my-2 h-px bg-border" />}
        <DropdownMenu.Label className="px-3 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{kind.title}</DropdownMenu.Label>
        {kind.rows.map(row => <DropdownMenu.Item key={row.storeId} className="workspace-store-item" onSelect={() => navigate(`${storePath(row.storeId)}/${kind.path}`)}>
          <kind.icon className="size-4 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0 flex-1 truncate">{row.name}</span>
          <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground" aria-label={`${capped(row.count, kind.limit)} ${row.count === 1 ? kind.one : kind.many}`}>{capped(row.count, kind.limit)}</span>
        </DropdownMenu.Item>)}
      </DropdownMenu.Group>)}
    </DropdownMenu.Content>
  </DropdownMenu.Root>;
}

// Flag of the store's language (its shopping bag without one) and its currency, so the seller
// sees at a glance which store they are editing: stores of the same book differ only in these.
function StoreMark({ store, className }) {
  const language = findLanguage(store?.language);
  return language
    ? <span className="workspace-store-flag" role="img" aria-label={language.name}>{language.flag}</span>
    : <ShoppingBag className={cn('shrink-0', className)} aria-hidden="true" />;
}
const StoreMeta = ({ store, fallback }) => <span className="workspace-store-meta">
  {store?.currency && <span className="workspace-store-currency">{store.currency}</span>}
  <span className="truncate">{store?.subdomain || fallback}</span>
</span>;

function StoreSwitcher({ stores, selected, onNavigate, onCloseAutoFocus }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const go = to => { navigate(to); onNavigate(); };
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger className="workspace-store-switch" aria-label={`Cambiar tienda: ${selected?.name || 'Seleccionar tienda'}`}>
      <span className="workspace-store-icon">{selected ? <StoreMark store={selected} /> : <ShoppingBag aria-hidden="true" />}</span>
      <span className="min-w-0 flex-1 text-left"><span className="block truncate text-sm font-semibold">{selected?.name || 'Tus tiendas'}</span>{selected ? <StoreMeta store={selected} fallback="Sin landing" /> : <span className="mt-1 block truncate text-xs text-muted-foreground">Elegí tu espacio de trabajo</span>}</span>
      <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </DropdownMenu.Trigger>
    <DropdownMenu.Content onCloseAutoFocus={onCloseAutoFocus} className="workspace-store-menu" sideOffset={8} align="start" collisionPadding={12}>
      <DropdownMenu.Item className="workspace-store-item" onSelect={() => go('/panel/tiendas')}><LayoutGrid className="size-4" aria-hidden="true" />Todas las tiendas</DropdownMenu.Item>
      <DropdownMenu.Separator className="my-2 h-px bg-border" />
      <DropdownMenu.Label className="px-3 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Mis tiendas</DropdownMenu.Label>
      {stores.length === 0 && <p className="px-3 py-3 text-sm text-muted-foreground">Todavía no hay tiendas.</p>}
      {groupStoresByName(stores).map(group => {
        const items = group.stores.map(store => <DropdownMenu.Item key={store._id} className="workspace-store-item" onSelect={() => go(storeSwitchPath(pathname, store._id))}>
          <StoreMark store={store} className="size-4 text-primary" /><span className="min-w-0 flex-1"><span className="block truncate">{store.name}</span><StoreMeta store={store} fallback="Sin landing" /></span>{selected?._id === store._id && <Check className="size-4" aria-label="Tienda actual" />}
        </DropdownMenu.Item>);
        if (items.length === 1) return items[0];
        return <DropdownMenu.Group key={group.stores[0]._id} aria-label={group.label} className="workspace-store-group my-2 rounded-md border-l-4 py-1 pl-1" style={{ '--group-hue': group.hue }}>
          <DropdownMenu.Label className="break-words px-2 pt-1 text-xs font-semibold">{group.label}</DropdownMenu.Label>
          {items}
        </DropdownMenu.Group>;
      })}
      <DropdownMenu.Separator className="my-2 h-px bg-border" />
      <DropdownMenu.Item className="workspace-store-item text-primary" onSelect={() => go('/panel/tiendas/nueva')}><Plus className="size-4" aria-hidden="true" />Crear tienda</DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu.Root>;
}

export function WorkspaceLayout({ user, stores, selected, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarRef = useRef(null);
  const mobileToggleRef = useRef(null);
  useEffect(() => {
    if (mobileOpen) sidebarRef.current?.querySelector('a, button')?.focus();
  }, [mobileOpen]);
  const location = useLocation();
  const basePath = selected ? storePath(selected._id) : '/panel';
  // Open support messages, shown next to "Soporte" so a new one is not missed.
  const support = useQuery(api.contactRequests.counts, selected ? { storeId: selected._id } : 'skip');
  // People of "Checkouts fallidos" not emailed yet: the same subscription as the header bell.
  const failed = useQuery(api.recovery.unsentByStore, selected ? {} : 'skip');
  const unsent = failed?.stores.find(row => row.storeId === selected?._id)?.unsent || 0;
  const badges = {
    support: support?.open ? (support.open > support.limit ? `${support.limit}+` : String(support.open)) : '',
    failed: unsent ? (unsent > failed.limit ? `${failed.limit}+` : String(unsent)) : '',
  };
  const section = SECTIONS.find(item => location.pathname === `${basePath}${item.path ? `/${item.path}` : ''}`);
  const globalSection = globalResources.find(({ path }) => matchPath(`${path}/*`, location.pathname));
  const title = selected ? section?.label || 'Tu tienda'
    : matchPath('/panel/tiendas/nueva', location.pathname) ? 'Nueva tienda' : globalSection?.label || 'Recursos globales';
  const closeMenu = () => {
    setMobileOpen(false);
    if (mobileOpen) mobileToggleRef.current?.focus();
  };
  return <InternalTheme className="workspace-theme">
    <div className="workspace-shell">
      <aside ref={sidebarRef} id="store-navigation" data-mode={selected ? 'store' : 'global'} className={cn('workspace-sidebar', mobileOpen && 'is-open')} aria-label="Navegación del panel" onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) closeMenu(); }}>
        <div className="workspace-navigation">
          <nav aria-label="Espacio global" className="mb-4 border-b pb-4">
            <NavLink end to="/panel/global" onClick={closeMenu} className="workspace-global-link">
              <Globe className="size-5 shrink-0" aria-hidden="true" /><span>Recursos globales</span>
            </NavLink>
            {!selected && globalResources.map(({ path, label, icon: Icon }) => <NavLink key={path} to={path} end={path === '/panel/tiendas' && stores.length === 0} onClick={closeMenu} className={({ isActive }) => cn('workspace-nav-link', isActive && 'is-active')}>
              <Icon className="size-[18px] shrink-0" aria-hidden="true" />{label}
            </NavLink>)}
          </nav>
          <StoreSwitcher stores={stores} selected={selected} onNavigate={closeMenu} onCloseAutoFocus={event => {
            if (sidebarRef.current?.getClientRects().length === 0) { event.preventDefault(); mobileToggleRef.current?.focus(); }
          }} />
          {(selected || stores.length === 0) && <nav className="mt-3" aria-label="Secciones de la tienda">
            {selected ? NAV_GROUPS.map(group => <section key={group.id} className="workspace-nav-group" aria-labelledby={`nav-${group.id}`}>
              <h2 id={`nav-${group.id}`} className="workspace-nav-label">{group.label}</h2>
              {group.items.map(({ path, label, icon: Icon, badge }) => <NavLink key={path} end to={`${basePath}${path ? `/${path}` : ''}`} onClick={closeMenu} className={({ isActive }) => cn('workspace-nav-link', isActive && 'is-active')}><Icon className="size-[18px] shrink-0" aria-hidden="true" />{label}{badge && badges[badge] && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground" aria-label={`${badges[badge]} ${BADGE_LABELS[badge]}`}>{badges[badge]}</span>}</NavLink>)}
            </section>) : <section className="workspace-nav-group" aria-labelledby="nav-start">
              <h2 id="nav-start" className="workspace-nav-label">Empezá por acá</h2>
              <NavLink to="/panel/tiendas/nueva" onClick={closeMenu} className={({ isActive }) => cn('workspace-nav-link', isActive && 'is-active')}><ShoppingBag className="size-[18px]" aria-hidden="true" />Crear mi primera tienda</NavLink>
            </section>}
          </nav>}
        </div>
        <div className="workspace-sidebar-footer"><span className="workspace-avatar">{(user.name || user.email || 'A').slice(0, 1).toUpperCase()}</span><span className="min-w-0"><span className="block truncate text-sm font-medium">{user.name || 'Mi espacio'}</span><span className="block truncate text-xs text-muted-foreground">{user.email}</span></span><ChangePasswordDialog /></div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-header">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <Button ref={mobileToggleRef} variant="ghost" size="icon" className="lg:hidden" aria-label={mobileOpen ? 'Cerrar navegación' : 'Abrir navegación'} aria-expanded={mobileOpen} aria-controls="store-navigation" onClick={() => mobileOpen ? closeMenu() : setMobileOpen(true)}>{mobileOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</Button>
            <Link to={selected ? basePath : '/panel/global'} className="hidden shrink-0 text-lg font-semibold tracking-tight sm:block">{brand.shortName}<span className="text-primary">.</span></Link>
            <span className="hidden h-5 w-px bg-border sm:block" />
            <div className="min-w-0"><p className="truncate text-sm font-medium">{title}</p><p className={cn('truncate text-xs text-muted-foreground', selected && 'lg:hidden')}>{selected?.name || 'Espacio global'}</p></div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2"><NotificationsBell /><ThemeToggle /><SignOutButton /></div>
        </header>
        <main className="workspace-content"><ErrorBoundary key={location.pathname}>{children}</ErrorBoundary></main>
        <footer className="workspace-footer"><span>{brand.shortName} · Tu espacio de campañas</span>{selected && <Link to={`${basePath}/landing`} className="inline-flex items-center gap-1">Diseñar mi landing<ArrowUpRight className="size-3.5" aria-hidden="true" /></Link>}</footer>
      </div>
    </div>
  </InternalTheme>;
}

function Workspace({ user }) {
  const stores = useQuery(api.stores.list, {});
  const { pathname, search, hash } = useLocation();
  const match = matchPath('/panel/tiendas/:storeId/*', pathname);
  const requestedId = match?.params.storeId === 'nueva' ? null : match?.params.storeId;
  if (stores === undefined) return <InternalTheme><main className="p-6"><PageSkeleton label="Cargando tus tiendas" /></main></InternalTheme>;
  const legacyCatalog = matchPath('/panel/tiendas/:storeId/catalogo/*', pathname);
  if (legacyCatalog) {
    const item = legacyCatalog.params['*'];
    return <Navigate replace to={`${productsPath}${item ? `/${item}` : ''}${search}${hash}`} />;
  }
  const selected = stores.find(store => store._id === requestedId);
  const defaultPath = stores.length ? storePath(stores[0]._id) : '/panel/tiendas';
  const basePath = selected ? storePath(selected._id) : '/panel';
  return <StoreWorkspaceContext.Provider value={{ store: selected || null, basePath }}>
    <WorkspaceLayout user={user} stores={stores} selected={selected}>
      {requestedId && !selected ? <EmptyState title="Esta tienda no está disponible"><Button asChild variant="outline"><Link to="/panel/tiendas">Ver mis tiendas</Link></Button></EmptyState> : <Routes key={pathname}>
        <Route index element={<Navigate to={defaultPath} replace />} />
        <Route path="global/analiticas" element={<Suspense fallback={<PageSkeleton label="Cargando analíticas generales" />}><StoreAnalyticsPage globalView /></Suspense>} />
        <Route path="global" element={<GlobalResourcesPage />} />
        <Route path="tiendas" element={<StoresPage />} />
        <Route path="tiendas/nueva" element={<StoreFormPage />} />
        <Route path="tiendas/:storeId" element={<StoreDashboardPage />} />
        <Route path="tiendas/:storeId/analiticas" element={<Suspense fallback={<PageSkeleton label="Cargando analíticas" />}><StoreAnalyticsPage /></Suspense>} />
        <Route path="tiendas/:storeId/configuracion" element={<StoreFormPage section="settings" />} />
        <Route path="tiendas/:storeId/productos" element={<StoreFormPage section="offer" />} />
        <Route path="tiendas/:storeId/bonos" element={<Navigate to={`${basePath}/productos#bonos`} replace />} />
        <Route path="tiendas/:storeId/upsells" element={<Navigate to={`${basePath}/productos#upsells`} replace />} />
        <Route path="tiendas/:storeId/post-compra" element={<StoreFormPage section="post" />} />
        <Route path="tiendas/:storeId/downsell" element={<StoreFormPage section="downsell" />} />
        <Route path="tiendas/:storeId/landings" element={<Suspense fallback={<PageSkeleton label="Cargando" />}><LandingsPage /></Suspense>} />
        <Route path="tiendas/:storeId/quiz" element={<Suspense fallback={<PageSkeleton label="Cargando" />}><QuizEditor /></Suspense>} />
        <Route path="tiendas/:storeId/custom" element={<Suspense fallback={<PageSkeleton label="Cargando" />}><CustomLandingPage /></Suspense>} />
        <Route path="tiendas/:storeId/contactos" element={<Suspense fallback={<PageSkeleton label="Cargando" />}><QuizContacts /></Suspense>} />
        <Route path="tiendas/:storeId/landing" element={<LandingEditPage />} />
        <Route path="tiendas/:storeId/checkout" element={<StoreCheckoutPage />} />
        <Route path="tiendas/:storeId/cobros" element={<OrdersPage />} />
        <Route path="tiendas/:storeId/fallidos" element={<Suspense fallback={<PageSkeleton label="Cargando" />}><FailedCheckoutsPage /></Suspense>} />
        <Route path="tiendas/:storeId/soporte" element={<Suspense fallback={<PageSkeleton label="Cargando" />}><SupportInboxPage /></Suspense>} />
        <Route path="productos" element={<ProductsPage />} />
        <Route path="artefactos" element={<ArtifactsPage />} />
        <Route path="idiomas" element={<LanguagesPage />} />
        <Route path="artefactos/:artifactSlug" element={<ProductFormPage artifactMode />} />
        <Route path="productos/nuevo" element={<ProductFormPage />} />
        <Route path="productos/:productId" element={<ProductFormPage />} />
        <Route path="cobros" element={stores.length ? <Navigate to={`${defaultPath}/cobros`} replace /> : <EmptyState title="Primero creá una tienda" />} />
        <Route path="*" element={<Navigate to={selected ? basePath : defaultPath} replace />} />
      </Routes>}
    </WorkspaceLayout>
  </StoreWorkspaceContext.Provider>;
}

export default function Panel() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const user = useQuery(api.auth.getCurrentUser, isAuthenticated ? {} : 'skip');
  if (isLoading || (isAuthenticated && user === undefined)) return <InternalTheme><main className="p-6"><PageSkeleton label="Verificando acceso" /></main></InternalTheme>;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (!user.isAdmin) return <InternalTheme><main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
    <h1 className="text-3xl font-semibold tracking-tight">Sin acceso al panel</h1>
    <p className="text-sm leading-6 text-muted-foreground">La cuenta {user.email} no está habilitada para gestionar campañas.</p>
    <div className="flex gap-2"><ThemeToggle /><SignOutButton /></div>
  </main></InternalTheme>;
  return <Routes>
    <Route path="tiendas/:storeId/vista-previa" element={<LandingPreviewPage />} />
    <Route path="*" element={<Workspace user={user} />} />
  </Routes>;
}
