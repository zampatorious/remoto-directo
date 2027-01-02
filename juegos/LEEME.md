# Juegos en familia

App de Android con 29 juegos de grupo para jugar en una sola tablet, por turnos y con el nombre de cada jugador. Sin anuncios y sin internet. También se juega desde el navegador: https://zampatorious.github.io/remoto-directo/juegos/

- `juegos-en-familia.apk`: la app lista para instalar (Android 7 o posterior).
- `app/`: los juegos. También se pueden abrir en un navegador con `app/index.html`, sin enlace con móviles.
- `app/data.js`: palabras, preguntas y retos. Para añadir más, edita las listas.
- `app/mas.js`: más palabras, parejas, retos y preguntas fáciles.
- `app/trivial.js` y `app/trivia/`: el Trivial, con más de 30.000 preguntas por tema y tres niveles. Salen de [Wikidata](https://www.wikidata.org) (CC0) con `datos/baja.py` y `datos/crea.py`; las de mates se calculan.
- `android/construir.sh`: vuelve a crear la APK.

## Cada uno en su móvil

En La Brisca, Magnate y los 17 juegos con algo secreto (palabras, papeles, votos, textos) cada jugador puede usar su móvil (iPhone o Android) sin instalar nada. Hay tres formas de conectarse, y en todas se escanea un código QR: por Bluetooth (la tablet emite con `Azul.java` y el móvil se conecta desde Chrome en Android; la página se sirve desde GitHub Pages y queda guardada en el móvil), con una señal WiFi que crea la tablet (Android 8 o posterior) o con la WiFi en la que ya esté. `Servidor.java` sirve la página `app/movil.html` y pasa los mensajes; el enlace lleva una clave que cambia cada vez que se abre la app.

También se puede jugar todo en la misma tablet, pasándola en cada turno.

Los permisos de Bluetooth, de WiFi (y de ubicación hasta Android 12) solo se piden al emitir o crear la señal.

## Tableros en 3D

Ajedrez, parchís, Magnate, la oca y cuatro en raya se ven en 3D (`app/tresd.js`). Un dedo gira la cámara y dos la acercan. Antes de empezar se puede elegir la vista plana, que es la que sale en aparatos sin aceleración gráfica.

## Pruebas

- `node test/reglas.js`: reglas de ajedrez, parchís, brisca, solitario y Magnate.
- `node test/prueba.js 1/2` y `2/2`: un robot juega dos rondas de cada juego con mesas de distinto tamaño.
- `node test/secretos.js 1/2` y `2/2`: cinco móviles enlazados en todos los juegos con algo secreto.
- `node test/trivial.js`: cuenta las preguntas de cada tema y revisa miles de ellas.
- `node test/tresd.js`: partidas en 3D con toques sobre el tablero.
- `node test/enlace.js`: el servidor real con una tablet y dos móviles simulados.

Licencias: tipografías en `app/fonts/LICENCIAS-OFL.txt`; `app/qrcode.js` es de Kazuhiko Arase (MIT); `app/three.min.js` es Three.js (MIT); `app/baraja.webp` es [«Baraja española completa»](https://commons.wikimedia.org/wiki/File:Baraja_espa%C3%B1ola_completa.png) de Basquetteur, a partir del trabajo de Germarquezm y otros, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0), convertida a WebP.
