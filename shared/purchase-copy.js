import { POST_PURCHASE_CONTENT } from './post-purchase.js';
import { CHECKOUT_FIELDS, CHECKOUT_DEFAULTS, CHECKOUT_OPTIONAL_FIELDS } from './checkout-copy.js';
import { formatLandingText, viewLanguage } from './landing-copy.js';
export const POST_LABEL_FIELDS = {
  "paidEyebrow": {
    "group": "confirmation",
    "label": "Etiqueta de compra confirmada",
    "value": "Purchase confirmed"
  },
  "paidTitle": {
    "group": "confirmation",
    "label": "Título de agradecimiento",
    "value": "Thank you for your purchase!"
  },
  "emailedText": {
    "group": "confirmation",
    "label": "Mensaje con email enviado",
    "value": "Your access links are below. We also sent them to your email."
  },
  "savedText": {
    "group": "confirmation",
    "label": "Mensaje sin envío por email",
    "value": "Your access links are below. Bookmark this page to find them again."
  },
  "celebrationTitle": {
    "group": "confirmation",
    "label": "Título de la animación de felicitaciones",
    "value": "Congratulations!"
  },
  "celebrationText": {
    "group": "confirmation",
    "label": "Texto de la animación de felicitaciones",
    "value": "You just got {producto}"
  },
  "linksTitle": {
    "group": "access",
    "label": "Título de accesos",
    "value": "Your access links"
  },
  "linksEyebrow": {
    "group": "access",
    "label": "Etiqueta de accesos",
    "value": "Your order"
  },
  "linksSubtitle": {
    "group": "access",
    "label": "Subtítulo de accesos",
    "value": ""
  },
  "groupMain": {
    "group": "access",
    "label": "Grupo del producto principal",
    "value": "Your product"
  },
  "groupBonus": {
    "group": "access",
    "label": "Grupo de bonos gratis",
    "value": "Free bonuses"
  },
  "groupExtras": {
    "group": "access",
    "label": "Grupo de productos agregados",
    "value": "Added to your order"
  },
  "free": {
    "group": "access",
    "label": "Etiqueta de bono gratis",
    "value": "Free"
  },
  "open": {
    "group": "access",
    "label": "Botón de acceso",
    "value": "Open"
  },
  "download": {
    "group": "access",
    "label": "Botón de descarga",
    "value": "Download"
  },
  "downloading": {
    "group": "access",
    "label": "Descarga en curso",
    "value": "Downloading…"
  },
  "webBadge": {
    "group": "access",
    "label": "Etiqueta de accesos web (artefactos y links)",
    "value": "Web portal"
  },
  "openSite": {
    "group": "access",
    "label": "Botón de accesos web",
    "value": "Visit site"
  },
  "seeLinks": {
    "group": "access",
    "label": "Botón para ver todos los accesos",
    "value": "See all your access links"
  },
  "summaryTitle": {
    "group": "access",
    "label": "Título del resumen de compra",
    "value": "Order summary"
  },
  "summaryTotal": {
    "group": "access",
    "label": "Total del resumen de compra",
    "value": "Total paid"
  },
  "emptyLinks": {
    "group": "access",
    "label": "Compra sin accesos",
    "value": "There are no access links for this order. Please contact the seller."
  },
  "discount": {
    "group": "offer",
    "label": "Etiqueta de ahorro",
    "value": "Save {porcentaje}%"
  },
  "offerDescription": {
    "group": "offer",
    "label": "Descripción accesible de la oferta",
    "value": "Special offer for your order"
  },
  "benefitsTitle": {
    "group": "offer",
    "label": "Título alternativo de beneficios",
    "value": "What this offer includes"
  },
  "preparing": {
    "group": "offer",
    "label": "Preparando el pago",
    "value": "Preparing payment…"
  },
  "startError": {
    "group": "offer",
    "label": "Error al iniciar el pago",
    "value": "We couldn’t start your payment. Please try again."
  },
  "access": {
    "group": "offer",
    "label": "Sello de acceso",
    "value": "Instant access"
  },
  "secure": {
    "group": "offer",
    "label": "Sello de seguridad",
    "value": "Secure checkout"
  },
  "paymentNote": {
    "group": "offer",
    "label": "Aclaración del cobro",
    "value": "This is a separate charge. Your original order stays the same."
  },
  "close": {
    "group": "offer",
    "label": "Cerrar oferta (accesibilidad)",
    "value": "Close"
  },
  "videoTitle": {
    "group": "video",
    "label": "Título alternativo del video",
    "value": "Offer video"
  },
  "videoError": {
    "group": "video",
    "label": "Error del video",
    "value": "We couldn’t load the video. Open it in a new tab or continue with the offer."
  },
  "videoUnsupported": {
    "group": "video",
    "label": "Video incompatible",
    "value": "Your browser can’t play this video."
  },
  "videoOpen": {
    "group": "video",
    "label": "Enlace para abrir el video",
    "value": "Open video in a new tab"
  },
  "loadingTitle": {
    "group": "states",
    "label": "Buscando compra",
    "value": "Looking up your order"
  },
  "missingTitle": {
    "group": "states",
    "label": "Compra no encontrada",
    "value": "We couldn’t find your order"
  },
  "missingText": {
    "group": "states",
    "label": "Ayuda de compra no encontrada",
    "value": "Open the full link you received after checkout. If the problem continues, contact the seller."
  },
  "pendingTitle": {
    "group": "states",
    "label": "Título de pago pendiente",
    "value": "Confirming your payment"
  },
  "pendingText": {
    "group": "states",
    "label": "Texto de pago pendiente",
    "value": "This usually takes a few seconds. Keep this page open to see your links when your payment is confirmed."
  },
  "reviewTitle": {
    "group": "states",
    "label": "Título de pago en revisión",
    "value": "We’re reviewing your payment"
  },
  "reviewText": {
    "group": "states",
    "label": "Texto de pago en revisión",
    "value": "We received your payment and need to verify it before sharing your links. We’ll contact you at the email address you used at checkout."
  },
  "refundedTitle": {
    "group": "states",
    "label": "Título de reembolso",
    "value": "Your order was refunded"
  },
  "refundedText": {
    "group": "states",
    "label": "Texto de reembolso",
    "value": "The access links for this order are no longer available."
  },
  "failedTitle": {
    "group": "states",
    "label": "Título de pago incompleto",
    "value": "Your payment wasn’t completed"
  },
  "failedText": {
    "group": "states",
    "label": "Pago rechazado",
    "value": "Your bank declined the payment. You haven’t been charged. Try another payment method."
  },
  "expiredText": {
    "group": "states",
    "label": "Pago vencido",
    "value": "You haven’t been charged. You can try again."
  },
  "back": {
    "group": "states",
    "label": "Botón para volver",
    "value": "Back to offer"
  },
  "rights": {
    "group": "footer",
    "label": "Derechos del pie",
    "value": "All rights reserved."
  },
  "terms": {
    "group": "footer",
    "label": "Enlace de términos",
    "value": "Terms and conditions"
  },
  "privacy": {
    "group": "footer",
    "label": "Enlace de privacidad",
    "value": "Privacy policy"
  },
  "legal": {
    "group": "footer",
    "label": "Nombre del menú legal",
    "value": "Legal information"
  },
  "emailSubject": {
    "group": "email",
    "label": "Asunto del email",
    "value": "Your access to {tienda}"
  },
  "emailPreheader": {
    "group": "email",
    "label": "Texto de vista previa en la bandeja",
    "value": "Your payment is confirmed. Here are your access links and your order summary."
  },
  "emailGreeting": {
    "group": "email",
    "label": "Saludo",
    "value": "Hi {nombre},"
  },
  "emailIntro": {
    "group": "email",
    "label": "Mensaje de bienvenida",
    "value": "Your payment is confirmed. Thank you for choosing {tienda}."
  },
  "emailKeep": {
    "group": "email",
    "label": "Nota final",
    "value": "Keep this email: it’s the easiest way to get back to your access links."
  },
  "supportTitle": {
    "group": "support",
    "label": "Título de ayuda en el email y la página de gracias",
    "value": "Need help?"
  },
  "supportText": {
    "group": "support",
    "label": "Texto de ayuda",
    "value": "Our team is here for you. Write to us and we’ll reply by email."
  },
  "supportLink": {
    "group": "support",
    "label": "Botón de contacto",
    "value": "Contact support"
  },
  "supportPageTitle": {
    "group": "support",
    "label": "Título de la página de soporte",
    "value": "How can we help?"
  },
  "supportPageText": {
    "group": "support",
    "label": "Texto de la página de soporte",
    "value": "Tell us what you need. Use the email you bought with so we can find your order quickly."
  },
  "supportEmail": {
    "group": "support",
    "label": "Campo de email",
    "value": "Purchase email"
  },
  "supportMessage": {
    "group": "support",
    "label": "Campo de mensaje",
    "value": "Your message"
  },
  "supportPlaceholder": {
    "group": "support",
    "label": "Ejemplo dentro del mensaje",
    "value": "Tell us what happened or what you need…"
  },
  "supportSend": {
    "group": "support",
    "label": "Botón de enviar",
    "value": "Send message"
  },
  "supportSending": {
    "group": "support",
    "label": "Botón mientras envía",
    "value": "Sending…"
  },
  "supportSentTitle": {
    "group": "support",
    "label": "Título de mensaje enviado",
    "value": "Message sent"
  },
  "supportSentText": {
    "group": "support",
    "label": "Texto de mensaje enviado",
    "value": "Thanks! We’ll reply to {email} as soon as possible."
  },
  "supportError": {
    "group": "support",
    "label": "Error al enviar",
    "value": "We couldn’t send your message. Check the fields and try again."
  },
  "supportBack": {
    "group": "support",
    "label": "Link para volver",
    "value": "Back to the store"
  }
};
// Default texts in the store's language (stores.language). English lives in POST_LABEL_FIELDS;
// every key here must exist there. A text the admin edited always wins over these defaults.
export const POST_LABEL_TRANSLATIONS = {
  "es": {
    "paidEyebrow": "Compra confirmada",
    "paidTitle": "¡Gracias por tu compra!",
    "emailedText": "Tus accesos están aquí abajo. También te los enviamos por email.",
    "savedText": "Tus accesos están aquí abajo. Guarda esta página para volver a encontrarlos.",
    "celebrationTitle": "¡Felicidades!",
    "celebrationText": "Acabas de conseguir {producto}",
    "linksTitle": "Tus accesos",
    "linksEyebrow": "Tu pedido",
    "linksSubtitle": "",
    "groupMain": "Tu producto",
    "groupBonus": "Bonos gratis",
    "groupExtras": "Agregados a tu pedido",
    "free": "Gratis",
    "open": "Abrir",
    "download": "Descargar",
    "downloading": "Descargando…",
    "webBadge": "Portal web",
    "openSite": "Ir al sitio",
    "seeLinks": "Ver todos tus accesos",
    "summaryTitle": "Resumen del pedido",
    "summaryTotal": "Total pagado",
    "emptyLinks": "Este pedido no tiene accesos. Contacta al vendedor.",
    "discount": "Ahorra {porcentaje}%",
    "offerDescription": "Oferta especial para tu pedido",
    "benefitsTitle": "Qué incluye esta oferta",
    "preparing": "Preparando el pago…",
    "startError": "No pudimos iniciar el pago. Inténtalo de nuevo.",
    "access": "Acceso inmediato",
    "secure": "Pago seguro",
    "paymentNote": "Es un cobro aparte. Tu pedido original no cambia.",
    "close": "Cerrar",
    "videoTitle": "Video de la oferta",
    "videoError": "No pudimos cargar el video. Ábrelo en una pestaña nueva o sigue con la oferta.",
    "videoUnsupported": "Tu navegador no puede reproducir este video.",
    "videoOpen": "Abrir el video en una pestaña nueva",
    "loadingTitle": "Buscando tu pedido",
    "missingTitle": "No encontramos tu pedido",
    "missingText": "Abre el link completo que recibiste después de pagar. Si el problema sigue, contacta al vendedor.",
    "pendingTitle": "Confirmando tu pago",
    "pendingText": "Suele tardar unos segundos. Deja esta página abierta para ver tus accesos cuando se confirme el pago.",
    "reviewTitle": "Estamos revisando tu pago",
    "reviewText": "Recibimos tu pago y necesitamos verificarlo antes de compartir tus accesos. Te escribiremos al email que usaste al pagar.",
    "refundedTitle": "Tu pedido fue reembolsado",
    "refundedText": "Los accesos de este pedido ya no están disponibles.",
    "failedTitle": "Tu pago no se completó",
    "failedText": "Tu banco rechazó el pago. No se te cobró nada. Prueba con otro medio de pago.",
    "expiredText": "No se te cobró nada. Puedes intentarlo de nuevo.",
    "back": "Volver a la oferta",
    "rights": "Todos los derechos reservados.",
    "terms": "Términos y condiciones",
    "privacy": "Política de privacidad",
    "legal": "Información legal",
    "emailSubject": "Tu acceso a {tienda}",
    "emailPreheader": "Tu pago está confirmado. Aquí tienes tus accesos y el resumen de tu pedido.",
    "emailGreeting": "Hola {nombre},",
    "emailIntro": "Tu pago está confirmado. Gracias por elegir {tienda}.",
    "emailKeep": "Guarda este email: es la forma más fácil de volver a tus accesos.",
    "supportTitle": "¿Necesitas ayuda?",
    "supportText": "Nuestro equipo está para ayudarte. Escríbenos y te responderemos por email.",
    "supportLink": "Contactar a soporte",
    "supportPageTitle": "¿Cómo podemos ayudarte?",
    "supportPageText": "Cuéntanos qué necesitas. Usa el email con el que compraste para encontrar tu pedido rápido.",
    "supportEmail": "Email de compra",
    "supportMessage": "Tu mensaje",
    "supportPlaceholder": "Cuéntanos qué pasó o qué necesitas…",
    "supportSend": "Enviar mensaje",
    "supportSending": "Enviando…",
    "supportSentTitle": "Mensaje enviado",
    "supportSentText": "¡Gracias! Te responderemos a {email} lo antes posible.",
    "supportError": "No pudimos enviar tu mensaje. Revisa los campos e inténtalo de nuevo.",
    "supportBack": "Volver a la tienda"
  },
  "pt": {
    "paidEyebrow": "Compra confirmada",
    "paidTitle": "Obrigado pela sua compra!",
    "emailedText": "Seus acessos estão abaixo. Também enviamos para o seu e-mail.",
    "savedText": "Seus acessos estão abaixo. Salve esta página para encontrá-los de novo.",
    "celebrationTitle": "Parabéns!",
    "celebrationText": "Você acabou de garantir {producto}",
    "linksTitle": "Seus acessos",
    "linksEyebrow": "Seu pedido",
    "linksSubtitle": "",
    "groupMain": "Seu produto",
    "groupBonus": "Bônus grátis",
    "groupExtras": "Adicionados ao seu pedido",
    "free": "Grátis",
    "open": "Abrir",
    "download": "Baixar",
    "downloading": "Baixando…",
    "webBadge": "Portal web",
    "openSite": "Acessar site",
    "seeLinks": "Ver todos os seus acessos",
    "summaryTitle": "Resumo do pedido",
    "summaryTotal": "Total pago",
    "emptyLinks": "Este pedido não tem acessos. Entre em contato com o vendedor.",
    "discount": "Economize {porcentaje}%",
    "offerDescription": "Oferta especial para o seu pedido",
    "benefitsTitle": "O que esta oferta inclui",
    "preparing": "Preparando o pagamento…",
    "startError": "Não conseguimos iniciar o pagamento. Tente novamente.",
    "access": "Acesso imediato",
    "secure": "Pagamento seguro",
    "paymentNote": "Esta é uma cobrança separada. Seu pedido original continua igual.",
    "close": "Fechar",
    "videoTitle": "Vídeo da oferta",
    "videoError": "Não conseguimos carregar o vídeo. Abra em uma nova aba ou continue com a oferta.",
    "videoUnsupported": "Seu navegador não consegue reproduzir este vídeo.",
    "videoOpen": "Abrir o vídeo em uma nova aba",
    "loadingTitle": "Buscando seu pedido",
    "missingTitle": "Não encontramos seu pedido",
    "missingText": "Abra o link completo que você recebeu após o pagamento. Se o problema continuar, entre em contato com o vendedor.",
    "pendingTitle": "Confirmando seu pagamento",
    "pendingText": "Isso costuma levar alguns segundos. Mantenha esta página aberta para ver seus acessos quando o pagamento for confirmado.",
    "reviewTitle": "Estamos analisando seu pagamento",
    "reviewText": "Recebemos seu pagamento e precisamos verificá-lo antes de liberar seus acessos. Vamos entrar em contato pelo e-mail que você usou no pagamento.",
    "refundedTitle": "Seu pedido foi reembolsado",
    "refundedText": "Os acessos deste pedido não estão mais disponíveis.",
    "failedTitle": "Seu pagamento não foi concluído",
    "failedText": "Seu banco recusou o pagamento. Nada foi cobrado. Tente outra forma de pagamento.",
    "expiredText": "Nada foi cobrado. Você pode tentar novamente.",
    "back": "Voltar para a oferta",
    "rights": "Todos os direitos reservados.",
    "terms": "Termos e condições",
    "privacy": "Política de privacidade",
    "legal": "Informações legais",
    "emailSubject": "Seu acesso a {tienda}",
    "emailPreheader": "Seu pagamento foi confirmado. Aqui estão seus acessos e o resumo do pedido.",
    "emailGreeting": "Olá {nombre},",
    "emailIntro": "Seu pagamento foi confirmado. Obrigado por escolher {tienda}.",
    "emailKeep": "Guarde este e-mail: é a forma mais fácil de voltar aos seus acessos.",
    "supportTitle": "Precisa de ajuda?",
    "supportText": "Nossa equipe está aqui para você. Escreva para nós e responderemos por e-mail.",
    "supportLink": "Falar com o suporte",
    "supportPageTitle": "Como podemos ajudar?",
    "supportPageText": "Conte o que você precisa. Use o e-mail da compra para encontrarmos seu pedido rapidamente.",
    "supportEmail": "E-mail da compra",
    "supportMessage": "Sua mensagem",
    "supportPlaceholder": "Conte o que aconteceu ou o que você precisa…",
    "supportSend": "Enviar mensagem",
    "supportSending": "Enviando…",
    "supportSentTitle": "Mensagem enviada",
    "supportSentText": "Obrigado! Vamos responder para {email} o quanto antes.",
    "supportError": "Não conseguimos enviar sua mensagem. Confira os campos e tente novamente.",
    "supportBack": "Voltar para a loja"
  },
  "lt": {
    "paidEyebrow": "Pirkimas patvirtintas",
    "paidTitle": "Ačiū, kad pirkote!",
    "emailedText": "Jūsų prieigos nuorodos pateiktos žemiau. Jas taip pat išsiuntėme jūsų el. paštu.",
    "savedText": "Jūsų prieigos nuorodos pateiktos žemiau. Išsisaugokite šį puslapį, kad vėl jas rastumėte.",
    "celebrationTitle": "Sveikiname!",
    "celebrationText": "Ką tik įsigijote: {producto}",
    "linksTitle": "Jūsų prieigos nuorodos",
    "linksEyebrow": "Jūsų užsakymas",
    "linksSubtitle": "",
    "groupMain": "Jūsų produktas",
    "groupBonus": "Nemokamos dovanos",
    "groupExtras": "Pridėta prie jūsų užsakymo",
    "free": "Nemokamai",
    "open": "Atidaryti",
    "download": "Atsisiųsti",
    "downloading": "Atsisiunčiama…",
    "webBadge": "Interneto portalas",
    "openSite": "Eiti į svetainę",
    "seeLinks": "Visos jūsų prieigos nuorodos",
    "summaryTitle": "Užsakymo suvestinė",
    "summaryTotal": "Iš viso sumokėta",
    "emptyLinks": "Šiam užsakymui prieigos nuorodų nėra. Susisiekite su pardavėju.",
    "discount": "Sutaupykite {porcentaje}%",
    "offerDescription": "Specialus pasiūlymas jūsų užsakymui",
    "benefitsTitle": "Ką apima šis pasiūlymas",
    "preparing": "Ruošiamas mokėjimas…",
    "startError": "Nepavyko pradėti mokėjimo. Bandykite dar kartą.",
    "access": "Prieiga iš karto",
    "secure": "Saugus mokėjimas",
    "paymentNote": "Tai atskiras mokėjimas. Jūsų pradinis užsakymas nesikeičia.",
    "close": "Uždaryti",
    "videoTitle": "Pasiūlymo vaizdo įrašas",
    "videoError": "Nepavyko įkelti vaizdo įrašo. Atidarykite jį naujame skirtuke arba tęskite su pasiūlymu.",
    "videoUnsupported": "Jūsų naršyklė negali paleisti šio vaizdo įrašo.",
    "videoOpen": "Atidaryti vaizdo įrašą naujame skirtuke",
    "loadingTitle": "Ieškome jūsų užsakymo",
    "missingTitle": "Neradome jūsų užsakymo",
    "missingText": "Atidarykite visą nuorodą, kurią gavote po apmokėjimo. Jei problema išlieka, susisiekite su pardavėju.",
    "pendingTitle": "Tvirtiname jūsų mokėjimą",
    "pendingText": "Paprastai tai užtrunka kelias sekundes. Neuždarykite šio puslapio: nuorodas pamatysite, kai mokėjimas bus patvirtintas.",
    "reviewTitle": "Tikriname jūsų mokėjimą",
    "reviewText": "Gavome jūsų mokėjimą ir turime jį patikrinti prieš pateikdami nuorodas. Susisieksime su jumis el. pašto adresu, kurį nurodėte apmokėdami.",
    "refundedTitle": "Už jūsų užsakymą pinigai grąžinti",
    "refundedText": "Šio užsakymo prieigos nuorodos nebegalioja.",
    "failedTitle": "Jūsų mokėjimas neįvyko",
    "failedText": "Jūsų bankas atmetė mokėjimą. Pinigai nebuvo nuskaičiuoti. Pabandykite kitą mokėjimo būdą.",
    "expiredText": "Pinigai nebuvo nuskaičiuoti. Galite bandyti dar kartą.",
    "back": "Grįžti į pasiūlymą",
    "rights": "Visos teisės saugomos.",
    "terms": "Taisyklės ir sąlygos",
    "privacy": "Privatumo politika",
    "legal": "Teisinė informacija",
    "emailSubject": "Jūsų prieiga – {tienda}",
    "emailPreheader": "Jūsų mokėjimas patvirtintas. Čia rasite prieigos nuorodas ir užsakymo suvestinę.",
    "emailGreeting": "Sveiki, {nombre},",
    "emailIntro": "Jūsų mokėjimas patvirtintas. Dėkojame, kad pasirinkote „{tienda}“.",
    "emailKeep": "Išsaugokite šį laišką: tai paprasčiausias būdas vėl pasiekti savo nuorodas.",
    "supportTitle": "Reikia pagalbos?",
    "supportText": "Mūsų komanda pasiruošusi padėti. Parašykite mums, ir atsakysime el. paštu.",
    "supportLink": "Susisiekti su pagalba",
    "supportPageTitle": "Kuo galime padėti?",
    "supportPageText": "Parašykite, ko jums reikia. Nurodykite el. paštą, kurį naudojote pirkdami, kad greitai rastume jūsų užsakymą.",
    "supportEmail": "Pirkimo el. paštas",
    "supportMessage": "Jūsų žinutė",
    "supportPlaceholder": "Parašykite, kas nutiko arba ko jums reikia…",
    "supportSend": "Siųsti žinutę",
    "supportSending": "Siunčiama…",
    "supportSentTitle": "Žinutė išsiųsta",
    "supportSentText": "Ačiū! Atsakysime adresu {email} kuo greičiau.",
    "supportError": "Nepavyko išsiųsti žinutės. Patikrinkite laukus ir bandykite dar kartą.",
    "supportBack": "Grįžti į parduotuvę"
  }
};
// Not editable: the note under the support band on /gracias. **text** is shown in bold.
export const SPAM_NOTICE_COPY = {
  en: 'Can’t find your email? Check your **spam** or **promotions** folder for a message from **{email}**.',
  es: '¿No encuentras el email? Revisa tu carpeta de **spam** o **promociones**: busca un mensaje de **{email}**.',
  pt: 'Não encontrou o e-mail? Confira sua pasta de **spam** ou **promoções** procurando uma mensagem de **{email}**.',
  lt: 'Neradote laiško? Patikrinkite **šlamšto** arba **reklamų** aplanką ir ieškokite laiško nuo **{email}**.',
};
export const spamNotice = (language, email) => formatLandingText(SPAM_NOTICE_COPY[language] ?? SPAM_NOTICE_COPY.en, { email });
// Fixed texts of the buyer's support chat on /soporte, in the store's language. The form
// before the first message keeps its editable texts (supportEmail, supportSend…).
export const SUPPORT_CHAT_COPY = {
  en: { you: 'You', note: 'We’ll answer here and also by email to {email}.', closed: 'This conversation was marked as resolved. Write again if you still need help.', placeholder: 'Write a message…', send: 'Send', sending: 'Sending…', error: 'We couldn’t send your message. Try again in a few minutes.', newChat: 'Start a new conversation', label: 'Conversation with {tienda}', waiting: 'Message sent. We’ll answer as soon as possible.', hint: 'Enter to send · Shift + Enter for a new line', statusOpen: 'Open', statusClosed: 'Resolved', bandTitle: 'Your conversation with support', bandReplied: '{tienda} answered you.', bandWaiting: 'We got your message and will answer soon.', openChat: 'See your conversation', emailPlaceholder: 'you@example.com', loading: 'Loading', unavailableTitle: 'This page is unavailable', unavailableText: 'This store could not be found. It may no longer be available.', emailInvalid: 'Enter a valid email, like you@example.com.', messageMin: 'At least {minimo} characters', messageShort: 'Your message needs at least {minimo} characters. {faltan} more to go.' },
  es: { you: 'Tú', note: 'Te responderemos aquí y también por email a {email}.', closed: 'Esta conversación se marcó como resuelta. Escríbenos de nuevo si todavía necesitas ayuda.', placeholder: 'Escribe un mensaje…', send: 'Enviar', sending: 'Enviando…', error: 'No pudimos enviar tu mensaje. Inténtalo de nuevo en unos minutos.', newChat: 'Empezar una conversación nueva', label: 'Conversación con {tienda}', waiting: 'Mensaje enviado. Te responderemos lo antes posible.', hint: 'Enter para enviar · Shift + Enter para una línea nueva', statusOpen: 'Abierta', statusClosed: 'Resuelta', bandTitle: 'Tu conversación con soporte', bandReplied: '{tienda} te respondió.', bandWaiting: 'Recibimos tu mensaje y te responderemos pronto.', openChat: 'Ver tu conversación', emailPlaceholder: 'tu@email.com', loading: 'Cargando', unavailableTitle: 'Esta página no está disponible', unavailableText: 'No encontramos esta tienda. Es posible que ya no esté disponible.', emailInvalid: 'Escribe un email válido, por ejemplo tu@email.com.', messageMin: 'Mínimo {minimo} caracteres', messageShort: 'Tu mensaje necesita al menos {minimo} caracteres. Te faltan {faltan}.' },
  pt: { you: 'Você', note: 'Vamos responder aqui e também por e-mail para {email}.', closed: 'Esta conversa foi marcada como resolvida. Escreva de novo se ainda precisar de ajuda.', placeholder: 'Escreva uma mensagem…', send: 'Enviar', sending: 'Enviando…', error: 'Não conseguimos enviar sua mensagem. Tente novamente em alguns minutos.', newChat: 'Começar uma nova conversa', label: 'Conversa com {tienda}', waiting: 'Mensagem enviada. Vamos responder o quanto antes.', hint: 'Enter para enviar · Shift + Enter para uma nova linha', statusOpen: 'Aberta', statusClosed: 'Resolvida', bandTitle: 'Sua conversa com o suporte', bandReplied: '{tienda} respondeu você.', bandWaiting: 'Recebemos sua mensagem e vamos responder em breve.', openChat: 'Ver sua conversa', emailPlaceholder: 'voce@email.com', loading: 'Carregando', unavailableTitle: 'Esta página não está disponível', unavailableText: 'Não encontramos esta loja. Talvez ela não esteja mais disponível.', emailInvalid: 'Digite um e-mail válido, por exemplo voce@email.com.', messageMin: 'Mínimo de {minimo} caracteres', messageShort: 'Sua mensagem precisa de pelo menos {minimo} caracteres. Faltam {faltan}.' },
  lt: { you: 'Jūs', note: 'Atsakysime čia ir el. paštu adresu {email}.', closed: 'Šis pokalbis pažymėtas kaip išspręstas. Jei vis dar reikia pagalbos, parašykite dar kartą.', placeholder: 'Rašykite žinutę…', send: 'Siųsti', sending: 'Siunčiama…', error: 'Nepavyko išsiųsti žinutės. Bandykite dar kartą po kelių minučių.', newChat: 'Pradėti naują pokalbį', label: 'Pokalbis su „{tienda}“', waiting: 'Žinutė išsiųsta. Atsakysime kuo greičiau.', hint: 'Enter – siųsti · Shift + Enter – nauja eilutė', statusOpen: 'Atviras', statusClosed: 'Išspręstas', bandTitle: 'Jūsų pokalbis su pagalbos komanda', bandReplied: '„{tienda}“ jums atsakė.', bandWaiting: 'Gavome jūsų žinutę ir netrukus atsakysime.', openChat: 'Peržiūrėti pokalbį', emailPlaceholder: 'jus@pavyzdys.lt', loading: 'Įkeliama', unavailableTitle: 'Šis puslapis nepasiekiamas', unavailableText: 'Šios parduotuvės nepavyko rasti. Galbūt ji nebeveikia.', emailInvalid: 'Įveskite galiojantį el. pašto adresą, pvz. jus@pavyzdys.lt.', messageMin: 'Bent {minimo} simbolių', messageShort: 'Žinutėje turi būti bent {minimo} simbolių. Dar trūksta: {faltan}.' },
};
export const supportChatCopy = language => SUPPORT_CHAT_COPY[language] ?? SUPPORT_CHAT_COPY.en;
// Fixed texts of the landing's floating notice for someone who already bought in this browser.
export const RETURN_PURCHASE_COPY = {
  en: { title: 'Your purchase is ready!', text: 'You already bought in this store. Your access links are waiting for you.', button: 'See your purchase', dismiss: 'Keep browsing', close: 'Close' },
  es: { title: '¡Tu compra te espera!', text: 'Ya compraste en esta tienda. Tus accesos te están esperando.', button: 'Ver tu compra', dismiss: 'Seguir en la página', close: 'Cerrar' },
  pt: { title: 'Sua compra está pronta!', text: 'Você já comprou nesta loja. Seus acessos estão esperando por você.', button: 'Ver sua compra', dismiss: 'Continuar na página', close: 'Fechar' },
  lt: { title: 'Jūsų pirkinys paruoštas!', text: 'Šioje parduotuvėje jau pirkote. Jūsų prieigos nuorodos jūsų laukia.', button: 'Peržiūrėti pirkinį', dismiss: 'Toliau naršyti', close: 'Uždaryti' },
};
export const returnPurchaseCopy = language => RETURN_PURCHASE_COPY[language] ?? RETURN_PURCHASE_COPY.en;
// Fixed texts of the email that answers a support message, in the store's language
// (shared/languages.js: STORE_LANGUAGE_CODES). A store without a language uses English,
// like every other default text.
export const SUPPORT_REPLY_COPY = {
  en: { subject: 'Re: your message to {tienda}', quote: 'Your message', title: 'Please don’t reply to this email', note: 'To write back to us, use the button below.', button: 'Reply here' },
  es: { subject: 'Re: tu consulta en {tienda}', quote: 'Tu mensaje', title: 'Por favor, no respondas a este email', note: 'Para volver a escribirnos, usa el botón de abajo.', button: 'Responder aquí' },
  pt: { subject: 'Re: sua mensagem para {tienda}', quote: 'Sua mensagem', title: 'Por favor, não responda a este e-mail', note: 'Para falar conosco novamente, use o botão abaixo.', button: 'Responder aqui' },
  lt: { subject: 'Re: jūsų žinutė – {tienda}', quote: 'Jūsų žinutė', title: 'Prašome neatsakyti į šį laišką', note: 'Norėdami mums parašyti dar kartą, naudokite mygtuką žemiau.', button: 'Atsakyti čia' },
};
export const supportReplyCopy = language => SUPPORT_REPLY_COPY[language] ?? SUPPORT_REPLY_COPY.en;
// Recovery email an admin sends from "Checkouts fallidos" to someone who left their email in
// the checkout and did not buy. Fixed texts in the store's language, like the support reply.
export const RECOVERY_COPY = {
  en: { subject: 'Your order at {tienda} is still waiting', preheader: 'Your purchase was not completed. You can pick it up where you left off.', eyebrow: 'Purchase not completed', title: 'You couldn’t finish your purchase', greeting: 'Hi {nombre},', intro: 'We noticed you started a purchase at {tienda}, but it wasn’t completed. Your order is ready for you to finish whenever you want.', summaryTitle: 'What you were getting', free: 'Free', button: 'Finish my purchase', note: 'If you already completed it, you can ignore this email.' },
  es: { subject: 'Tu compra en {tienda} te está esperando', preheader: 'Tu compra no se completó. Puedes retomarla donde la dejaste.', eyebrow: 'Compra sin completar', title: 'No pudiste terminar tu compra', greeting: 'Hola {nombre},', intro: 'Vimos que empezaste una compra en {tienda}, pero no se completó. Tu pedido sigue listo para que lo termines cuando quieras.', summaryTitle: 'Lo que ibas a llevarte', free: 'Gratis', button: 'Terminar mi compra', note: 'Si ya la completaste, puedes ignorar este email.' },
  pt: { subject: 'Sua compra na {tienda} está esperando por você', preheader: 'Sua compra não foi concluída. Você pode retomá-la de onde parou.', eyebrow: 'Compra não concluída', title: 'Você não conseguiu finalizar sua compra', greeting: 'Olá {nombre},', intro: 'Vimos que você começou uma compra na {tienda}, mas ela não foi concluída. Seu pedido continua pronto para você finalizar quando quiser.', summaryTitle: 'O que você ia levar', free: 'Grátis', button: 'Finalizar minha compra', note: 'Se você já a concluiu, pode ignorar este e-mail.' },
  lt: { subject: 'Jūsų pirkinys – {tienda} – vis dar laukia', preheader: 'Jūsų pirkimas nebuvo užbaigtas. Galite tęsti ten, kur sustojote.', eyebrow: 'Pirkimas neužbaigtas', title: 'Jums nepavyko užbaigti pirkimo', greeting: 'Sveiki, {nombre},', intro: 'Pastebėjome, kad pradėjote pirkimą – {tienda}, tačiau jis nebuvo užbaigtas. Jūsų užsakymas paruoštas – galite jį užbaigti bet kada.', summaryTitle: 'Ką ketinote įsigyti', free: 'Nemokamai', button: 'Užbaigti pirkimą', note: 'Jei pirkimą jau užbaigėte, šio laiško galite nepaisyti.' },
};
export const recoveryCopy = language => RECOVERY_COPY[language] ?? RECOVERY_COPY.en;
const FINAL_DISCOUNT_TEXT = {
  en: 'Your discount goes from {porcentaje}% to {porcentajeFinal}% on {producto}.',
  es: 'Tu descuento en {producto} pasa del {porcentaje}% al {porcentajeFinal}%.',
  pt: 'Seu desconto em {producto} passa de {porcentaje}% para {porcentajeFinal}%.',
  lt: '„{producto}“ – jūsų nuolaida didėja nuo {porcentaje} % iki {porcentajeFinal} %.',
};
export const BACK_POPUP_FIELDS = {
  "modalTitle": {
    "label": "Título del popup",
    "value": "Wait! We have a gift for you 🎁"
  },
  "modalSubtitle": {
    "label": "Texto del popup",
    "value": "Before you go, take a look at this exclusive limited-time discount."
  },
  "acceptText": {
    "label": "Botón para ver la oferta",
    "value": "View offer"
  },
  "declineText": {
    "label": "Botón para rechazar",
    "value": "No thanks"
  },
  "pageTitle": {
    "label": "Título de la oferta",
    "value": "You’ve unlocked a special offer 🔓"
  },
  "pageSubtitle": {
    "label": "Descripción de la oferta",
    "value": "If the price was holding you back, here’s a one-time discount."
  },
  pageDecline: { label: 'Botón para rechazar el precio de la oferta', value: 'I’m not ready yet' },
  promoApplied: { label: 'Aviso de código promocional aplicado', value: 'Promo code applied · {codigo}' },
  finalTitle: { label: 'Título del pop-up de descuento final', value: POST_PURCHASE_CONTENT.postPurchase.finalTitle },
  finalAccept: { label: 'Botón para aceptar el descuento final', value: POST_PURCHASE_CONTENT.postPurchase.finalCtaText },
  finalDecline: { label: 'Botón para rechazar el descuento final', value: POST_PURCHASE_CONTENT.postPurchase.declineText },
  "finalDiscountText": {
    "label": "Texto del pop-up de descuento final",
    "value": FINAL_DISCOUNT_TEXT.en
  },
  "close": {
    "label": "Cerrar popup (accesibilidad)",
    "value": "Close"
  },
  "offerLabel": {
    "label": "Nombre del resumen",
    "value": "Your offer"
  },
  "savings": {
    "label": "Etiqueta del ahorro",
    "value": "(Save {porcentaje}%)"
  },
  "bonuses": {
    "label": "Bonos incluidos",
    "value": "+ Free bonuses included"
  },
  "subtotal": {
    "label": "Subtotal",
    "value": "Subtotal"
  },
  "discount": {
    "label": "Descuento",
    "value": "Discount"
  },
  "cta": {
    "label": "Botón para comprar con descuento",
    "value": "Get the discounted offer"
  }
};
export const POST_LABEL_DEFAULTS = Object.fromEntries(Object.entries(POST_LABEL_FIELDS).map(([key, field]) => [key, field.value]));
export const POST_LABEL_GROUPS = { confirmation: 'Confirmación de compra', access: 'Links y entrega', offer: 'Textos adicionales de la oferta', video: 'Video', states: 'Estados de la compra', footer: 'Pie y enlaces legales', email: 'Email de compra', support: 'Soporte' };
export const POST_OPTION_FIELDS = { showCover: 'Mostrar portada de la oferta', showDiscount: 'Mostrar etiqueta de ahorro', showTrust: 'Mostrar sellos de confianza', showPaymentNote: 'Mostrar aclaración de cobro separado' };
export const POPUP_OPTION_FIELDS = { landingExit: 'Mostrar popup al salir de la landing', backLanding: 'Mostrar oferta al volver atrás en la landing', backCheckout: 'Mostrar oferta al volver atrás en el checkout', postEnabled: 'Mostrar ofertas post-compra', postOnLoad: 'Abrir post-compra al confirmar la compra', postOnReturn: 'Reabrir post-compra al volver a la pestaña', postOnExit: 'Reabrir post-compra al salir con el mouse', postDownsell: 'Mostrar segunda oferta con descuento', postFinal: 'Mostrar última oportunidad' };
export const POST_OPTION_DEFAULTS = Object.fromEntries(Object.keys(POST_OPTION_FIELDS).map(key => [key, true]));
export const POPUP_OPTION_DEFAULTS = Object.fromEntries(Object.keys(POPUP_OPTION_FIELDS).map(key => [key, true]));
export const LANDING_EXIT_FIELDS = Object.fromEntries(Object.entries(CHECKOUT_FIELDS).filter(([, field]) => field.group === 'exit'));
export const DOWNSELL_DEFAULTS = Object.fromEntries(Object.entries(BACK_POPUP_FIELDS).filter(([key]) => ['modalTitle', 'modalSubtitle', 'acceptText', 'declineText', 'pageTitle', 'pageSubtitle'].includes(key)).map(([key, field]) => [key, field.value]));
// Descriptive texts may be left empty; titles, actions and accessible names fall back to their default.
export const POST_OPTIONAL_FIELDS = ['linksEyebrow', 'linksSubtitle', 'emailedText', 'savedText', 'paymentNote', 'rights'];
export const BACK_POPUP_OPTIONAL_FIELDS = ['modalSubtitle', 'pageSubtitle', 'finalDiscountText'];
export const LANDING_EXIT_OPTIONAL_FIELDS = CHECKOUT_OPTIONAL_FIELDS.filter(key => key in LANDING_EXIT_FIELDS);
export const filledTexts = (values = {}, optional = []) => Object.fromEntries(Object.entries(values ?? {}).filter(([key, value]) => typeof value === 'string' && (optional.includes(key) || value.trim())));
// Defaults follow the store's language; `content.language` carries it from the server.
export const postLabelDefaults = language => ({ ...POST_LABEL_DEFAULTS, ...POST_LABEL_TRANSLATIONS[language] });
export const postLabels = (content = {}, language = content?.language) => ({ ...postLabelDefaults(language), ...filledTexts(content?.postLabels, POST_OPTIONAL_FIELDS) });
export const postOptions = (content = {}) => ({ ...POST_OPTION_DEFAULTS, ...content.postOptions });
export const popupOptions = (content = {}) => ({ ...POPUP_OPTION_DEFAULTS, ...content.popupOptions });
export const purchaseText = (copy, key, values = {}) => formatLandingText(copy[key], values);
export const landingExitConfig = (view = {}) => {
  const copy = {
    ...Object.fromEntries(Object.keys(LANDING_EXIT_FIELDS).map(key => [key, CHECKOUT_DEFAULTS[key]])),
    exitIntro: 'Before you go, see what you get with {producto}.',
    exitButton: view.content?.hero?.ctaText || 'Buy now',
    ...filledTexts(view.content?.landingExit, LANDING_EXIT_OPTIONAL_FIELDS),
  };
  if (copy.exitTitle === 'Before you go') copy.exitTitle = 'Hold on a second';
  return copy;
};
// Offer-page overrides belong to the landing and follow the product ID if bonuses are reordered.
export function offerProductText(product, content) {
  const override = content?.offerProducts?.[product.productId];
  return {
    name: override?.name ?? product.name,
    description: override?.description ?? (product.shortDescription || product.description || ''),
  };
}

