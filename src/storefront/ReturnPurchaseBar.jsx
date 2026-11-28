import { useEffect, useState } from 'react';
import { useQuery } from 'convex/react';
import { Link } from 'react-router-dom';
import { ArrowRight, PackageCheck, X } from 'lucide-react';
import { api } from '@/lib/api.js';
import { classicTheme } from '../../shared/classic-design.js';
import { returnPurchaseCopy } from '../../shared/purchase-copy.js';
import { dismissReminder, forgetPurchaseSession, readPurchaseSession, reminderDismissed } from './returning-purchase.js';
import './return-purchase.css';

// Promo bars of the landing templates, sticky at the top: the notice floats right under them.
const PROMO = '.cl-promo, .sales-promo';

// On the landing: someone who already bought here in this browser sees a floating bar at the
// top with a link back to /gracias and their session id, which runs the normal thank-you flow
// (links, offer, support). It does not cover the page or its buy button at the bottom.
// `subdomain` is the one in the address, the same one /gracias saved the purchase under.
export default function ReturnPurchaseBar({ view, subdomain }) {
  const [sessionId] = useState(() => (reminderDismissed(subdomain) ? '' : readPurchaseSession(subdomain)));
  const valid = useQuery(api.storefront.returningPurchase, sessionId ? { subdomain, sessionId } : 'skip');
  const [open, setOpen] = useState(true);
  const [top, setTop] = useState(0);
  const visible = Boolean(sessionId) && valid === true && open;
  useEffect(() => { if (valid === false) forgetPurchaseSession(subdomain, sessionId); }, [valid, subdomain, sessionId]);
  // Follows the promo bar while it is on screen, then stays at the top edge.
  useEffect(() => {
    if (!visible) return undefined;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setTop(Math.max(0, document.querySelector(PROMO)?.getBoundingClientRect().bottom ?? 0)));
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [visible]);
  if (!visible) return null;
  const close = () => { dismissReminder(subdomain); setOpen(false); };
  return <ReturnPurchaseNotice copy={returnPurchaseCopy(view.store.language)} accentColor={view.content.style?.accentColor} top={top}
    to={`gracias?session_id=${encodeURIComponent(sessionId)}`} onGo={() => dismissReminder(subdomain)} onClose={close} />;
}

// The bar alone, without the stored session or the server check.
export function ReturnPurchaseNotice({ copy, accentColor, top = 0, to, onGo, onClose }) {
  return <aside className="return-purchase" aria-label={copy.title} style={{ ...classicTheme(accentColor), '--return-top': `${top}px` }}>
    <span className="return-purchase-icon" aria-hidden="true"><PackageCheck /></span>
    <p className="return-purchase-copy"><strong>{copy.title}</strong><span>{copy.text}</span></p>
    <Link className="return-purchase-go" to={to} onClick={onGo}><span>{copy.button}</span><ArrowRight aria-hidden="true" /></Link>
    <button type="button" className="return-purchase-close" aria-label={copy.close} onClick={onClose}><X aria-hidden="true" /></button>
  </aside>;
}
