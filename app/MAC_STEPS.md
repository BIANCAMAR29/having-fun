# ¡Vuela, Guayaba! en tu iPhone

Esta guía es para tu Mac. Sigue los pasos en orden. Cada paso dice qué hacer y qué debes ver. Si algo sale distinto, para ahí y mándale a Claude un screenshot de lo que ves.

Primero vas a correr la app en el simulador de iPhone que viene con Xcode. Después la vas a correr en tu propio iPhone con un cable, gratis, con tu Apple ID de siempre. Solo cuando eso funcione vale la pena pagar los $99 de Apple para TestFlight y la App Store.

## Parte 1. Preparar la Mac (una sola vez)

1. Abre la App Store de la Mac, busca Xcode e instálalo. Es grande y puede tardar más de una hora. Cuando termine, ábrelo una vez, acepta la licencia y deja que instale lo que pida. Si te pregunta qué plataformas quieres, marca iOS.
2. Abre la página nodejs.org en Safari y baja la versión que dice LTS. Tiene que ser la 24 o más nueva. Abre el archivo que bajaste y sigue el instalador hasta el final.
3. Abre la app Terminal. La encuentras con Command y la barra de espacio, escribiendo Terminal y dándole Enter.
4. En Terminal escribe `node -v` y dale Enter. Debe salir un número que empieza con v24 o más alto. Si sale un error o un número más bajo, repite el paso 2.
5. En Terminal escribe `xcode-select -p` y dale Enter. Debe salir una ruta que termina en Xcode.app/Contents/Developer. Si sale otra cosa, escribe `sudo xcode-select -s /Applications/Xcode.app` y pon la contraseña de tu Mac. La contraseña no se ve mientras la escribes y eso es normal.

## Parte 2. Poner el proyecto en la Mac

6. Claude te da el proyecto como un zip que se llama vuela-guayaba-ios.zip o como una carpeta en el repo de GitHub. Si es el zip, hazle doble click y se crea la carpeta vuela-guayaba-ios. Muévela a tu carpeta de Documentos.
7. En Terminal escribe `cd ` con un espacio al final, sin darle Enter todavía. Arrastra la carpeta vuela-guayaba-ios desde Finder hasta la ventana de Terminal y suéltala. Ahora sí dale Enter.
8. Escribe `npm install` y dale Enter. Baja las piezas de Capacitor y tarda uno o dos minutos. Al final debe decir added y un número de paquetes. Los avisos amarillos que dicen warn o vulnerabilities no importan.
9. Escribe `npx cap sync ios` y dale Enter. Al final debe decir Sync finished.
10. Escribe `npx cap open ios` y dale Enter. Se abre Xcode con el proyecto. La primera vez Xcode tarda un rato preparando los paquetes. Arriba en el centro de la ventana verás que dice Resolving Packages o Indexing. Espera a que termine.

## Parte 3. Probar en el simulador (gratis, sin cuenta)

11. Arriba en Xcode, al lado del botón de play, hay un menú con el nombre de un aparato. Tócalo y escoge un iPhone, por ejemplo iPhone 17.
12. Dale al botón de play. La primera vez puede tardar varios minutos. Se abre un iPhone en la pantalla de la Mac con la pantalla verde de Guayaba y después el juego.
13. Juega una partida. En el simulador no hay vibración y eso es normal. Toca el engranaje arriba (al lado del sonido), baja hasta «En el iPhone» y prende el Recordatorio del reto. Debe salir la pregunta de iPhone pidiendo permiso para notificaciones.

## Parte 4. Correrla en tu iPhone con cable (gratis)

Con tu Apple ID gratis la app se instala en tu iPhone, pero deja de abrir a los 7 días. Para que vuelva a abrir solo tienes que repetir el paso 22 con el cable puesto.