export function backPopupConfig(view = {}) {
  return { ...Object.fromEntries(Object.entries(BACK_POPUP_FIELDS).map(([key, field]) => [key, field.value])),
    finalDiscountText: FINAL_DISCOUNT_TEXT[viewLanguage(view)] ?? FINAL_DISCOUNT_TEXT.en,
    ...Object.fromEntries(Object.keys(DOWNSELL_DEFAULTS).filter(key => view.downsell?.[key]?.trim()).map(key => [key, view.downsell[key]])),
    ...filledTexts(view.content?.backPopup, BACK_POPUP_OPTIONAL_FIELDS),
  };
}
export const PURCHASE_PREVIEW_STATES = { offer: 'Oferta', preparing: 'Preparando pago', error: 'Error al iniciar pago', payment: 'Formulario de pago', processing: 'Procesando pago', 'payment-error': 'Error al confirmar el pago', 'payment-loading': 'Cargando medios de pago', videoError: 'Error del video', paid: 'Compra confirmada con email', saved: 'Compra confirmada sin email', empty: 'Sin links cargados', loading: 'Buscando compra', missing: 'Compra no encontrada', pending: 'Pago pendiente', needs_review: 'Pago en revisión', failed: 'Pago rechazado', expired: 'Pago vencido', refunded: 'Compra reembolsada' };
export const POPUP_PREVIEW_TARGETS = { 'popup-exit-landing': 'Salida de la landing', 'popup-exit-checkout': 'Salida del checkout', 'popup-back-checkout': 'Ver oferta del checkout', 'popup-offer-final': 'Último descuento en /oferta', 'popup-back-page': 'Página de oferta con descuento' };
