# Mando TV

App Android para manejar una tele Qilive (u otra) con **Google TV / Android TV** o
**VIDAA** desde otro móvil o tablet conectado a la misma WiFi, la dé un router o un móvil.

En los modelos Qilive, la letra del nombre suele indicar el sistema: `A` o `G`
(Q43U**A**231B) es Google TV; `S` (Q43U**S**251B) es VIDAA.

## Uso

1. Conecta la tele y el dispositivo que hará de mando a la misma WiFi.
2. Abre la app: busca la tele y se conecta.
3. La primera vez, escribe el código que aparece en la tele.

**Repartir WiFi desde un móvil.** En «Repartir WiFi desde este móvil» hay dos opciones:

- *Con internet*: abre los ajustes del punto de acceso; Android no deja que una app lo encienda.
- *Sin internet*: la app crea una WiFi que solo sirve para el mando.

Si el mando no encuentra la tele, es que el punto de acceso aísla a los aparatos
entre sí: activa el puente en esa misma pantalla.

**Películas y vídeos:** en la app del móvil (Netflix, YouTube…) elige qué ver y pulsa
Compartir › Mando TV.

## Límites

- **Google TV** no da la lista de apps instaladas. La app recuerda las que ve abrirse
  y muestra además algunas conocidas. Que un enlace abra justo esa película depende
  de la app instalada en la tele.
- **VIDAA** sí da la lista de apps, pero no permite abrir un título concreto ni escribir texto.
- **Certificado VIDAA.** Muchas de estas teles solo aceptan mandos que presenten el
  certificado de la app oficial. La app incluye uno (tomado del proyecto MIT
  [vidaa-control](https://github.com/tombabolewski/vidaa-control); su clave privada es de
  VIDAA, no un secreto propio). Si tu tele usa otro, puedes importarlo (certificado y clave en PEM).
- Encender la tele solo funciona si mantiene el WiFi activo en reposo.

## Compilar

Con el SDK de Android (plataforma 35) y Java 17 o superior:

    ./gradlew :protocolo:test :app:assembleDebug

El APK queda en `app/build/outputs/apk/debug/`.

`protocolo/` es Kotlin sin Android: protocolos Android TV Remote v2 y VIDAA (MQTT),
búsqueda y puente. La parte de VIDAA sigue lo documentado por
[pyvidaa](https://github.com/warrenrees/pyvidaa) y
[vidaa-control](https://github.com/tombabolewski/vidaa-control) (MIT).
`app/` es la interfaz.
