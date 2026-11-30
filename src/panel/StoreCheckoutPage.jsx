import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAction, useMutation, useQuery } from 'convex/react';
import { ShoppingCart } from 'lucide-react';
import { createQuizTemplate } from '../../shared/quiz.js';
import { api } from '@/lib/api.js';
import { landingUrls } from '@/lib/site.js';
import { errorText } from '@/lib/format.js';
import { Switch } from '@/components/ui/switch';
import { EmptyState, ErrorAlert, PageSkeleton } from '@/components/Field.jsx';
import { ShareLink } from './StoreDashboardPage.jsx';
import StoreOfferSummary from './StoreOfferSummary.jsx';
import { LandingConfigurator } from './LandingEditPage.jsx';
import { UploadContext, useMediaUpload } from './ImageField.jsx';

// The color the checkout takes without one of its own, as the server decides it for the draft:
// the published landing's, or the quiz's while no landing is published.
function automaticAccent(landings) {
  const classic = landings.find(landing => landing.template !== 'quiz' && landing.template !== 'custom' && landing.published);
  if (classic) return { landingAccent: classic.published.style.accentColor };
  const quiz = landings.find(landing => landing.template === 'quiz')?.quizDraft;
  return quiz ? { quizColor: quiz.identity?.color || createQuizTemplate('').identity.color } : {};
}

export default function StoreCheckoutPage() {
  const { storeId } = useParams();
  const { hash } = useLocation();
  const store = useQuery(api.stores.get, { id: storeId });
  const landings = useQuery(api.landings.list, { storeId });
  const products = useQuery(api.products.list, {});
  const setDirect = useMutation(api.stores.setDirectCheckout);
  const savePurchase = useMutation(api.landings.savePurchaseDraft);
  const publishTexts = useMutation(api.stores.publishCheckoutTexts);
  const translate = useAction(api.translations.landing);
  const upload = useMediaUpload();
  if (store === undefined || landings === undefined || products === undefined) return <PageSkeleton label="Cargando checkout" />;
  if (!store) return <EmptyState title="Esta tienda ya no está disponible" />;
  const classic = landings.find(landing => landing.template !== 'quiz' && landing.template !== 'custom') ?? null;
  // One store, one language: with a landing, its editor translates the landing and the checkout together.
  const hasLanding = Boolean(classic?.draft?.hero?.title);
  async function save(form, action) {
    await savePurchase({ storeId, content: form.content, ...(form.productLanguage && { productLanguage: form.productLanguage }) });
    if (action === 'publish') await publishTexts({ id: storeId });
  }
  return <div className="space-y-8">
    <StoreCheckoutView store={store} landings={landings} hasLanding={hasLanding} onDirect={enabled => setDirect({ id: storeId, enabled })} />
    <UploadContext.Provider value={upload}>
      <LandingConfigurator key={storeId} scope="purchase" landing={classic} store={store} products={products} hash={hash} uploading={upload.pending}
        autoAccent={automaticAccent(landings)} onSave={save} onTranslate={hasLanding ? undefined : args => translate({ storeId, ...args })} />
    </UploadContext.Provider>
    <div className="mx-auto max-w-5xl space-y-6">
      <StoreOfferSummary store={store} products={products} />
      <p className="text-sm leading-7 text-muted-foreground">El total se calcula con el producto principal y los extras elegidos. La oferta post-compra es opcional y se cobra en un segundo pago. Después de pagar, el comprador recibe sus entregables (documentos y enlaces) en pantalla.</p>
    </div>
  </div>;
}

// Presentational: receives the store and its actions, so it can be rendered without a backend.
export function StoreCheckoutView({ store, landings, hasLanding = false, onDirect }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const storeId = store._id;
  const active = store.status === 'active';
  // The checkout opens with a published landing (classic or custom) or quiz; without them, only if it was opened on its own.
  const published = landings.some(landing => landing.published || landing.customPublicationId || landing.publicationId);
  const direct = Boolean(store.directCheckout);
  // The checkout on its own needs a classic or quiz row for its orders, never the custom one.
  const available = active && (published || (direct && landings.some(landing => landing.template !== 'custom')));
  const address = store.subdomain || landings[0]?.subdomain;
  const url = address ? `${landingUrls(address).path}/checkout` : '';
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
    {hasLanding && <p className="text-sm leading-7 text-muted-foreground">Para traducir, usá el <Link to={`/panel/tiendas/${storeId}/landing`} className="underline underline-offset-4">editor de landing</Link>: traduce la landing y el checkout juntos, así la tienda cambia de idioma de una sola vez.</p>}
  </div>;
}