14. En Xcode abre el menú Xcode, después Settings, después la pestaña Apple Accounts. Dale al botón de más, escoge Apple ID y entra con tu Apple ID de siempre.
15. En la columna de la izquierda de Xcode toca el ícono azul que dice App, que está bien arriba. En el centro toca App debajo de TARGETS y después la pestaña Signing & Capabilities.
16. Deja marcado Automatically manage signing. En Team escoge tu nombre con las palabras Personal Team.
17. En Bundle Identifier borra lo que hay y escribe `pr.vuelaguayaba.prueba`. Esto es solo para la prueba gratis. El nombre de verdad, pr.vuelaguayaba.app, lo guardamos para cuando pagues la cuenta de Apple, porque una vez se usa en una cuenta ya no se puede mover.
18. Conecta tu iPhone a la Mac con el cable. Si el iPhone pregunta si confías en esta computadora, dile que sí y pon tu código.
19. En el iPhone abre Ajustes, después Privacidad y seguridad, baja hasta Modo de desarrollador y préndelo. El iPhone se reinicia y te pregunta otra vez si lo quieres prender. Dile que sí.
20. En Xcode, en el menú de aparatos al lado del play, escoge tu iPhone. Está arriba de la lista de simuladores.
21. Dale al botón de play. La primera vez Xcode prepara tu iPhone y puede tardar. Si el iPhone dice que el desarrollador no es de confianza, abre Ajustes, después General, después VPN y gestión de dispositivos. Toca tu Apple ID y dale a Confiar. Después vuelve a darle play en Xcode.
22. Cuando abra, juega una partida. Debes sentir una vibración fuerte al chocar y una vibración suave cada 10 puntos. Toca Compartir después de perder y debe salir la hoja de compartir del iPhone con la tarjeta del puntaje. Pon el iPhone en modo avión y abre la app otra vez. El juego debe abrir y jugar igual. Solo el leaderboard necesita internet.

## Parte 5. Cuando pagues los $99 (TestFlight y App Store)

23. Inscríbete en developer.apple.com/programs con tu Apple ID y paga. Apple puede tardar uno o dos días en aprobarte. Te llega un email cuando esté listo.
24. Entra a appstoreconnect.apple.com, toca Apps, el botón de más y New App. Escoge iOS, pon el nombre ¡Vuela, Guayaba!, idioma Spanish, y en Bundle ID escoge pr.vuelaguayaba.app. Si no aparece en la lista, créalo primero en developer.apple.com en la sección Identifiers con ese mismo nombre. En SKU puedes poner vuelaguayaba.
25. En Xcode, en Signing & Capabilities, cambia Team a tu cuenta pagada. Ya no dice Personal Team. Cambia Bundle Identifier de vuelta a `pr.vuelaguayaba.app`.
26. En el menú de aparatos al lado del play escoge Any iOS Device (arm64).
27. Abre el menú Product y dale a Archive. Tarda unos minutos. Cuando termine se abre una ventana que se llama Organizer.
28. En Organizer escoge el archivo nuevo y dale a Distribute App. Escoge App Store Connect y después Upload. Deja todo lo demás como viene y dale a Next hasta que diga Upload. Al final debe decir que se subió.
29. En App Store Connect abre tu app y la pestaña TestFlight. En unos 10 a 30 minutos aparece la versión. Si te pregunta por encriptación, ya la app dice que no usa encriptación especial, así que no debería preguntar.
30. En TestFlight crea un grupo de Internal Testing y añádete con tu email. En tu iPhone instala la app TestFlight de la App Store. Te llega una invitación y desde ahí instalas Guayaba. Esta versión no se vence a los 7 días sino a los 90.
31. Cada vez que subas una versión nueva, antes del paso 27 sube el número de Build. Está en la pestaña General de Xcode, en Identity. Si la última fue 1, pon 2.

## Qué mandarle a Claude si algo falla

Si Terminal da un error, manda un screenshot de toda la ventana de Terminal, con el comando que escribiste y el texto rojo o el que dice error.

Si Xcode no construye la app, toca el triángulo amarillo o el círculo rojo arriba en la ventana. Se abre la lista de problemas a la izquierda. Manda un screenshot de esa lista y otro del mensaje completo cuando tocas el primer error.

Si el problema es de firma o de Team, manda un screenshot de la pestaña Signing & Capabilities completa.

Si la app abre pero algo se ve raro, manda un screenshot del iPhone y dile a Claude qué tocaste justo antes.

Nunca le mandes a Claude contraseñas, códigos de verificación, ni llaves de Apple o de Supabase. Claude no las necesita.
