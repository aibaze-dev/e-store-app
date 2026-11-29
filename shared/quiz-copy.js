// Texts of the public quiz that are not part of the quiz document: default buttons, contact
// fields, screen-reader labels and validation messages. They follow the quiz language, so a
// translated quiz has no leftover text in another language.
import { STORE_LANGUAGE_CODES } from './languages.js';
import { formatLandingText } from './landing-copy.js';

// Answer errors are raised in English by shared/quiz.js, on the browser and on the server;
// each language maps that message to its own.
const ERRORS = [
  'Please answer this question to continue.',
  'Please choose a valid option.',
  'Please check the options you selected.',
  'Please check how many options you selected.',
  'This option can’t be combined with others.',
  'Please choose a valid unit.',
  'Please enter a number within the allowed range.',
  'Please enter up to 2,000 characters.',
  'Please enter a valid date within the allowed range.',
  'Please check your contact details.',
  'Please check your name and email.',
  'Your session changed. Reload the page to continue where you left off.',
  'There is no previous screen.',
  'This quiz is already finished.',
  'This quiz is not available.',
  'This quiz is not published.',
  'Please enable browser storage so we can save your quiz progress.',
  'We couldn’t load the quiz.',
  'Your answer wasn’t saved. It’s still here; please try again.',
  'We couldn’t continue. Please try again.',
];
const errors = (...texts) => Object.fromEntries(ERRORS.map((message, index) => [message, texts[index]]));

