import { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { api } from '@/lib/api.js';
import { trackPageView } from '@/lib/pixel.js';
import { CUSTOM_CHECKOUT_MESSAGE, CUSTOM_SANDBOX, customDocument, customPriceValues } from '../../shared/custom-landing.js';
import { useStorePresence } from './useStorePresence.js';
import { useViewTracking } from './useViewTracking.js';

// The pasted HTML runs in a sandboxed frame: its scripts work, but without Ateneo's origin they
// reach no session, cookie or checkout, and no CSS crosses in either direction. Its links to
// /checkout only ask this page, by message, to open the checkout.
export function CustomFrame({ html, language, price, compareAtPrice, currency, title, onCheckout, className = '', style }) {
  const frame = useRef(null);
  const page = useMemo(() => customDocument({ html, language, values: customPriceValues({ price, compareAtPrice: compareAtPrice ?? undefined, currency }) }), [html, language, price, compareAtPrice, currency]);
  useEffect(() => {
    const listen = event => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== CUSTOM_CHECKOUT_MESSAGE) return;
      onCheckout?.();
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onCheckout]);
  return <iframe ref={frame} title={title} srcDoc={page} sandbox={CUSTOM_SANDBOX} className={className} style={{ display: 'block', width: '100%', border: 0, ...style }} />;
}

function CustomPage({ view }) {
  const navigate = useNavigate();
  useStorePresence(view.subdomain, 'landing');
  useViewTracking(view.subdomain, 'landing', view.store.id, 'custom');
  useEffect(() => { document.title = view.productName || view.store.name; }, [view.productName, view.store.name]);
  useEffect(() => { trackPageView(view.store.metaPixelIds); }, [view.store.metaPixelIds]);
  return <div style={{ position: 'fixed', inset: 0 }}>
    <CustomFrame html={view.html} language={view.store.language} price={view.price} compareAtPrice={view.compareAtPrice} currency={view.store.currency}
      title={view.productName || view.store.name} style={{ height: '100dvh' }}
      onCheckout={() => navigate('../checkout', { state: { origin: 'custom' } })} />
  </div>;
}

export default function CustomLanding({ subdomain, loading, unavailable }) {
  const view = useQuery(api.storefront.getCustom, { subdomain });
  if (view === undefined) return loading;
  return view ? <CustomPage view={view} /> : unavailable;
}
