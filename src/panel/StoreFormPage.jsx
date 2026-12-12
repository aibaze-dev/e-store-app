import { productsPath } from '@/lib/panel-routes.js';
import { sentSubdomain, typedSubdomain } from '../../shared/subdomain.js';
import { storeProductName } from '../../shared/artifact-registry.js';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import { ArrowLeft, BookOpen, Check, Gift, LoaderCircle, Plus, Tag, Trash2 } from 'lucide-react';
import business from '@/config/businessData.json';
import { api } from '@/lib/api.js';
import { amountHint, errorText, formatMoney, fromMinor, toMinor } from '@/lib/format.js';
import { STORE_LANGUAGES, browserLanguage, findLanguage, stripeLanguage } from '../../shared/languages.js';
import { currencyDigits, storeCurrencies } from '../../shared/currencies.js';
import { DOWNSELL_DEFAULTS, discountedPrice } from '@/storefront/downsell.js';
import { tieTexts } from '../../shared/locales/index.js';
import { MAX_PIXELS, pixelIds } from '../../shared/pixels.js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import CurrencySelect from '@/components/CurrencySelect.jsx';
import { Textarea } from '@/components/ui/textarea';
import { UploadContext, VideoField, useMediaUpload } from './ImageField.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorAlert, Field, PageSkeleton } from '@/components/Field.jsx';

import OfferSection from './OfferSection.jsx';

const EMPTY = {
  name: '', subdomain: '', status: 'draft', language: '', currency: business.currency, mainProductId: '', price: '', compareAtPrice: '', bonusValues: {},
  bonuses: [], upsells: [], postEnabled: false, postProductId: '', postPrice: '', postDownPercent: '', metaPixelIds: [],
  downEnabled: false, downPercent: '', downTexts: DOWNSELL_DEFAULTS, downVideoUrl: '',
};

const DOWNSELL_TEXTS = [
  { key: 'modalTitle', label: 'Título del modal', max: 80 },
  { key: 'modalSubtitle', label: 'Subtítulo del modal', max: 240, long: true },
  { key: 'acceptText', label: 'Texto del botón principal', max: 40 },
  { key: 'declineText', label: 'Texto del botón secundario', max: 40, hint: 'Botón para descartar el modal sin ver la oferta.' },
  { key: 'pageTitle', label: 'Título de la página de la oferta', max: 80 },
  { key: 'pageSubtitle', label: 'Subtítulo de la página de la oferta', max: 240, long: true },
];

// Whole percentage between 1 and 90, or NaN.
const percentOf = text => (/^\d{1,2}$/.test(String(text).trim()) && Number(text) >= 1 && Number(text) <= 90 ? Number(text) : NaN);

function fromStore(store) {
  return {
    name: store.name, subdomain: store.subdomain ?? '', status: store.status, currency: store.currency, language: store.language ?? '',
    mainProductId: store.offer.mainProductId, price: fromMinor(store.offer.price, store.currency),
    compareAtPrice: fromMinor(store.offer.compareAtPrice, store.currency),
    bonusValues: Object.fromEntries(store.offer.bonuses.map(bonus => [bonus.productId, fromMinor(bonus.referenceValue, store.currency)])),
    bonuses: store.offer.bonuses.map(bonus => bonus.productId),
    upsells: [...store.offer.upsells].sort((a, b) => a.displayOrder - b.displayOrder)
      .map(upsell => ({ productId: upsell.productId, price: fromMinor(upsell.price, store.currency) })),
    postEnabled: store.postPurchase.enabled, postProductId: store.postPurchase.productId ?? '',
    postPrice: fromMinor(store.postPurchase.price, store.currency), metaPixelIds: pixelIds(store.tracking),
    postDownPercent: store.postPurchase.downsellPercent ? String(store.postPurchase.downsellPercent) : '',
    downEnabled: Boolean(store.downsell?.enabled), downPercent: store.downsell?.percent ? String(store.downsell.percent) : '',
    // Texts nobody rewrote are shown in the store's language, as the buyer sees them.
    downTexts: tieTexts('backPopup', Object.fromEntries(DOWNSELL_TEXTS.map(({ key }) => [key, store.downsell?.[key] || DOWNSELL_DEFAULTS[key]])), store.language),
    downVideoUrl: store.downsell?.videoUrl ?? '',
  };
}

