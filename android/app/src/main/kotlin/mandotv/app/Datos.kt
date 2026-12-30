package mandotv.app

import android.content.Context
import android.util.Log
import java.io.File
import mandotv.protocolo.Destino
import mandotv.protocolo.Identidad

/** Lo que se recuerda entre usos: nuestro certificado, las teles emparejadas y la última. */
class Datos(contexto: Context) {
    private val prefs = contexto.getSharedPreferences("mando", Context.MODE_PRIVATE)
    private val archivo = File(contexto.filesDir, "identidad.p12")

    /** La primera vez genera una clave RSA: no llamar desde el hilo de interfaz. */
    val identidad: Identidad by lazy {
        val guardada = try {
            if (archivo.exists()) Identidad.importar(archivo.readBytes()) else null
        } catch (e: Exception) {
            Log.w("MandoTv", "Identidad ilegible; habrá que emparejar de nuevo", e)
            null
        }
        guardada ?: Identidad.nueva().also {
            val temporal = File(archivo.path + ".tmp")
            temporal.writeBytes(it.exportar())
            temporal.renameTo(archivo)
        }
    }

    val huellas: Set<String> get() = prefs.getStringSet("huellas", null).orEmpty().toSet()

    fun recordarHuella(h: String) = prefs.edit().putStringSet("huellas", huellas + h).apply()

    /** Apps que se han visto abiertas en la tele. */
    var appsVistas: List<AppTv>
        get() = prefs.getStringSet("apps", null).orEmpty().map { AppTv(it.substringAfter('|'), it.substringBefore('|')) }
        set(v) = prefs.edit().putStringSet("apps", v.map { "${it.paquete}|${it.nombre}" }.toSet()).apply()

    var ultima: Destino?
        get() = prefs.getString("host", null)?.let { if (prefs.getBoolean("puente", false)) Destino.puente(it) else Destino(it) }
        set(d) = prefs.edit().putString("host", d?.host).putBoolean("puente", d?.porPuente == true).apply()
}
