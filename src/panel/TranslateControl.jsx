import { useState } from 'react';
import { Languages, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { ErrorAlert, Field } from '@/components/Field.jsx';
import { errorText } from '@/lib/format.js';
import { LANGUAGES } from '../../shared/translate.js';

// Translates every text of the landing or the quiz with AI. `onTranslate(language)` does the
// work and saves the result as a draft; this control only picks the language and shows progress.
export default function TranslateControl({ what, disabled, onTranslate, onBusy }) {
  const [language, setLanguage] = useState('en');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run() {
    if (busy) return;
    setBusy(true); onBusy?.(true); setError('');
    try { await onTranslate(language); }
    catch (failure) { setError(errorText(failure, 'No se pudo traducir. Volvé a intentar; tu borrador sigue intacto.')); }
    finally { setBusy(false); onBusy?.(false); }
  }
  return <section className="landing-tool" aria-busy={busy}>
    <h2><Languages aria-hidden="true" />Traducir {what}</h2>
    <p>La IA traduce los textos y los guarda como borrador. Se conservan las fotos, los colores, los precios y la versión publicada.{what === 'el quiz'
      ? ' También pasan a ese idioma sus textos fijos: botones por defecto, campos de contacto y errores. El checkout se traduce aparte, desde la pestaña Checkout del editor de landing.'
      : ' Incluye el checkout, la post-compra y los pop-ups. Los avisos de compra pasan a nombres y ciudades de países que hablan ese idioma.'} Puede tardar hasta un minuto.</p>
    <div className="landing-tool-actions">
      <Field label="Idioma de destino" className="landing-tool-language">{ids => <NativeSelect {...ids} value={language} disabled={disabled || busy} onChange={event => setLanguage(event.target.value)}>
        {Object.entries(LANGUAGES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </NativeSelect>}</Field>
      <Button type="button" variant="outline" disabled={disabled || busy} onClick={run}>{busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Languages aria-hidden="true" />}{busy ? 'Traduciendo…' : 'Traducir'}</Button>
    </div>
    <ErrorAlert>{error}</ErrorAlert>
  </section>;
}
