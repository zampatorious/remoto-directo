# Juegos en familia

App de Android con 29 juegos de grupo para jugar en una sola tablet, por turnos y con el nombre de cada jugador. Sin anuncios y sin internet.

- `juegos-en-familia.apk`: la app lista para instalar (Android 7 o posterior).
- `app/`: los juegos. También se pueden abrir en un navegador con `app/index.html`, sin enlace con móviles.
- `app/data.js`: palabras, preguntas y retos. Para añadir más, edita las listas.
- `android/construir.sh`: vuelve a crear la APK.

## Cartas en el móvil

En La Brisca y Magnate cada jugador puede ver sus cartas en su móvil (iPhone o Android) sin instalar nada. La tablet crea una señal WiFi propia (Android 8 o posterior) o usa la de casa, y enseña un código QR con el enlace. `Servidor.java` sirve la página `app/movil.html` y pasa los mensajes; el enlace lleva una clave que cambia cada vez que se abre la app.

Los permisos de WiFi (y de ubicación hasta Android 12) solo se piden al crear la señal.

## Pruebas

- `node test/reglas.js`: reglas de ajedrez, parchís, brisca, solitario y Magnate.
- `node test/prueba.js 1/2` y `2/2`: un robot juega dos rondas de cada juego con mesas de distinto tamaño.
- `node test/enlace.js`: el servidor real con una tablet y dos móviles simulados.

Licencias: tipografías en `app/fonts/LICENCIAS-OFL.txt`; `app/qrcode.js` es de Kazuhiko Arase (MIT).
