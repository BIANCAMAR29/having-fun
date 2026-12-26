# ¡Vuela, Guayaba! en Android: lo que te toca a ti

No necesitas un teléfono Android ni una Mac. Codemagic hace la app en la nube.
Nunca pegues contraseñas en el chat. Solo van en Codemagic y en tus notas.

## Parte A. Cuenta de Google Play (una vez)

1. Entra a play.google.com/console con tu cuenta de Google y crea una cuenta de desarrollador **Personal**.
2. Paga los US$25 (un solo pago) y verifica tu identidad con tu ID con foto. Google puede tardar unos días en aprobarla.
3. Google también puede pedir que abras la app Play Console en un teléfono Android una vez. Pídele el teléfono a un amigo para ese paso.
4. Importante: en una cuenta personal nueva, antes de salir para todo el mundo tienes que hacer una **prueba cerrada con al menos 12 personas durante 14 días seguidos**. Ve buscando 12 panas con Android desde ya.

## Parte B. La llave de la app (una vez, en Codemagic)

Android pide que cada versión venga firmada con la misma llave. Codemagic la crea y la guarda.

5. Inventa una contraseña de 8 letras o más y guárdala en tus notas.
6. En Codemagic abre la app having-fun, pestaña **Environment variables**. Nombre: `UPLOAD_KEYSTORE_PASSWORD`. Valor: tu contraseña. Grupo: `android_keystore`. Marca **Secret**. Toca **Add**.
7. Toca **Start new build**, rama `claude/sweet-gates-f3zkx1`, workflow **Android crear llave (una vez)**. Tarda unos 2 minutos.
8. Cuando salga verde, en **Artifacts** baja el archivo `vuela-guayaba-upload.jks`. Guarda una copia en un sitio privado (por ejemplo tu Google Drive). No lo mandes a nadie.
9. En Codemagic, con Personal account escogida a la izquierda, abre **Settings** → **codemagic.yaml settings** → **Code signing identities** → pestaña **Android keystores** (el mismo sitio de los certificados del iPhone). Sube el `.jks`. Keystore password: tu contraseña. Key alias: `upload`. Key password: la misma contraseña. Reference name: `vuela_keystore` (exacto). Toca **Add keystore**.

## Parte C. Hacer la app

10. En Codemagic toca **Start new build**, rama `claude/sweet-gates-f3zkx1`, workflow **Android a Google Play**. Tarda unos 15 minutos.
11. Cuando salga verde, en **Artifacts** hay dos archivos: el `.aab` (para Google Play) y el `.apk` (para instalar a mano).
12. Cada versión nueva es solo el paso 10. El número de versión sube solo.

## Parte D. Subirla a Google Play (prueba interna)

13. En Play Console toca **Crear app**. Nombre: ¡Vuela, Guayaba!. Idioma: español. Tipo: **Juego**, **Gratis**.
14. Llena la lista de tareas que te pone Play Console. Política de privacidad: https://biancamar29.github.io/having-fun/cotorra/privacidad.html. El ícono (512) y la imagen destacada (1024 x 500) están en `app/android-store/`.
15. Ve a **Pruebas** → **Prueba interna** → **Crear versión**. Si te ofrece la firma de apps de Google Play, acéptala. Sube el `.aab` del paso 11 y toca **Guardar**, **Revisar** e **Iniciar lanzamiento**.
16. En la pestaña **Testers** crea una lista con los Gmail de tus amigos. Copia el enlace para unirse.

## Parte E. Tus amigos con Android

17. **Con Google Play:** mándales el enlace del paso 16. Lo abren en su Android con ese Gmail, tocan **Aceptar** y después **Descargar en Google Play**.
18. **Sin Google Play (APK):** mándales el `.apk` del paso 11 (WhatsApp o Drive). Lo abren, permiten instalar apps de esa fuente y tocan **Instalar**. Si luego la quieren de Google Play, primero borran la del APK.
19. Para salir a todo el mundo: crea una **Prueba cerrada** con tus 12 o más testers, déjala 14 días y después toca **Solicitar acceso a producción**.

## Más adelante (si quieres)

20. Codemagic puede subir cada versión a la prueba interna sin que tú subas el `.aab`. Dile a Claude cuando la cuenta de Google Play esté lista y te da los pasos.
21. Si algo sale rojo en Codemagic, abre ese paso y mándale a Claude una foto de las últimas líneas. Esa pantalla no muestra contraseñas.
