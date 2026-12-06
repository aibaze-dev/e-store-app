import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { Check, LoaderCircle, Send } from 'lucide-react';
import { api } from '@/lib/api.js';
import { EMAIL_ERRORS, errorText, formatDate, formatMoney, formatRelative } from '@/lib/format.js';
import { findLanguage } from '../../shared/languages.js';
import OrderStatusBadge from '@/components/OrderStatusBadge.jsx';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, PageSkeleton } from '@/components/Field.jsx';
import { useStoreWorkspace } from './StoreWorkspace.jsx';
import { cn } from '@/lib/utils.js';

const ROLE_LABELS = { main: 'Principal', bonus: 'Bono', upsell: 'Extra', post_purchase: 'Post-compra' };
const RECOVERY_LABELS = { sent: 'Email enviado', failed: 'El email falló', skipped: 'Email no enviado' };
const RECOVERY_ERRORS = { ...EMAIL_ERRORS, status_changed: 'ya compró' };
// Who still has to be contacted, and who already got (or is getting) the recovery email.
const TABS = { unsent: 'Sin enviar', sent: 'Enviados' };
const EMPTY_TABS = {
  unsent: ['No queda nadie sin enviar', 'Todas las personas de la lista ya recibieron el email de recuperación. Las ves en «Enviados».'],
  sent: ['Todavía no enviaste ningún email', 'Cuando toques «Enviar email» en una persona, pasa a esta pestaña con el estado del envío.'],
};

// Campaign and ad of the link that brought the person, when the order has them.
const campaignLabel = attribution => attribution ? [attribution.campaign || attribution.campaignId, attribution.content || attribution.adId].filter(Boolean).join(' › ') || attribution.source || '' : '';

function useNow(every) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), every); return () => window.clearInterval(timer); }, [every]);
  return now;
}

// Progress of a send in flight, following convex/recovery.ts's `phase`: Claude writing the
// texts, then sending. Before the server has the row (`phase` absent) it is being queued.
const PHASE_LABELS = { queued: 'Preparando el email…', writing: 'Claude está escribiendo el email…', sending: 'Enviando el email…', retrying: 'Reintentando el envío…' };
export function RecoveryProgress({ phase = 'queued', withAi }) {
  const steps = [...(withAi ? [['writing', 'Redactar']] : []), ['sending', 'Enviar']];
  const current = steps.findIndex(([id]) => id === (phase === 'retrying' ? 'sending' : phase));
  return <div role="status" aria-live="polite" className="space-y-1.5 rounded-lg border bg-muted/40 px-3 py-2">
    <p className="flex items-center gap-1.5 text-xs leading-5 font-medium text-foreground">
      <LoaderCircle className="size-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />{PHASE_LABELS[phase]}
    </p>
    {steps.length > 1 && <ol className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Pasos del envío">
      {steps.map(([id, label], index) => {
        const state = current < 0 || index > current ? 'todo' : index < current ? 'done' : 'active';
        return <li key={id} className="flex items-center gap-1.5" aria-current={state === 'active' ? 'step' : undefined}>
          {index > 0 && <span className={cn('h-px w-3', state === 'todo' ? 'bg-border' : 'bg-primary')} aria-hidden="true" />}
          {state === 'done'
            ? <Check className="size-3 text-primary" aria-hidden="true" />
            : <span className={cn('size-1.5 rounded-full', state === 'active' ? 'bg-primary' : 'bg-border')} aria-hidden="true" />}
          <span className={cn(state === 'active' && 'font-medium text-foreground')}>{label}{state === 'done' && <span className="sr-only"> (listo)</span>}</span>
        </li>;
      })}
    </ol>}
    {phase === 'writing' && <p className="text-xs leading-5 text-muted-foreground">Suele tardar unos segundos. Podés seguir con otras personas.</p>}
  </div>;
}