// Returns the mutation arguments, or a message describing what is missing.
function toArgs(form) {
  const currency = form.currency.trim().toUpperCase();
  const amount = (text, label) => {
    const value = toMinor(text, currency);
    if (!Number.isInteger(value) || value <= 0) throw new Error(`${label}: ingresá un importe mayor a cero. ${amountHint(currency)}.`);
    return value;
  };
  const percent = (text, label) => {
    const value = percentOf(text);
    if (Number.isNaN(value)) throw new Error(`${label}: ingresá un porcentaje entero entre 1 y 90.`);
    return value;
  };
  if (!form.mainProductId) throw new Error('Elegí el producto principal.');
  if (form.bonuses.some(id => !id) || form.upsells.some(upsell => !upsell.productId)) throw new Error('Elegí un producto en cada bono y extra, o quitá las filas vacías.');
  if (form.postEnabled && !form.postProductId) throw new Error('Elegí el producto de la oferta post-compra.');
  return {
    name: form.name, status: form.status, currency,
    offer: {
      mainProductId: form.mainProductId,
      price: amount(form.price, 'Precio principal'),
      compareAtPrice: form.compareAtPrice.trim() ? amount(form.compareAtPrice, 'Precio de referencia') : undefined,
      bonuses: form.bonuses.map(productId => ({ productId, referenceValue: form.bonusValues[productId]?.trim() ? amount(form.bonusValues[productId], 'Valor del bono') : undefined })),
      upsells: form.upsells.map((upsell, index) => ({ productId: upsell.productId, price: amount(upsell.price, `Precio del extra ${index + 1}`), displayOrder: index })),
    },
    postPurchase: {
      enabled: form.postEnabled,
      productId: form.postProductId || undefined,
      price: form.postEnabled || form.postPrice.trim() ? amount(form.postPrice, 'Precio post-compra') : 0,
      downsellPercent: form.postEnabled && form.postDownPercent.trim() ? percent(form.postDownPercent, 'Descuento del downsell post-compra') : undefined,
    },
    downsell: {
      enabled: form.downEnabled,
      percent: form.downEnabled ? percent(form.downPercent, 'Descuento del downsell') : percentOf(form.downPercent) || 0,
      ...form.downTexts,
      ...(form.downVideoUrl.trim() ? { videoUrl: form.downVideoUrl.trim() } : {}),
    },
    tracking: { metaPixelIds: form.metaPixelIds.map(id => id.trim()).filter(Boolean) },
  };
}

