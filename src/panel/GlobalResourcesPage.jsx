import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Languages, LayoutGrid, Library, Sparkles } from 'lucide-react';
import { productsPath } from '@/lib/panel-routes.js';

export const globalResources = [
  { path: '/panel/global/analiticas', label: 'Analíticas generales', icon: BarChart3, description: 'Compará las personas que llegaron, las ventas y la facturación por moneda de todas tus tiendas.' },
  { path: productsPath, label: 'Catálogo de ebooks', icon: Library, description: 'Administrá los ebooks y sus entregables para usarlos en tus tiendas.' },
  { path: '/panel/artefactos', label: 'Artefactos', icon: Sparkles, description: 'Configurá las herramientas interactivas que podés ofrecer en cada tienda.' },
  { path: '/panel/idiomas', label: 'Idiomas', icon: Languages, description: 'Mirá en qué idiomas pueden vender tus tiendas y qué hace falta para agregar otro.' },
  { path: '/panel/tiendas', label: 'Todas las tiendas', icon: LayoutGrid, description: 'Abrí una tienda para gestionar su oferta o creá una nueva.' },
];

export default function GlobalResourcesPage() {
  return <section aria-labelledby="global-title" className="space-y-6">
    <div>
      <h1 id="global-title" className="text-3xl font-semibold tracking-tight">Recursos globales</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Desde acá gestionás los recursos que comparten todas tus tiendas.</p>
    </div>
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {globalResources.map(({ path, label, icon: Icon, description }) => <li key={path}>
        <Link to={path} className="group flex h-full flex-col items-start rounded-xl border bg-card p-5 transition-colors hover:border-primary">
          <span className="dashboard-icon"><Icon aria-hidden="true" /></span>
          <h2 className="mt-5 flex w-full items-center justify-between gap-3 text-lg font-semibold">{label}<ArrowRight className="size-4 shrink-0" aria-hidden="true" /></h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        </Link>
      </li>)}
    </ul>
  </section>;
}
