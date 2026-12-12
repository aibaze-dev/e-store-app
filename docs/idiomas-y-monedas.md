# Idiomas y monedas de Ateneo

## Cómo vender en otro idioma

1. Elegí un idioma al crear la tienda. En una tienda existente, **Configuración** cambia los textos predeterminados sin cambiar la moneda. Para trabajar en una copia, cloná primero y revisá el idioma y los precios heredados.
2. En **Recursos globales → Idiomas → Consultar monedas en Stripe**, un administrador puede actualizar las monedas disponibles. La sugerencia al crear una tienda usa USD si todavía no está habilitada la moneda del mercado. Se puede elegir cualquier otra habilitada.
3. Al cambiar de moneda, cargá los precios manualmente. Se muestran los importes anteriores junto a los campos para el producto, la referencia, los bonos, los extras y la postcompra. Revisá también los descuentos. Las referencias antiguas de extras sin moneda se quitan al guardar el cambio, con aviso. Las referencias por moneda del catálogo siguen disponibles. El quiz solo muestra un precio tachado manual si coincide con la moneda de la tienda. En otro caso usa la referencia del catálogo para esa moneda, si existe. Podés ingresar un nuevo precio tachado desde el editor del quiz.
4. Usá **Traducir** para los textos escritos por el vendedor. Revisá los nombres y las descripciones de productos y bonos, los ejemplos editables del quiz, la landing, los mensajes y el contenido comercial antes de publicar. Los generadores de landing y quiz reciben el idioma elegido. El HTML personalizado debe traducirse o regenerarse aparte. Los PDF y las apps entregadas conservan sus idiomas actuales.
5. Revisá la vista previa y publicá primero en un entorno de prueba. Hacé un pago de prueba por moneda y medio previsto, incluidos los casos de descuento y postcompra. Verificá que el importe coincida con la orden, que lleguen los correos y que se pueda volver a la compra y responder desde soporte.

## Matriz de las seis etapas

Se conservan 5 idiomas y se agregan 37. La primera etapa cubre el piloto de francés, japonés y catalán. Las etapas 2 a 5 agrupan los demás mercados. La etapa 6 de verificación abarca todas las filas. Quedan fuera las dos variantes de chino, árabe, hebreo y urdu.