// Recovery email of one person: "we saw you couldn't finish your purchase" with a link back
// to the checkout, in the store's language (convex/recovery.ts), its texts written by Claude
// from what we know of the person when it is configured. One click sends it.
export function RecoveryCell({ storeId, row, canSend, onSend: onSent, now }) {
  const send = useMutation(api.recovery.send);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recovery = row.recovery;
  const pending = recovery?.status === 'pending';
  async function onSend() {
    setBusy(true); setError('');
    try { onSent?.(row.email); await send({ storeId, email: row.email }); }
    catch (cause) { setError(errorText(cause, 'No se pudo enviar el email. Volvé a intentar.')); }
    finally { setBusy(false); }
  }
  // While the click is in flight the list may still show the previous email: its row is not the new one yet.
  if (pending || busy) return <div className="space-y-2">
    <RecoveryProgress phase={pending ? recovery.phase : undefined} withAi={pending ? recovery.withAi : false} />
    {error && <p role="alert" className="text-xs leading-5 text-destructive">{error}</p>}
  </div>;
  return <div className="space-y-2">
    {recovery && <div className="space-y-0.5 text-xs leading-5">
      <p className={cn('font-medium', recovery.status === 'sent' ? 'text-foreground' : recovery.status === 'failed' ? 'text-destructive' : 'text-muted-foreground')}>
        {RECOVERY_LABELS[recovery.status]}{recovery.status !== 'sent' && RECOVERY_ERRORS[recovery.error] ? `: ${RECOVERY_ERRORS[recovery.error]}` : ''}
      </p>
      {/* When the last email actually reached Resend; a later failed attempt does not reset it. */}
      {recovery.lastSentAt
        ? <p className="text-muted-foreground">Último envío <time dateTime={new Date(recovery.lastSentAt).toISOString()} title={formatDate(recovery.lastSentAt)}>{formatRelative(recovery.lastSentAt, now)}</time></p>
        : <p className="text-muted-foreground">{formatDate(recovery.sentAt)}</p>}
      {(recovery.personalized || recovery.sentCount > 1) && <p className="text-muted-foreground">{[recovery.personalized && 'Escrito con IA', recovery.sentCount > 1 && `${recovery.sentCount} emails enviados`].filter(Boolean).join(' · ')}</p>}
    </div>}
    {canSend && <Button size="sm" variant={recovery ? 'outline' : 'default'} onClick={onSend}>
      <Send aria-hidden="true" />
      {recovery ? 'Reenviar email' : 'Enviar email'}
    </Button>}
    {error && <p role="alert" className="text-xs leading-5 text-destructive">{error}</p>}
  </div>;
}

