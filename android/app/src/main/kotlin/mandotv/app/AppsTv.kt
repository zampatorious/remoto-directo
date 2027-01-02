package mandotv.app

/** @param movil la misma app en el móvil, para elegir allí qué ver y compartirlo. */
data class AppTv(val nombre: String, val paquete: String, val movil: String? = null)

/** Las más habituales. El resto se aprende cuando se abre en la tele. */
val APPS_CONOCIDAS = listOf(
    AppTv("Netflix", "com.netflix.ninja", "com.netflix.mediaclient"),
    AppTv("YouTube", "com.google.android.youtube.tv", "com.google.android.youtube"),
    AppTv("Prime Video", "com.amazon.amazonvideo.livingroom", "com.amazon.avod.thirdpartyclient"),
    AppTv("Disney+", "com.disney.disneyplus", "com.disney.disneyplus"),
    AppTv("HBO Max", "com.wbd.stream", "com.wbd.stream"),
    AppTv("Spotify", "com.spotify.tv.android", "com.spotify.music"),
    AppTv("Twitch", "tv.twitch.android.app", "tv.twitch.android.app"),
    AppTv("Plex", "com.plexapp.android", "com.plexapp.android"),
    AppTv("Kodi", "org.xbmc.kodi"),
    AppTv("VLC", "org.videolan.vlc"),
)

/** Pantallas del sistema que la tele también anuncia y no son apps que abrir. */
fun esDelSistema(paquete: String) = paquete == "android" ||
    listOf("launcher", "systemui", "settings", "inputmethod", "setupwraith", "katniss", "packageinstaller")
        .any { it in paquete }
