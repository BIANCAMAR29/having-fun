# Updates del juego sin build nuevo

## Cómo funciona

Cada vez que abres la app, la app busca el juego más nuevo en
https://biancamar29.github.io/having-fun/cotorra/ (GitHub Pages, de la rama claude/sweet-gates-f3zkx1).

1. Si llega en menos de 2.5 segundos y pasa el chequeo, la app abre ese juego.
2. Si no llega a tiempo, abre la última copia buena que guardó en el teléfono y baja la nueva para la próxima vez.
3. Sin internet y sin copia guardada, abre la copia que vino dentro de la app.

La app nunca sale de capacitor://localhost (https://localhost en Android), así que el récord, el álbum, los ajustes y las vibraciones siguen igual.

En Ajustes (el engranaje arriba, al lado del sonido), al final del grupo «En el iPhone» («En el teléfono» en Android) dice cuál está usando: «Juego al día (en vivo)», «Juego guardado» o «Juego que vino con la app».

## El chequeo (el freno de seguridad)

La app no abre una copia del juego que:

- pese menos de 1 MB, esté cortada (sin `</html>` al final) o no sea el juego;
- no tenga `<meta name="vg-app-api" content="1">`;
- no tenga las 5 líneas `window.__vgN` (over, pass, banner, medal, flap);
- tenga un script que no compila.

Si una copia nueva tira un error al abrir y el juego no se dibuja, la app la marca como mala, vuelve a la copia anterior y no la usa más.

**Para apagar las updates en vivo** sin tocar la app: quita la línea `vg-app-api` del juego (o ponle `content="0"`). Las apps se quedan con la última copia buena.

**Para el chat del juego:** no borres la línea `vg-app-api` ni las 5 líneas `try{window.__vgN&&...}`. Si se pierden, corre `node tools/add-hooks.mjs` en app/.

## Qué llega solo y qué necesita build

| Cambio | ¿Llega solo? |
| --- | --- |
| Todo dentro de `cotorra/index.html`: mapas, comidas, outfits, textos, colores, sonidos, retos, arreglos | Sí, al próximo abrir (GitHub Pages tarda unos minutos en publicar) |
| Archivos aparte del juego (`pedidos.html`, `privacidad.html`, íconos de la web) | Ya vivían en la web, igual que antes |
| `app/src/app-native.js` (vibraciones, compartir, recordatorios, Ajustes, Game Center) | No, necesita build |
| `app/src/loader.js`, plugins, ícono, splash, nombre, `Info.plist`, versión | No, necesita build |
| Cambiar lo que mandan las líneas `__vgN` (subir `vg-app-api`) | Necesita build primero |

Los builds ahora arrancan solos en Codemagic cuando un push cambia algo en `app/` o `codemagic.yaml`. Un push que solo cambia `cotorra/` no hace build.

## App Review

El juego es HTML y JavaScript que corre en WebKit, lo que Apple permite para juegos HTML5 (guías 2.5.2 y 4.7), siempre que las updates no cambien de qué se trata la app ni añadan funciones nativas nuevas. Las updates solo cambian el contenido del juego (mapas, comidas, arreglos). Todo lo nativo está en el build que Apple revisa. Si algún día la app necesita algo nativo nuevo, eso va en un build nuevo con su revisión.
