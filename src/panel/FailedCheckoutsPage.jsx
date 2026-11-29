import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { LoaderCircle, Send } from 'lucide-react';
import { api } from '@/lib/api.js';
import { EMAIL_ERRORS, errorText, formatDate, formatMoney } from '@/lib/format.js';
import { findLanguage } from '../../shared/languages.js';
import OrderStatusBadge from '@/components/OrderStatusBadge.jsx';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { EmptyState, PageSkeleton } from '@/components/Field.jsx';
import { useStoreWorkspace } from './StoreWorkspace.jsx';

const ROLE_LABELS = { main: 'Principal', bonus: 'Bono', upsell: 'Extra', post_purchase: 'Post-compra' };
const RECOVERY_LABELS = { pending: 'Enviando email…', sent: 'Email enviado', failed: 'El email falló', skipped: 'Email no enviado' };
const RECOVERY_ERRORS = { ...EMAIL_ERRORS, status_changed: 'ya compró' };
// Who still has to be contacted, and who already got (or is getting) the recovery email.
const TABS = { unsent: 'Sin enviar', sent: 'Enviados' };
const EMPTY_TABS = {
  unsent: ['No queda nadie sin enviar', 'Todas las personas de la lista ya recibieron el email de recuperación. Las ves en «Enviados».'],
  sent: ['Todavía no enviaste ningún email', 'Cuando toques «Enviar email» en una persona, pasa a esta pestaña con el estado del envío.'],
};

// Campaign and ad of the link that brought the person, when the order has them.
const campaignLabel = attribution => attribution ? [attribution.campaign || attribution.campaignId, attribution.content || attribution.adId].filter(Boolean).join(' › ') || attribution.source || '' : '';

// Recovery email of one person: "we saw you couldn't finish your purchase" with a link back
// to the checkout, in the store's language (convex/recovery.ts). One click sends it.
function RecoveryCell({ storeId, row, canSend }) {
  const send = useMutation(api.recovery.send);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recovery = row.recovery;
  const pending = recovery?.status === 'pending';
  async function onSend() {
    setBusy(true); setError('');
    try { await send({ storeId, email: row.email }); }
    catch (cause) { setError(errorText(cause, 'No se pudo enviar el email. Volvé a intentar.')); }
    finally { setBusy(false); }
  }
  return <div className="space-y-2">
    {recovery && <p className="text-xs leading-5 text-muted-foreground">{RECOVERY_LABELS[recovery.status]}{recovery.status !== 'sent' && recovery.status !== 'pending' && RECOVERY_ERRORS[recovery.error] ? `: ${RECOVERY_ERRORS[recovery.error]}` : ''}<span className="block">{formatDate(recovery.sentAt)}</span></p>}
    {canSend && <Button size="sm" variant={recovery ? 'outline' : 'default'} onClick={onSend} disabled={busy || pending}>
      {busy || pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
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
  const byTab = rows && { unsent: rows.filter(row => !row.recovery), sent: rows.filter(row => row.recovery) };
  const visible = byTab?.[tab];
  const canSend = useQuery(api.contactRequests.canReply, {});
  const language = findLanguage(store?.language)?.name || 'Inglés';
  return <div className="space-y-6">
    <div className="space-y-1">
      <h1 className="text-3xl font-semibold tracking-tight">Checkouts fallidos</h1>
      <p className="text-sm leading-6 text-muted-foreground">Personas que completaron su email en el checkout de {store?.name || 'esta tienda'} y no compraron: su pago venció o fue rechazado y no tienen otra compra pagada con ese email. Una fila por email, con su último intento.</p>
      <p className="text-sm leading-6 text-muted-foreground">«Enviar email» les manda un recordatorio en {language.toLowerCase()} (el idioma de la tienda) con lo que iban a llevarse y un botón de vuelta al checkout. Quien compra después sale de la lista sola.</p>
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
            <TableCell className="min-w-40"><RecoveryCell storeId={store._id} row={row} canSend={canSend} /></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </div>
    </>}
  </div>;
}