export default function StoreFormPage({ section }) {
  const titles = { settings: 'Configuración', offer: 'Productos y oferta', post: 'Oferta post-compra', downsell: 'Downsell' };
  const { storeId } = useParams();
  // Creating a store only asks for the campaign settings; the server starts the offer with the
  // default product, and the rest is edited afterwards from each section.
  const show = key => (storeId ? !section || section === key || (section === 'offer' && ['main', 'bonuses', 'upsells'].includes(key)) : key === 'settings');
  const navigate = useNavigate();
  const products = useQuery(api.products.list, storeId ? {} : 'skip');
  const existing = useQuery(api.stores.get, storeId ? { id: storeId } : 'skip');
  const create = useMutation(api.stores.create);
  const update = useMutation(api.stores.update);
  const setSubdomain = useMutation(api.stores.setSubdomain);
  // A new store starts in the language of the last one created, or the browser's: the seller
  // confirms it first, and its suggested currency comes with it.
  const stores = useQuery(api.stores.list, storeId ? 'skip' : {});
  const [form, setForm] = useState(null);
  const verification = useQuery(api.currencies.status, {});
  const currencies = storeCurrencies(verification?.codes);
  const [currencyChosen, setCurrencyChosen] = useState(false);
  const suggestedCurrency = code => { const currency = STORE_LANGUAGES.find(language => language.code === code)?.currency; return currencies.some(row => row.code === currency) ? currency : EMPTY.currency; };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const upload = useMediaUpload();

  useEffect(() => { if (existing && !form) setForm(fromStore(existing)); }, [existing, form]);
  useEffect(() => {
    if (storeId || form || stores === undefined || verification === undefined) return;
    const language = stores.find(store => store.language)?.language || browserLanguage();
    setForm({ ...EMPTY, language, currency: suggestedCurrency(language) ?? EMPTY.currency });
  }, [storeId, form, stores, verification]);
  // In a new store the currency follows the language until the seller picks one.
  const chooseLanguage = language => setForm(current => ({ ...current, language, ...(!storeId && !currencyChosen && suggestedCurrency(language) ? { currency: suggestedCurrency(language) } : {}) }));

  if (storeId && existing === null) return <EmptyState title="Esta tienda ya no existe">
    <Button asChild variant="outline"><Link to="/panel/tiendas">Volver a tiendas</Link></Button>
  </EmptyState>;
  if (!form || (storeId && products === undefined)) return <PageSkeleton label="Cargando tienda" />;
  if (storeId && products.length === 0) return <EmptyState title="Primero cargá un producto">
    <p>Una tienda vende un ebook del catálogo. Creá el producto con sus entregables y después volvé a armar la tienda.</p>
    <Button asChild><Link to={`${productsPath}/nuevo`}><Plus aria-hidden="true" />Nuevo producto</Link></Button>
  </EmptyState>;

  const set = change => { setSaved(false); setForm(current => ({ ...current, ...change })); };
  const used = [form.mainProductId, ...form.bonuses, ...form.upsells.map(upsell => upsell.productId), form.postProductId];
  const options = (products ?? []).filter(product => product.status === 'active' || used.includes(product._id));
  const productSelect = (props, value, onChange) => <NativeSelect {...props} value={value} onChange={event => onChange(event.target.value)} disabled={busy}>
    <option value="">Elegí un producto</option>
    {options.map(product => <option key={product._id} value={product._id}>{storeProductName(product, form.language)}{product.type === 'artifact' ? ' · Artefacto' : product.type === 'app' ? ' · App' : ''}{product.status === 'archived' ? ' (archivado)' : ''}</option>)}
  </NativeSelect>;
  const priceInput = (props, value, onChange) => <Input {...props} inputMode="decimal" placeholder={currencyDigits(form.currency) ? '0.00' : '0'} title={amountHint(form.currency)} value={value} onChange={event => onChange(event.target.value)} disabled={busy} />;

  // Preview of a discounted price; the server calculates the charged one with the same rule.
  const discountHint = (priceText, percentText) => {
    const price = toMinor(priceText, form.currency);
    const value = percentOf(percentText);
    return price > 0 && value ? `Precio con descuento: ${formatMoney(discountedPrice(price, value), form.currency)}.` : '';
  };
  const percentInput = (props, value, onChange) => <Input {...props} inputMode="numeric" placeholder="25" maxLength={2} value={value} onChange={event => onChange(event.target.value)} disabled={busy} />;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError(''); setSaved(false);
    let args;
    if (!storeId) {
      setBusy(true);
      try {
        const subdomain = sentSubdomain(form.subdomain);
        const id = await create({ name: form.name, status: form.status, currency: form.currency.trim().toUpperCase(), language: form.language, ...(subdomain ? { subdomain } : {}) });
        navigate(`/panel/tiendas/${id}/landing`);
      } catch (failure) { setError(errorText(failure, 'No se pudo crear la tienda. Volvé a intentar.')); }
      finally { setBusy(false); }
      return;
    }
    try {
      const productReference = products.find(product => product._id === form.mainProductId)?.referencePrice;
      args = toArgs(productReference !== undefined ? { ...form, compareAtPrice: '' } : form);
    } catch (invalid) {
      event.currentTarget.querySelectorAll('details').forEach(details => { details.open = true; });
      setError(invalid.message);
      return;
    }
    setBusy(true);
    try {
      if (show('settings') && form.language) args.language = form.language;
      const subdomain = sentSubdomain(form.subdomain);
      // The address is validated first, so a taken or invalid one stops the whole save.
      if (subdomain && subdomain !== (existing.subdomain ?? '')) await setSubdomain({ id: storeId, subdomain });
      await update({ id: storeId, ...args });
      // The server drops empty and repeated pixels, and an emptied address keeps the saved one: show what was saved.
      setForm(current => ({ ...current, subdomain: subdomain || (existing.subdomain ?? ''), metaPixelIds: [...new Set(args.tracking.metaPixelIds)] }));
      setSaved(true);
    } catch (failure) { setError(errorText(failure, 'No se pudo guardar la tienda. Volvé a intentar.')); }
    finally { setBusy(false); }
  }

  return <UploadContext.Provider value={upload}><form onSubmit={submit} className="mx-auto max-w-3xl space-y-6" aria-busy={busy}>
    <div className="space-y-3">
      <Button asChild variant="ghost" className="-ml-3"><Link to={storeId ? `/panel/tiendas/${storeId}` : "/panel/tiendas"}><ArrowLeft aria-hidden="true" />{storeId ? "Inicio de la tienda" : "Tiendas"}</Link></Button>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{storeId ? titles[section] || 'Configurar tienda' : 'Nueva tienda'}</h1>
        {storeId && <Button asChild variant="outline"><Link to={`/panel/tiendas/${storeId}/landing`}>Editar landing</Link></Button>}
      </div>
      {section === 'offer' && <p className="text-sm leading-6 text-muted-foreground">Configurá el producto principal, los bonus incluidos y los upsells de esta tienda. Desplegá cada sección y guardá todo junto.</p>}
    </div>

    {show('settings') && <Card>
      <CardHeader><CardTitle>Campaña</CardTitle><CardDescription>Solo las tiendas activas reciben visitas y ventas: con la landing o el quiz publicados, o con el checkout abierto por separado.</CardDescription></CardHeader>
      <CardContent className="grid gap-5 sm:grid-cols-2">
        <Field label="Idioma de la tienda" className="sm:col-span-2" hint={!storeId
          ? 'Es lo primero que define la tienda: la landing, el checkout, los pop-ups, /gracias, el soporte, los emails, el quiz y los avisos de compra nacen en este idioma, sin traducir nada.'
          : existing?.language && form.language !== existing.language
            ? <>Al guardar, los textos que nunca cambiaste pasan a {findLanguage(form.language)?.name.toLowerCase()}, junto con los emails, el soporte y los nombres de los productos. Los que escribiste vos quedan como están: traducilos con <Link className="underline" to={`/panel/tiendas/${storeId}/landing`}>«Traducir» en el editor de landing</Link>.</>
            : 'Los textos que nunca cambiaste, los emails y el soporte siguen este idioma.'}>{props =>
          <NativeSelect {...props} value={form.language} onChange={event => chooseLanguage(event.target.value)} disabled={busy} required>
            {!existing?.language && storeId && <option value="">Sin idioma (se muestra en inglés)</option>}
            {STORE_LANGUAGES.map(({ code, name, flag, nativeName }) => <option key={code} value={code}>{flag} {name}{nativeName !== name ? ` · ${nativeName}` : ''}</option>)}
          </NativeSelect>}
        </Field>
        {form.language && stripeLanguage(form.language) !== form.language && <p className="text-sm text-muted-foreground sm:col-span-2">Los campos de Stripe se muestran en inglés. El resto del checkout sigue el idioma de la tienda.</p>}
        <Field label="Nombre" className="sm:col-span-2">{props => <Input {...props} value={form.name} onChange={event => set({ name: event.target.value })} maxLength={120} required disabled={busy} />}</Field>
        <Field label="Subdominio" hint="Letras sin acentos, números y guiones: el espacio escribe un guion y los acentos se quitan solos. Es la dirección pública de la landing clásica y del quiz; guardar un cambio lo aplica de inmediato. Solo se edita acá." className="sm:col-span-2">{props => <Input {...props} value={form.subdomain} onChange={event => set({ subdomain: typedSubdomain(event.target.value) })} maxLength={63} autoCapitalize="none" spellCheck={false} disabled={busy} />}</Field>
        <Field label="Estado">{props => <NativeSelect {...props} value={form.status} onChange={event => set({ status: event.target.value })} disabled={busy}>
          <option value="draft">Borrador</option><option value="active">Activa</option>
        </NativeSelect>}</Field>
        <Field label="Moneda" hint={existing && form.currency !== existing.currency
          ? `Cambio de ${existing.currency} a ${form.currency}. No se convierten los importes. Revisá los precios y descuentos antes de guardar.`
          : 'Los precios de esta tienda se muestran y se cobran en Stripe en esta moneda.'}>{props => <CurrencySelect {...props} currencies={currencies.some(row => row.code === existing?.currency) || !existing ? currencies : [...currencies, { code: existing.currency, name: 'Moneda actual' }]} value={form.currency} onChange={currency => { setCurrencyChosen(true); set({ currency }); }} required disabled={busy} />}</Field>
        {!currencies.some(row => row.code === STORE_LANGUAGES.find(item => item.code === form.language)?.currency) &&
          <p className="text-sm text-muted-foreground sm:col-span-2">La moneda local aún no está habilitada. Podés elegir otra o <Link className="underline" to="/panel/idiomas">consultar las monedas de Stripe</Link>.</p>}
        {existing && form.currency !== existing.currency && <fieldset className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
          <legend className="mb-3 font-medium">Revisá los importes en {form.currency}</legend>
          <p className="text-sm text-muted-foreground sm:col-span-2">En el quiz solo se mostrarán precios tachados de {form.currency}. Podés cargarlos en el quiz o en el catálogo.</p>
          <Field label="Producto principal" hint={formatMoney(existing.offer.price, existing.currency)}>{props => priceInput(props, form.price, price => set({ price }))}</Field>
          {existing.checkout?.upsellReferences?.length > 0 && <p className="text-sm sm:col-span-2">Al guardar se quitan los precios tachados de extras en {existing.currency}. Se usarán los del catálogo en {form.currency} si están cargados.</p>}
          {existing.offer.compareAtPrice && <Field label="Precio de referencia" hint={formatMoney(existing.offer.compareAtPrice, existing.currency)}>{props => priceInput(props, form.compareAtPrice, compareAtPrice => set({ compareAtPrice }))}</Field>}
          {form.upsells.map((extra, i) => <Field key={extra.productId} label={`Extra ${i+1} · ${products.find(p => p._id === extra.productId)?.name ?? ''}`} hint={formatMoney(existing.offer.upsells.find(item => item.productId === extra.productId)?.price, existing.currency)}>
            {props => priceInput(props, extra.price, price => set({ upsells: form.upsells.map((row, j) => i === j ? { ...row, price } : row) }))}
          </Field>)}
          {form.bonuses.filter(id => existing.offer.bonuses.some(item => item.productId === id && item.referenceValue)).map(id => <Field key={id} label={`Bono · ${products.find(p => p._id === id)?.name ?? ''}`} hint={formatMoney(existing.offer.bonuses.find(item => item.productId === id).referenceValue, existing.currency)}>{props => priceInput(props, form.bonusValues[id], value => set({ bonusValues: { ...form.bonusValues, [id]: value } }))}</Field>)}
          {(form.postEnabled || existing.postPurchase.price > 0) && <Field label="Postcompra" hint={formatMoney(existing.postPurchase.price, existing.currency)}>{props => priceInput(props, form.postPrice, postPrice => set({ postPrice }))}</Field>}
        </fieldset>}
      </CardContent>
    </Card>}

    {show('main') && <OfferSection id="principal" title="Producto principal" icon={BookOpen} defaultOpen summary={storeProductName(products.find(product => product._id === form.mainProductId), form.language) || 'Elegí el ebook que vende esta campaña'}>
      <CardContent className="grid gap-5 sm:grid-cols-[1.6fr_1fr]">
        <Field label="Producto principal">{props => productSelect(props, form.mainProductId, mainProductId => set({ mainProductId }))}</Field>
        <Field label="Precio">{props => priceInput(props, form.price, price => set({ price }))}</Field>
        {form.mainProductId && <p className="text-sm leading-6 text-muted-foreground sm:col-span-2">La portada, descripción corta y precio de referencia se configuran en el producto. <Link to={`${productsPath}/${form.mainProductId}`} className="underline underline-offset-4">Editar presentación del producto</Link></p>}
        {form.compareAtPrice && products.find(product => product._id === form.mainProductId)?.referencePrice === undefined && <Field label="Precio de referencia anterior" hint="Se conserva por compatibilidad. Configurá el precio en el producto para unificarlo en todas las tiendas.">{props => priceInput(props, form.compareAtPrice, compareAtPrice => set({ compareAtPrice }))}</Field>}
      </CardContent>
    </OfferSection>}

    {show('bonuses') && <OfferSection id="bonos" title="Bonus gratis" icon={Gift} summary={form.bonuses.length ? `${form.bonuses.length} ${form.bonuses.length === 1 ? 'bonus incluido' : 'bonus incluidos'} en la compra` : 'Sin bonus incluidos'}>
      <CardContent className="space-y-4">
        <p className="text-sm leading-6 text-muted-foreground">Recursos de regalo incluidos en la compra. El valor de referencia es informativo y nunca se cobra.</p>
        {form.bonuses.length === 0 && <p className="text-sm text-muted-foreground">Esta tienda no incluye bonos.</p>}
        {form.bonuses.map((productId, index) => <div key={index} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label={`Bono ${index + 1}`}>{props => productSelect(props, productId, value => set({ bonuses: form.bonuses.map((id, i) => (i === index ? value : id)) }))}</Field>
          <Field label="Valor de referencia (opcional)">{props => priceInput(props, form.bonusValues[productId] || '', value => set({ bonusValues: { ...form.bonusValues, [productId]: value } }))}</Field>
          <Button type="button" variant="outline" size="icon" disabled={busy} aria-label={`Quitar bono ${index + 1}`} onClick={() => set({ bonuses: form.bonuses.filter((_, i) => i !== index) })}><Trash2 aria-hidden="true" /></Button>
        </div>)}
        <Button type="button" variant="outline" disabled={busy || form.bonuses.length >= 20} onClick={() => set({ bonuses: [...form.bonuses, ''] })}><Plus aria-hidden="true" />Agregar bono</Button>
      </CardContent>
    </OfferSection>}

    {show('upsells') && <OfferSection id="upsells" title="Upsells y precios" icon={Tag} summary={form.upsells.length ? `${form.upsells.length} ${form.upsells.length === 1 ? 'extra opcional' : 'extras opcionales'} en el checkout` : 'Sin extras opcionales'}>
      <CardContent className="space-y-4">
        <p className="text-sm leading-6 text-muted-foreground">Opcionales con precio propio. El comprador los marca en el checkout y se suman al mismo cobro, en este orden.</p>
        {form.upsells.length === 0 && <p className="text-sm text-muted-foreground">Esta tienda no ofrece extras.</p>}
        {form.upsells.map((upsell, index) => {
          const change = patch => set({ upsells: form.upsells.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
          return <fieldset key={index} className="grid gap-3 sm:grid-cols-[1.6fr_1fr_auto] sm:items-end">
            <legend className="sr-only">Extra {index + 1}</legend>
            <Field label={`Extra ${index + 1}`}>{props => productSelect(props, upsell.productId, productId => change({ productId }))}</Field>
            <Field label="Precio">{props => priceInput(props, upsell.price, price => change({ price }))}</Field>
            <Button type="button" variant="outline" size="icon" disabled={busy} aria-label={`Quitar extra ${index + 1}`} onClick={() => set({ upsells: form.upsells.filter((_, i) => i !== index) })}><Trash2 aria-hidden="true" /></Button>
          </fieldset>;
        })}
        <Button type="button" variant="outline" disabled={busy || form.upsells.length >= 10} onClick={() => set({ upsells: [...form.upsells, { productId: '', price: '' }] })}><Plus aria-hidden="true" />Agregar extra</Button>
      </CardContent>
    </OfferSection>}

    {show('post') && <Card>
      <CardHeader><CardTitle>Oferta post-compra</CardTitle><CardDescription>Se ofrece después del primer pago y se cobra con un segundo checkout. Si el comprador la rechaza, sigue a sus entregables.</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        {storeId && <p className="text-sm leading-6 text-muted-foreground">Los textos, beneficios y video VSL se configuran en <Link to={`/panel/tiendas/${storeId}/checkout#postPurchase`} target="_blank" rel="noreferrer" className="underline">la pestaña Post-compra de Checkout</Link>. Guardá aquí el producto y el precio antes de generar sus textos con IA.</p>}
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="size-5 accent-primary" checked={form.postEnabled} onChange={event => set({ postEnabled: event.target.checked })} disabled={busy} />
          Ofrecer un producto después de la compra
        </label>
        {!form.postEnabled && form.postProductId && <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">Producto asociado: {storeProductName(products.find(product => product._id === form.postProductId), form.language)}</span>
          <Button type="button" variant="outline" disabled={busy} onClick={() => set({ postProductId: '' })}>Quitar asociación</Button>
        </div>}
        {form.postEnabled && <div className="grid gap-5 sm:grid-cols-[1.6fr_1fr]">
          <Field label="Producto">{props => productSelect(props, form.postProductId, postProductId => set({ postProductId }))}</Field>
          <Field label="Precio">{props => priceInput(props, form.postPrice, postPrice => set({ postPrice }))}</Field>
          {storeId && section && <p className="text-sm leading-6 text-muted-foreground sm:col-span-2">El descuento que se ofrece si el comprador responde «No, gracias» {form.postDownPercent ? `(hoy ${form.postDownPercent}%) ` : ''}se configura en <Link to={`/panel/tiendas/${storeId}/downsell`} className="underline">Downsell</Link>.</p>}
        </div>}
      </CardContent>
    </Card>}

    {show('downsell') && <Card>
      <CardHeader><CardTitle>Downsell del producto principal</CardTitle><CardDescription>Cuando el visitante intenta volver atrás para abandonar la landing o el checkout, se abre un cartel con un regalo. Si acepta, ve el producto principal con sus bonos, sin extras, al precio con descuento. Se muestra una vez por pestaña.</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" className="size-5 accent-primary" checked={form.downEnabled} onChange={event => set({ downEnabled: event.target.checked })} disabled={busy} />
          Ofrecer un descuento al intentar salir
        </label>
        {form.downEnabled && <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Descuento %" className="sm:col-span-2" hint={`Entero entre 1 y 90, sobre el precio del producto principal. ${discountHint(form.price, form.downPercent)}`}>{props => percentInput(props, form.downPercent, downPercent => set({ downPercent }))}</Field>
          {storeId && <p className="text-sm leading-6 sm:col-span-2">Los textos del popup y de su página se editan y previsualizan en <Link className="underline" to={`/panel/tiendas/${storeId}/checkout#popupBack`}>Checkout → Popups</Link>.</p>}
          <div className="sm:col-span-2"><VideoField label="Video VSL de la oferta (opcional)" hint="Se muestra en la página de la oferta con descuento. Vacío: sin video." value={form.downVideoUrl} onChange={downVideoUrl => set({ downVideoUrl })} disabled={busy} /></div>
        </div>}
      </CardContent>
    </Card>}

    {show('downsell') && <Card>
      <CardHeader><CardTitle>Downsell de la oferta post-compra</CardTitle><CardDescription>Si el comprador responde «No, gracias» a la oferta post-compra, se le ofrece el mismo producto con este descuento. Si también lo rechaza y vuelve a la página, se le ofrece una última vez con 10 puntos más de descuento (o 10% si no hay descuento configurado).</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        {form.postEnabled
          ? <>
            <Field label="Descuento % (opcional)" hint={`Entero entre 1 y 90, sobre el precio de la oferta post-compra${toMinor(form.postPrice, form.currency) > 0 ? ` (${formatMoney(toMinor(form.postPrice, form.currency), form.currency)})` : ''}. Vacío: sin downsell. ${discountHint(form.postPrice, form.postDownPercent)}`}>{props => percentInput(props, form.postDownPercent, postDownPercent => set({ postDownPercent }))}</Field>
            {storeId && <p className="text-sm leading-6 text-muted-foreground">El título, texto y botón de esta oferta con descuento se editan en <Link to={`/panel/tiendas/${storeId}/checkout#postPurchaseDownsell`} target="_blank" rel="noreferrer" className="underline">la pestaña Post-compra de Checkout</Link>.</p>}
          </>
          : <p className="text-sm leading-6 text-muted-foreground">Esta tienda no tiene una oferta post-compra activa. {storeId ? <>Activala en <Link to={`/panel/tiendas/${storeId}/post-compra`} className="underline">Oferta post-compra</Link> para configurar su downsell.</> : 'Activala para configurar su downsell.'}</p>}
      </CardContent>
    </Card>}

    {storeId && show('settings') && <Card>
      <CardHeader><CardTitle>Seguimiento</CardTitle><CardDescription>Con un ID de Meta Pixel se envían los eventos PageView, InitiateCheckout y Purchase desde el navegador del visitante. Si varios portafolios comerciales anuncian esta tienda, cargá el pixel de cada uno: todos reciben los mismos eventos y Meta atribuye cada venta a la cuenta publicitaria que la generó.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        {form.metaPixelIds.length === 0 && <p className="text-sm text-muted-foreground">Esta tienda no usa pixel.</p>}
        {form.metaPixelIds.map((pixelId, index) => <div key={index} className="grid grid-cols-[1fr_auto] items-end gap-3">
          <Field label={`ID de Meta Pixel ${index + 1}`} hint={index === 0 ? 'Solo el número.' : undefined}>{props => <Input {...props} inputMode="numeric" value={pixelId} onChange={event => set({ metaPixelIds: form.metaPixelIds.map((id, i) => (i === index ? event.target.value : id)) })} maxLength={20} disabled={busy} />}</Field>
          <Button type="button" variant="outline" size="icon" disabled={busy} aria-label={`Quitar pixel ${index + 1}`} onClick={() => set({ metaPixelIds: form.metaPixelIds.filter((_, i) => i !== index) })}><Trash2 aria-hidden="true" /></Button>
        </div>)}
        <Button type="button" variant="outline" disabled={busy || form.metaPixelIds.length >= MAX_PIXELS} onClick={() => set({ metaPixelIds: [...form.metaPixelIds, ''] })}><Plus aria-hidden="true" />Agregar pixel</Button>
      </CardContent>
    </Card>}

    <ErrorAlert>{error}</ErrorAlert>
    <div className="flex flex-wrap items-center gap-3">
      <Button type="submit" size="lg" disabled={busy}>{busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}{busy ? 'Guardando…' : storeId ? 'Guardar cambios' : 'Crear tienda y armar landing'}</Button>
      {!storeId && <p className="text-sm text-muted-foreground">El producto principal, los bonos, extras y el pixel se configuran después desde la tienda.</p>}
      <p className="text-sm text-muted-foreground" role="status">{saved && <span className="inline-flex items-center gap-2"><Check className="size-4" aria-hidden="true" />Cambios guardados.</span>}</p>
    </div>
  </form></UploadContext.Provider>;
}