export const QUIZ_COPY = {
  en: {
    locale: 'en-US',
    back: 'Back', progress: 'Quiz progress', noScreens: 'This quiz has no screens available.', terms: 'Terms', privacy: 'Privacy',
    unavailable: 'This quiz is not available.', tryAgain: 'Try again', loading: 'Loading quiz',
    continue: 'Continue', saving: 'Saving…', skip: 'Skip', unit: 'Unit',
    name: 'Name', email: 'Email', optional: '{campo} (optional)', namePlaceholder: 'Your name', emailPlaceholder: 'you@email.com',
    planReady: 'Your personalized plan is ready', planReadyFor: '{nombre}, your plan is ready', result: 'Your result', cta: 'Get my plan',
    now: 'Now', before: 'Before', after: 'After', video: 'Video', chartValue: 'Value', chartValues: 'Chart values',
    save: 'Save {porcentaje}% today', regularPrice: 'Regular price {precio}', todayPrice: 'Today’s price', price: 'Price',
    paymentNote: 'One-time payment · No subscription', free: 'FREE', trust: ['🔒 Secure payment', '⚡ Instant access'],
    buyers: '{cantidad} people already got it', outOf: '{valor} of {total}', rating: '{valor} out of 5', story: 'Story {numero} of {total}', showStory: 'Show story {numero}',
    errors: {},
  },
  es: {
    locale: 'es',
    back: 'Atrás', progress: 'Progreso del quiz', noScreens: 'Este quiz no tiene pantallas disponibles.', terms: 'Términos', privacy: 'Privacidad',
    unavailable: 'Este quiz no está disponible.', tryAgain: 'Reintentar', loading: 'Cargando el quiz',
    continue: 'Continuar', saving: 'Guardando…', skip: 'Omitir', unit: 'Unidad',
    name: 'Nombre', email: 'Email', optional: '{campo} (opcional)', namePlaceholder: 'Tu nombre', emailPlaceholder: 'tu@email.com',
    planReady: 'Tu plan personalizado está listo', planReadyFor: '{nombre}, tu plan está listo', result: 'Tu resultado', cta: 'Quiero mi plan',
    now: 'Ahora', before: 'Antes', after: 'Después', video: 'Video', chartValue: 'Valor', chartValues: 'Valores del gráfico',
    save: 'Ahorra {porcentaje}% hoy', regularPrice: 'Precio habitual {precio}', todayPrice: 'Precio de hoy', price: 'Precio',
    paymentNote: 'Pago único · Sin suscripción', free: 'GRATIS', trust: ['🔒 Pago seguro', '⚡ Acceso inmediato'],
    buyers: '{cantidad} personas ya lo tienen', outOf: '{valor} de {total}', rating: '{valor} de 5', story: 'Historia {numero} de {total}', showStory: 'Ver historia {numero}',
    errors: errors(
      'Responde esta pregunta para continuar.', 'Elige una opción válida.', 'Revisa las opciones que elegiste.', 'Revisa cuántas opciones elegiste.',
      'Esta opción no se puede combinar con otras.', 'Elige una unidad válida.', 'Ingresa un número dentro del rango permitido.', 'Escribe hasta 2000 caracteres.',
      'Ingresa una fecha válida dentro del rango permitido.', 'Revisa tus datos de contacto.', 'Revisa tu nombre y tu email.',
      'Tu sesión cambió. Recarga la página para continuar donde estabas.', 'No hay una pantalla anterior.', 'Este quiz ya terminó.',
      'Este quiz no está disponible.', 'Este quiz no está disponible.',
      'Activa el almacenamiento del navegador para que podamos guardar tu progreso en el quiz.', 'No pudimos cargar el quiz.',
      'Tu respuesta no se guardó. Sigue aquí; inténtalo de nuevo.', 'No pudimos continuar. Inténtalo de nuevo.',
    ),
  },
  pt: {
    locale: 'pt-BR',
    back: 'Voltar', progress: 'Progresso do quiz', noScreens: 'Este quiz não tem telas disponíveis.', terms: 'Termos', privacy: 'Privacidade',
    unavailable: 'Este quiz não está disponível.', tryAgain: 'Tentar de novo', loading: 'Carregando o quiz',
    continue: 'Continuar', saving: 'Salvando…', skip: 'Pular', unit: 'Unidade',
    name: 'Nome', email: 'E-mail', optional: '{campo} (opcional)', namePlaceholder: 'Seu nome', emailPlaceholder: 'voce@email.com',
    planReady: 'Seu plano personalizado está pronto', planReadyFor: '{nombre}, seu plano está pronto', result: 'Seu resultado', cta: 'Quero meu plano',
    now: 'Agora', before: 'Antes', after: 'Depois', video: 'Vídeo', chartValue: 'Valor', chartValues: 'Valores do gráfico',
    save: 'Economize {porcentaje}% hoje', regularPrice: 'Preço normal {precio}', todayPrice: 'Preço de hoje', price: 'Preço',
    paymentNote: 'Pagamento único · Sem assinatura', free: 'GRÁTIS', trust: ['🔒 Pagamento seguro', '⚡ Acesso imediato'],
    buyers: '{cantidad} pessoas já garantiram', outOf: '{valor} de {total}', rating: '{valor} de 5', story: 'História {numero} de {total}', showStory: 'Ver história {numero}',
    errors: errors(
      'Responda a esta pergunta para continuar.', 'Escolha uma opção válida.', 'Confira as opções que você selecionou.', 'Confira quantas opções você selecionou.',
      'Esta opção não pode ser combinada com outras.', 'Escolha uma unidade válida.', 'Digite um número dentro do intervalo permitido.', 'Digite até 2.000 caracteres.',
      'Digite uma data válida dentro do intervalo permitido.', 'Confira seus dados de contato.', 'Confira seu nome e e-mail.',
      'Sua sessão mudou. Recarregue a página para continuar de onde parou.', 'Não há uma tela anterior.', 'Este quiz já foi concluído.',
      'Este quiz não está disponível.', 'Este quiz não está disponível.',
      'Ative o armazenamento do navegador para salvarmos seu progresso no quiz.', 'Não foi possível carregar o quiz.',
      'Sua resposta não foi salva. Ela continua aqui; tente de novo.', 'Não foi possível continuar. Tente de novo.',
    ),
  },
  // Lithuanian declines the noun after a number (10 žmonių, 21 žmogus): the count goes after a colon.
  lt: {
    locale: 'lt',
    back: 'Atgal', progress: 'Testo eiga', noScreens: 'Šiame teste nėra rodomų ekranų.', terms: 'Sąlygos', privacy: 'Privatumas',
    unavailable: 'Šis testas nepasiekiamas.', tryAgain: 'Bandyti dar kartą', loading: 'Testas įkeliamas',
    continue: 'Tęsti', saving: 'Saugoma…', skip: 'Praleisti', unit: 'Vienetas',
    name: 'Vardas', email: 'El. paštas', optional: '{campo} (neprivaloma)', namePlaceholder: 'Jūsų vardas', emailPlaceholder: 'jusu@pastas.lt',
    planReady: 'Jūsų asmeninis planas paruoštas', planReadyFor: '{nombre}, jūsų planas paruoštas', result: 'Jūsų rezultatas', cta: 'Gauti savo planą',
    now: 'Dabar', before: 'Prieš', after: 'Po', video: 'Vaizdo įrašas', chartValue: 'Reikšmė', chartValues: 'Diagramos reikšmės',
    save: 'Šiandien sutaupote {porcentaje} %', regularPrice: 'Įprasta kaina {precio}', todayPrice: 'Šiandienos kaina', price: 'Kaina',
    paymentNote: 'Vienkartinis mokėjimas · Be prenumeratos', free: 'NEMOKAMAI', trust: ['🔒 Saugus mokėjimas', '⚡ Prieiga iškart'],
    buyers: 'Jau įsigijo: {cantidad}', outOf: '{valor} iš {total}', rating: '{valor} iš 5', story: 'Istorija {numero} iš {total}', showStory: 'Rodyti istoriją {numero}',
    errors: errors(
      'Atsakykite į šį klausimą, kad galėtumėte tęsti.', 'Pasirinkite galiojantį variantą.', 'Patikrinkite pasirinktus variantus.', 'Patikrinkite, kiek variantų pasirinkote.',
      'Šio varianto negalima derinti su kitais.', 'Pasirinkite galiojantį vienetą.', 'Įveskite skaičių iš leistino intervalo.', 'Įveskite ne daugiau kaip 2000 simbolių.',
      'Įveskite galiojančią datą iš leistino intervalo.', 'Patikrinkite savo kontaktinius duomenis.', 'Patikrinkite savo vardą ir el. paštą.',
      'Jūsų sesija pasikeitė. Įkelkite puslapį iš naujo ir tęskite ten, kur baigėte.', 'Ankstesnio ekrano nėra.', 'Šis testas jau baigtas.',
      'Šis testas nepasiekiamas.', 'Šis testas nepasiekiamas.',
      'Įjunkite naršyklės saugyklą, kad galėtume išsaugoti jūsų testo eigą.', 'Nepavyko įkelti testo.',
      'Jūsų atsakymas neišsaugotas. Jis vis dar čia – bandykite dar kartą.', 'Nepavyko tęsti. Bandykite dar kartą.',
    ),
  },
};

// The language written in the quiz (set when it is translated, or picked in its design) wins;
// a quiz without one follows the store. English covers stores saved before languages existed.
export const quizLanguage = (quiz, storeLanguage) => [quiz?.identity?.language, storeLanguage].find(code => STORE_LANGUAGE_CODES.includes(code)) ?? 'en';
export const quizCopy = (quiz, storeLanguage) => QUIZ_COPY[quizLanguage(quiz, storeLanguage)];
export const quizText = (copy, key, values = {}) => formatLandingText(copy[key], values);
export const quizError = (copy, message) => copy.errors[message] ?? message;
