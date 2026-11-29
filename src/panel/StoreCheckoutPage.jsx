import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import { LoaderCircle, Rocket, ShoppingCart } from 'lucide-react';
import { api } from '@/lib/api.js';
import { landingUrls } from '@/lib/site.js';
import { errorText } from '@/lib/format.js';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { EmptyState, ErrorAlert, PageSkeleton } from '@/components/Field.jsx';
import { ShareLink } from './StoreDashboardPage.jsx';
import StoreOfferSummary from './StoreOfferSummary.jsx';

export default function StoreCheckoutPage() {
  const { storeId } = useParams();
  const store = useQuery(api.stores.get, { id: storeId });
  const landings = useQuery(api.landings.list, { storeId });
  const products = useQuery(api.products.list, {});
  const setDirect = useMutation(api.stores.setDirectCheckout);
  const publishTexts = useMutation(api.stores.publishCheckoutTexts);
  if (store === undefined || landings === undefined || products === undefined) return <PageSkeleton label="Cargando checkout" />;
  if (!store) return <EmptyState title="Esta tienda ya no está disponible" />;
  return <StoreCheckoutView store={store} landings={landings} products={products}
    onDirect={enabled => setDirect({ id: storeId, enabled })} onPublishTexts={() => publishTexts({ id: storeId })} />;
}

// Presentational: receives the store and its actions, so it can be rendered without a backend.
export function StoreCheckoutView({ store, landings, products, onDirect, onPublishTexts }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const storeId = store._id;
  const active = store.status === 'active';
  // The checkout opens with a published landing or quiz; without them, only if it was opened on its own.
  const published = landings.some(landing => landing.published || landing.publicationId);
  const direct = Boolean(store.directCheckout);
  const available = active && (published || (direct && landings.length > 0));
  const address = store.subdomain || landings[0]?.subdomain;
  const url = address ? `${landingUrls(address).path}/checkout` : '';
  const pendingTexts = Boolean(store.purchaseDraft) && JSON.stringify(store.purchaseDraft) !== JSON.stringify(store.purchasePublished);
  const run = async (key, action, done) => {
    setBusy(key); setError(''); setNotice('');
    try { await action(); setNotice(done); } catch (failure) { setError(errorText(failure, 'No se pudo cambiar el checkout. Volvé a intentar.')); } finally { setBusy(''); }
  };

  return <div className="mx-auto max-w-5xl space-y-6">
    <div className="space-y-2"><h1 className="text-3xl font-semibold tracking-tight">Checkout</h1><p className="text-sm leading-7 text-muted-foreground">El checkout de {store.name}. Incluye el producto principal y los bonos gratis; cada comprador elige sus extras.</p></div>
    <section className="dashboard-card space-y-4 p-5 sm:p-7">
      <ShareLink key={url} label="Checkout" url={url} icon={ShoppingCart} enabled={available} />
      {!available && <p className="text-sm text-muted-foreground">{!active
        ? <>El checkout se habilita cuando la tienda está activa. <Link to={`/panel/tiendas/${storeId}/configuracion`} className="underline underline-offset-4">Activar tienda</Link></>
        : <>Publicá <Link to={`/panel/tiendas/${storeId}/landings`} className="underline underline-offset-4">la landing o el quiz</Link>, o abrí el checkout sin ellos acá abajo.</>}</p>}
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <Switch className="mt-0.5" aria-describedby="direct-checkout-hint" checked={direct} disabled={Boolean(busy)}
          onCheckedChange={enabled => run('direct', () => onDirect(enabled), enabled ? 'El checkout queda abierto sin landing ni quiz.' : 'El checkout vuelve a depender de la landing o el quiz.')} />
        <span><span className="font-medium">Abrir el checkout sin landing ni quiz</span>
          <span id="direct-checkout-hint" className="block leading-6 text-muted-foreground">Para vender solo con el link de checkout. Con la landing o el quiz publicados, el checkout ya está abierto y esta opción no cambia nada.</span></span>
      </label>
      <ErrorAlert>{error}</ErrorAlert>
      {notice && <p className="text-sm text-muted-foreground" role="status">{notice}</p>}
    </section>
    <section className="dashboard-card space-y-4 p-5 sm:p-7" aria-labelledby="checkout-texts-title">
      <h2 id="checkout-texts-title" className="text-base font-semibold">Textos del checkout</h2>
      <p className="text-sm leading-7 text-muted-foreground">Los textos, avisos y opciones del checkout, /oferta y /gracias se configuran, traducen y previsualizan en la <Link to={`/panel/tiendas/${storeId}/landing#checkout`} className="font-medium text-primary underline underline-offset-4">pestaña Checkout del editor</Link>. Guardá el borrador ahí; se publican al publicar la landing, al publicar el quiz si no hay landing publicada, o desde acá.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant={pendingTexts ? 'default' : 'outline'} disabled={Boolean(busy) || !pendingTexts} onClick={() => run('texts', onPublishTexts, 'Textos del checkout publicados.')}>
          {busy === 'texts' ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Rocket aria-hidden="true" />}{busy === 'texts' ? 'Publicando…' : 'Publicar textos del checkout'}
        </Button>
        <p className="text-sm text-muted-foreground">{pendingTexts ? 'Hay cambios guardados sin publicar.' : 'Los textos publicados están al día.'}</p>
      </div>
    </section>
    <StoreOfferSummary store={store} products={products} />
    <p className="text-sm leading-7 text-muted-foreground">El total se calcula con el producto principal y los extras elegidos. La oferta post-compra es opcional y se cobra en un segundo pago. Después de pagar, el comprador recibe sus entregables (documentos y enlaces) en pantalla.</p>
  </div>;
}