// "Checkouts fallidos": who left their email in the checkout and did not buy (convex/recovery.ts).
export default function FailedCheckoutsPage() {
  const { store } = useStoreWorkspace();
  const [tab, setTab] = useState('unsent');
  const rows = useQuery(api.recovery.failedCheckouts, store ? { storeId: store._id } : 'skip');
  // Someone sent from «Sin enviar» stays there while the email is on its way, so the progress
  // is visible where the click was; once it settles the row moves to «Enviados».
  const [inFlight, setInFlight] = useState(() => new Set());
  const staying = row => row.recovery?.status === 'pending' && inFlight.has(row.email.toLowerCase());
  const byTab = rows && { unsent: rows.filter(row => !row.recovery || staying(row)), sent: rows.filter(row => row.recovery && !staying(row)) };
  // "Último envío hace 3 minutos" keeps itself current while the page is open.
  const now = useNow(60_000);
  const markSending = email => setInFlight(current => new Set(current).add(email.toLowerCase()));
  // A finished send lets go of its row, so a later resend from «Enviados» stays there.
  useEffect(() => {
    if (!rows || inFlight.size === 0) return;
    const settled = rows.filter(row => row.recovery && row.recovery.status !== 'pending' && inFlight.has(row.email.toLowerCase()));
    if (settled.length) setInFlight(current => { const next = new Set(current); settled.forEach(row => next.delete(row.email.toLowerCase())); return next; });
  }, [rows, inFlight]);
  const visible = byTab?.[tab];
  const canSend = useQuery(api.contactRequests.canReply, {});
  const language = findLanguage(store?.language)?.name || 'Inglés';
  return <div className="space-y-6">
    <div className="space-y-1">
      <h1 className="text-3xl font-semibold tracking-tight">Checkouts fallidos</h1>
      <p className="text-sm leading-6 text-muted-foreground">Personas que completaron su email en el checkout de {store?.name || 'esta tienda'} y no compraron: su pago venció o fue rechazado y no tienen otra compra pagada con ese email. Una fila por email, con su último intento.</p>
      <p className="text-sm leading-6 text-muted-foreground">«Enviar email» les manda un recordatorio en {language.toLowerCase()} (el idioma de la tienda) con lo que iban a llevarse y un botón de vuelta al checkout. Quien compra después sale de la lista sola.</p>
      <p className="text-sm leading-6 text-muted-foreground">Con <code>ANTHROPIC_API_KEY</code> configurada, Claude escribe el asunto y el texto de cada email con lo que sabemos de la persona: sus respuestas si vino del quiz, o la propuesta de la landing clásica. Sin precios, descuentos ni promesas inventadas. Si la IA falla, sale el texto fijo de siempre.</p>
      {canSend === false && <p className="text-sm leading-6 text-muted-foreground">El envío de emails no está configurado (<code>RESEND_API_KEY</code> y <code>EMAIL_FROM</code> en Convex): por ahora solo se puede ver la lista.</p>}
    </div>

    {rows === undefined && <PageSkeleton label="Cargando checkouts fallidos" />}
    {rows?.length === 0 && <EmptyState title="No hay checkouts fallidos">
      <p>Cuando alguien escriba su email en el checkout y el pago venza sin completarse, aparece acá.</p>
    </EmptyState>}
    {rows?.length > 0 && <>
      <div className="catalog-segmented" role="group" aria-label="Filtrar por envío del email de recuperación">
        {Object.entries(TABS).map(([value, label]) =>
          <button type="button" key={value} aria-pressed={tab === value} className={tab === value ? 'is-active' : ''} onClick={() => setTab(value)}>{label} ({byTab[value].length})</button>
        )}
      </div>
      {rows.length >= 200 && <p className="text-sm text-muted-foreground">Se muestran las 200 personas con el intento más reciente.</p>}
      {visible.length === 0 && <EmptyState title={EMPTY_TABS[tab][0]}><p>{EMPTY_TABS[tab][1]}</p></EmptyState>}
    </>}
    {visible?.length > 0 && <>
      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead>Último intento</TableHead><TableHead>Persona</TableHead><TableHead>Qué iba a comprar</TableHead><TableHead>Total</TableHead><TableHead>Estado</TableHead><TableHead>Recuperación</TableHead></TableRow></TableHeader>
          <TableBody>{visible.map(row => <TableRow key={row.email.toLowerCase()}>
            <TableCell className="whitespace-nowrap">{formatDate(row.lastAttemptAt)}
              {row.attempts > 1 && <span className="block text-xs text-muted-foreground">{row.attempts} intentos desde {formatDate(row.firstAttemptAt)}</span>}</TableCell>
            <TableCell className="min-w-44">{row.name && <span className="block">{row.name}</span>}
              <a className="block text-xs break-all text-muted-foreground underline underline-offset-4" href={`mailto:${row.email}`}>{row.email}</a>
              {campaignLabel(row.attribution) && <span className="mt-1 block text-xs break-words text-muted-foreground">Campaña: {campaignLabel(row.attribution)}</span>}</TableCell>
            <TableCell className="min-w-64">
              <ul className="space-y-1">{row.items.map((item, index) => <li key={index}>{item.name} <span className="text-xs text-muted-foreground">· {ROLE_LABELS[item.role]}</span></li>)}</ul>
            </TableCell>
            <TableCell className="font-medium whitespace-nowrap">{formatMoney(row.total, row.currency)}</TableCell>
            <TableCell className="min-w-32"><OrderStatusBadge status={row.status} /></TableCell>
            <TableCell className="min-w-40"><RecoveryCell storeId={store._id} row={row} canSend={canSend} onSend={tab === 'unsent' ? markSending : undefined} now={now} /></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </div>
    </>}
  </div>;
}
