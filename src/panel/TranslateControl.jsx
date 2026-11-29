import { useState } from 'react';
import { Languages, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ErrorAlert, Field } from '@/components/Field.jsx';
import { errorText } from '@/lib/format.js';
import { STORE_LANGUAGES, findLanguage } from '../../shared/languages.js';

// Translates with AI the texts the seller wrote in the landing or the quiz. `onTranslate(language)`
// does the work and saves the result as a draft; this control picks the language and shows progress.
// One store, one language: a translation to another language moves the store there when it is
// published, so it asks first. `currentLanguage` is the one the draft is written in.
export default function TranslateControl({ what, currentLanguage, disabled, onTranslate, onBusy }) {
  const [language, setLanguage] = useState('en');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const target = findLanguage(language)?.name.toLowerCase();
  const moves = language !== (currentLanguage || 'en');
  async function run() {
    if (busy) return;
    if (moves && !confirming) { setConfirming(true); return; }
    setConfirming(false); setBusy(true); onBusy?.(true); setError('');
    try { await onTranslate(language); }
    catch (failure) { setError(errorText(failure, 'No se pudo traducir. Volvé a intentar; tu borrador sigue intacto.')); }
    finally { setBusy(false); onBusy?.(false); }
  }
  return <section className="landing-tool" aria-busy={busy}>
    <h2><Languages aria-hidden="true" />Traducir {what}</h2>
    <p>La IA traduce los textos que escribiste y los guarda como borrador. Los textos que nunca cambiaste no pasan por la IA: ya están escritos en cada idioma y siguen al de la tienda. Se conservan las fotos, los colores, los precios y la versión publicada.{what === 'el quiz'
      ? ' El checkout se traduce aparte, desde la pestaña Checkout del editor de landing.'
      : ' Incluye el checkout, la post-compra y los pop-ups. Los avisos de compra pasan a nombres y ciudades de países que hablan ese idioma.'} Puede tardar hasta un minuto.</p>
    <div className="landing-tool-actions">
      <Field label="Idioma de destino" className="landing-tool-language">{ids => <NativeSelect {...ids} value={language} disabled={disabled || busy} onChange={event => { setLanguage(event.target.value); setConfirming(false); }}>
        {STORE_LANGUAGES.map(({ code, nativeName }) => <option key={code} value={code}>{nativeName}</option>)}
      </NativeSelect>}</Field>
      {!confirming && <Button type="button" variant="outline" disabled={disabled || busy} onClick={run}>{busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Languages aria-hidden="true" />}{busy ? 'Traduciendo…' : 'Traducir'}</Button>}
    </div>
    {confirming && <Alert role="alertdialog" aria-label="Confirmar el cambio de idioma">
      <AlertDescription className="space-y-3">
        <p>Una tienda vende en un solo idioma. Al publicar este borrador, la tienda pasa a {target}: los emails, el soporte, el formulario de Stripe y todos los textos por defecto cambian con ella. Hasta que publiques, la tienda sigue como está.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={run}><Languages aria-hidden="true" />Traducir a {target}</Button>
          <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>Cancelar</Button>
        </div>
      </AlertDescription>
    </Alert>}
    <ErrorAlert>{error}</ErrorAlert>
  </section>;
}
