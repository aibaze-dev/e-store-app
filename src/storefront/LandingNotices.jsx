import { useEffect, useState } from 'react';
import { useQuery } from 'convex/react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle, PackageCheck, X } from 'lucide-react';
import { api } from '@/lib/api.js';
import { classicTheme } from '../../shared/classic-design.js';
import { purchaseText, returnPurchaseCopy, supportChatCopy } from '../../shared/purchase-copy.js';
import { dismissReminder, forgetPurchaseSession, readPurchaseSession, reminderDismissed } from './returning-purchase.js';
import { closeNotice, forgetChat, noticeClosedAt, readChat } from './support-chat.js';
import './landing-notices.css';

// Promo bars of the landing templates, sticky at the top: the notices float right under them.
const PROMO = '.cl-promo, .sales-promo';

// On the landing, floating at the top for someone who has something waiting in this browser:
// a purchase (back to /gracias with its session id, which runs the normal thank-you flow) and
// an open support conversation (back to /soporte, whose key stays in localStorage). Both are
// checked by the server first. They do not cover the page or its buy button at the bottom.
// `subdomain` is the one in the address, the same one /gracias and /soporte saved them under.
export default function LandingNotices({ view, subdomain }) {
  const purchase = usePurchaseNotice(subdomain);
  const support = useSupportNotice(subdomain);
  const top = usePromoBottom(Boolean(purchase || support));
  if (!purchase && !support) return null;
  const language = view.store.language;
  const purchaseCopy = returnPurchaseCopy(language);
  const supportCopy = supportChatCopy(language);
  const storeName = view.content.footer?.brandName || view.store.name || '';
  return <div className="landing-notices" style={{ ...classicTheme(view.content.style?.accentColor), '--return-top': `${top}px` }}>
    {purchase && <FloatingNotice icon={PackageCheck} title={purchaseCopy.title} text={purchaseCopy.text} button={purchaseCopy.button} close={purchaseCopy.close}
      to={purchase.to} onGo={purchase.dismiss} onClose={purchase.dismiss} />}
    {support && <FloatingNotice icon={MessageCircle} dot={support.replied} title={supportCopy.bandTitle}
      text={support.replied ? purchaseText(supportCopy, 'bandReplied', { tienda: storeName }) : supportCopy.bandWaiting}
      button={supportCopy.openChat} close={purchaseCopy.close} to="soporte" onGo={support.dismiss} onClose={support.dismiss} />}
  </div>;
}

function usePurchaseNotice(subdomain) {
  const [sessionId] = useState(() => (reminderDismissed(subdomain) ? '' : readPurchaseSession(subdomain)));
  const valid = useQuery(api.storefront.returningPurchase, sessionId ? { subdomain, sessionId } : 'skip');
  const [open, setOpen] = useState(true);
  useEffect(() => { if (valid === false) forgetPurchaseSession(subdomain, sessionId); }, [valid, subdomain, sessionId]);
  if (!sessionId || valid !== true || !open) return null;
  return { to: `gracias?session_id=${encodeURIComponent(sessionId)}`, dismiss: () => { dismissReminder(subdomain); setOpen(false); } };
}

// Only while the conversation is open: a resolved one is not shown. Live, so the store's answer
// appears on the landing as it is sent.
function useSupportNotice(subdomain) {
  const [chat] = useState(() => readChat(subdomain));
  const thread = useQuery(api.contactRequests.thread, chat ? { subdomain, chat } : 'skip');
  const [closedAt, setClosedAt] = useState(() => noticeClosedAt(subdomain));
  // A key the server no longer accepts is forgotten, as /soporte does.
  useEffect(() => { if (chat && thread === null) forgetChat(subdomain, chat); }, [chat, thread, subdomain]);
  const last = thread?.messages.at(-1);
  if (!last || thread.status !== 'open' || closedAt === last.id) return null;
  return { replied: last.from === 'store', dismiss: () => { closeNotice(subdomain, last.id); setClosedAt(last.id); } };
}

// Follows the promo bar while it is on screen, then stays at the top edge.
function usePromoBottom(active) {
  const [top, setTop] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setTop(Math.max(0, document.querySelector(PROMO)?.getBoundingClientRect().bottom ?? 0)));
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [active]);
  return top;
}

// One notice alone, without the stored keys or the server check.
export function FloatingNotice({ icon: Icon, dot = false, title, text, button, close, to, onGo, onClose }) {
  return <aside className="return-purchase" aria-label={title}>
    <span className="return-purchase-icon" aria-hidden="true"><Icon />{dot && <i className="return-purchase-dot" />}</span>
    <p className="return-purchase-copy"><strong>{title}</strong><span>{text}</span></p>
    <Link className="return-purchase-go" to={to} onClick={onGo}><span>{button}</span><ArrowRight aria-hidden="true" /></Link>
    <button type="button" className="return-purchase-close" aria-label={close} onClick={onClose}><X aria-hidden="true" /></button>
  </aside>;
}
