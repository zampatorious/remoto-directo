# Mando TV

App Android para manejar una tele Qilive con **Google TV / Android TV** desde otro
móvil o tablet conectado a la misma WiFi, la dé un router o un móvil.

En los modelos Qilive, la letra del nombre suele indicar el sistema: `A` o `G`
(Q43U**A**231B) es Google TV; `S` (Q43U**S**251B) es VIDAA, que usa otro protocolo y
**no funciona** con esta app.

## Uso

1. Conecta la tele y el dispositivo que hará de mando a la misma WiFi.
2. Abre la app: busca la tele y se conecta.
3. La primera vez, escribe el código que aparece en la tele.

**Si el WiFi lo reparte un móvil** y la tele no aparece, ese punto de acceso aísla
a los aparatos entre sí. Instala la app también en ese móvil, entra en «Este móvil
reparte el WiFi» y activa el puente. En el mando no hay que configurar nada.

**Películas y vídeos:** en la app del móvil (Netflix, YouTube…) elige qué ver y pulsa
Compartir › Mando TV.

## Límites

- La tele no ofrece la lista de apps instaladas. La app recuerda las que ve abrirse
  y muestra además algunas conocidas.
- Que un enlace abra justo esa película depende de la app instalada en la tele.
- Encender la tele solo funciona si mantiene el WiFi activo en reposo.
- Android no deja que una app encienda el punto de acceso: se abre su pantalla de ajustes.

## Compilar

Con el SDK de Android (plataforma 35) y Java 17 o superior:

    ./gradlew :protocolo:test :app:assembleDebug

El APK queda en `app/build/outputs/apk/debug/`.

`protocolo/` es Kotlin sin Android: protocolo Android TV Remote v2, búsqueda y puente.
`app/` es la interfaz.