La columna Stripe indica el código solicitado en el formulario por defecto según la [lista de Checkout](https://docs.stripe.com/api/checkout/sessions/create#create_checkout_session-locale). De los 37 nuevos, 26 usan el idioma de tienda y 11 usan inglés en los campos del proveedor. Una preferencia explícita por el navegador conserva el modo automático. La elección del idioma de pago no cambia las otras pantallas.

**Pruebas locales OK** cubre claves y variables, guardado y publicación en Convex simulado, página de venta y checkout de ejemplo en dos anchos, compra con extra, confirmación de pago simulada, entrega y un intento de postcompra con importe incorrecto. No acredita una transacción real ni una revisión por hablantes nativos. Para todas las filas faltan las pruebas externas indicadas al final.

| Etapa | Idioma | Variante | Moneda sugerida | Habilitación | Stripe | Revisión nativa | Pruebas locales |
|---|---|---|---|---|---|---|---|
| Base | Español | es | USD | Existente | es | Sin cambios | OK |
| Base | Inglés | en-US | USD | Existente | en | Sin cambios | OK |
| Base | Portugués | pt-BR | BRL | Existente | pt | Sin cambios | OK |
| Base | Lituano | lt-LT | EUR | Existente | lt | Sin cambios | OK |
| Base | Polaco | pl-PL | PLN | Existente | pl | Sin cambios | OK |
| 1 | Francés | fr-FR | EUR | Existente | fr | Pendiente | OK |
| 1 | Japonés | ja-JP | JPY | Pendiente | ja | Pendiente | OK |
| 1 | Catalán | ca-ES | EUR | Existente | en | Pendiente | OK |
| 2 | Italiano | it-IT | EUR | Existente | it | Pendiente | OK |
| 2 | Alemán | de-DE | EUR | Existente | de | Pendiente | OK |
| 2 | Neerlandés | nl-NL | EUR | Existente | nl | Pendiente | OK |
| 2 | Finés | fi-FI | EUR | Existente | fi | Pendiente | OK |
| 2 | Croata | hr-HR | EUR | Existente | hr | Pendiente | OK |
| 2 | Eslovaco | sk-SK | EUR | Existente | sk | Pendiente | OK |
| 2 | Griego | el-GR | EUR | Existente | el | Pendiente | OK |
| 2 | Búlgaro | bg-BG | EUR | Existente | bg | Pendiente | OK |
| 2 | Esloveno | sl-SI | EUR | Existente | sl | Pendiente | OK |
| 2 | Letón | lv-LV | EUR | Existente | lv | Pendiente | OK |
| 2 | Estonio | et-EE | EUR | Existente | et | Pendiente | OK |
| 3 | Sueco | sv-SE | SEK | Pendiente | sv | Pendiente | OK |
| 3 | Danés | da-DK | DKK | Pendiente | da | Pendiente | OK |
| 3 | Noruego (bokmål) | nb-NO | NOK | Pendiente | nb | Pendiente | OK |
| 3 | Turco | tr-TR | TRY | Pendiente | tr | Pendiente | OK |
| 3 | Rumano | ro-RO | RON | Pendiente | ro | Pendiente | OK |
| 3 | Húngaro | hu-HU | HUF | Pendiente | hu | Pendiente | OK |
| 3 | Checo | cs-CZ | CZK | Pendiente | cs | Pendiente | OK |
| 3 | Ruso | ru-RU | RUB | Pendiente | ru | Pendiente | OK |
| 4 | Serbio | sr-RS | RSD | Pendiente | en | Pendiente | OK |
| 4 | Ucraniano | uk-UA | UAH | Pendiente | en | Pendiente | OK |
| 4 | Macedonio | mk-MK | MKD | Pendiente | en | Pendiente | OK |
| 4 | Albanés | sq-AL | ALL | Pendiente | en | Pendiente | OK |
| 4 | Islandés | is-IS | ISK | Pendiente | en | Pendiente | OK |
| 4 | Armenio | hy-AM | AMD | Pendiente | en | Pendiente | OK |
| 4 | Georgiano | ka-GE | GEL | Pendiente | en | Pendiente | OK |
| 4 | Kazajo | kk-KZ | KZT | Pendiente | en | Pendiente | OK |
| 5 | Coreano | ko-KR | KRW | Pendiente | ko | Pendiente | OK |
| 5 | Hindi | hi-IN | INR | Pendiente | en | Pendiente | OK |
| 5 | Bengalí | bn-BD | BDT | Pendiente | en | Pendiente | OK |
| 5 | Indonesio | id-ID | IDR | Pendiente | id | Pendiente | OK |
| 5 | Malayo | ms-MY | MYR | Pendiente | ms | Pendiente | OK |
| 5 | Vietnamita | vi-VN | VND | Pendiente | vi | Pendiente | OK |
| 5 | Tailandés | th-TH | THB | Pendiente | th | Pendiente | OK |

## Monedas y pagos

Las 18 monedas existentes son USD, EUR, GBP, PLN, CAD, AUD, MXN, ARS, BRL, CLP, COP, PEN, UYU, PYG, BOB, CRC, DOP, GTQ. Se comprobó la precisión y el formato de las 18 y de las 24 candidatas. Las 24 siguen pendientes de la consulta de cuenta. No se descartó ninguna por una respuesta real de Stripe porque no se dispuso de la clave del servidor en este entorno.

La acción de administración consulta la cuenta y la [lista de monedas de cobro del país](https://docs.stripe.com/api/country_specs/object) mediante dos lecturas. Guarda país, fecha y códigos coincidentes. Las candidatas ausentes quedan fuera del selector de tienda. Ante un error conserva la última consulta correcta. Si cambia la cuenta hay que actualizar la lista. La disponibilidad por país no garantiza cada método ni cada operación. Para RUB en particular hay que revisar las [restricciones de Stripe](https://support.stripe.com/questions/sanctions-on-russia-and-belarus) antes de ofrecer el cobro. El idioma ruso es independiente del lugar de compra.

Los importes siguen las [reglas por moneda de Stripe](https://docs.stripe.com/currencies). JPY, KRW y VND se cobran en unidades enteras. ISK usa coronas enteras, multiplicadas por 100 solo al comunicarse con Stripe. HUF admite dos decimales para cobros. Se comprueban los máximos del carrito y de la postcompra por separado, además del límite de Ateneo de 99.999.999 unidades internas por precio. Los mínimos y restricciones propios del medio y la liquidación requieren una prueba con la cuenta. No hay conversión de divisas automática.

El recibo conserva la moneda de la compra. La oferta de postcompra muestra y cobra su precio en la moneda actual de la tienda, incluso si cambió desde el pago original. Mientras siga abierta una sesión de postcompra en la moneda anterior, Ateneo espera a que se resuelva o venza antes de ofrecer otra.

## Verificación local y pendientes

- **Traducción.** 376 campos por idioma, 13.912 campos nuevos. Traducción automática local con correcciones manuales en botones, estados de pago y otros textos. Se validaron la estructura y las variables. Queda revisar con hablantes nativos la naturalidad, la terminología, los mensajes de error y el contexto comercial, especialmente en correos y soporte.
- **Regresión.** Antes pasaban 708 pruebas. La primera implementación pasó 868 pruebas de 70 archivos con `pnpm test`. Se incluyen las pruebas de idioma, clonación y cambio a JPY sin modificar el origen, permisos, productos, descuentos, pedidos, webhooks, soporte, correos y enlaces de entrega. Los servicios externos se simularon. Una comprobación adicional de TypeScript en modo estricto para Convex devolvió los mismos 73 diagnósticos que en la referencia inicial.
- **Correcciones posteriores.** En una copia aislada con los cambios de idiomas y monedas pasaron 876 pruebas. Las ocho nuevas cubren la confirmación de ISK, el recibo y la postcompra con monedas distintas, las sesiones pendientes, los precios tachados en el quiz y los mensajes de cobro en bengalí y armenio. Los textos de pago se revisaron en los 37 idiomas nuevos. No hubo revisión nativa.
- **Navegador.** 168 vistas en Chrome local con datos de prueba, 42 idiomas por dos pantallas y dos anchos de 360 y 1366 px. Sin desborde horizontal del documento ni variables simples visibles sin sustituir. Se comprobó el precio del checkout en cada caso. Falta comprobar dispositivos reales, fuentes de cada sistema, el formulario real de Stripe y los clientes de correo.
- **Compilación.** `pnpm build` pasó. El JavaScript de entrada pasó de 474,14 a 435,70 kB, de 148,85 a 135,75 kB con gzip. Es el peso de la entrada, no de toda la página. El inglés se incluye de base. Los demás diccionarios se cargan por separado según el navegador, tienda o pedido. El panel precarga todos para edición y vista previa.
- **Servicios externos.** No se desplegó en Convex ni en producción. Faltan la consulta a la cuenta, los cobros de prueba reales con Checkout y sus webhooks, la entrega de correo, la recuperación, el soporte y la generación con los proveedores configurados. No se modificaron tiendas reales.
