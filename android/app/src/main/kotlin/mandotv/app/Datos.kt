package mandotv.app

import android.content.Context
import android.util.Log
import java.io.File
import java.security.SecureRandom
import mandotv.protocolo.Destino
import mandotv.protocolo.Identidad
import mandotv.protocolo.MetodoVidaa
import mandotv.protocolo.PaseVidaa
import org.json.JSONArray
import org.json.JSONObject

/** Lo que se recuerda entre usos: nuestro certificado, las teles emparejadas y la última. */
class Datos(contexto: Context) {
    private val prefs = contexto.getSharedPreferences("mando", Context.MODE_PRIVATE)
    private val archivo = File(contexto.filesDir, "identidad.p12")
    private val recursos = contexto.resources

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

    /** El usuario prefiere el panel táctil (en vez de la cruceta de botones). */
    var tactil: Boolean
        get() = prefs.getBoolean("tactil", false)
        set(v) = prefs.edit().putBoolean("tactil", v).apply()

    val huellas: Set<String> get() = prefs.getStringSet("huellas", null).orEmpty().toSet()

    fun recordarHuella(h: String) = prefs.edit().putStringSet("huellas", huellas + h).apply()

    /** Apps que se han visto abiertas en la tele. */
    var appsVistas: List<AppTv>
        get() = prefs.getStringSet("apps", null).orEmpty().map { AppTv(it.substringAfter('|'), it.substringBefore('|')) }
        set(v) = prefs.edit().putStringSet("apps", v.map { "${it.paquete}|${it.nombre}" }.toSet()).apply()

    var ultima: Destino?
        get() = prefs.getString("host", null)?.let {
            val vidaa = prefs.getBoolean("vidaa", false)
            if (prefs.getBoolean("puente", false)) Destino.puente(it, vidaa) else Destino.directo(it, vidaa)
        }
        set(d) = prefs.edit().putString("host", d?.host).putBoolean("puente", d?.porPuente == true)
            .putBoolean("vidaa", d?.vidaa == true).apply()

    // ---------- VIDAA ----------

    /** Con esto nos reconoce la tele. Es inventado (marcado como local), no el del móvil. */
    val mac: String
        get() = prefs.getString("mac", null) ?: ByteArray(6).let { b ->
            SecureRandom().nextBytes(b)
            b[0] = ((b[0].toInt() and 0xfc) or 2).toByte()
            b.joinToString(":") { "%02x".format(it.toInt() and 0xff) }
        }.also { prefs.edit().putString("mac", it).apply() }

    private val archivoVidaa = File(contexto.filesDir, "vidaa.p12")

    /** true si el usuario importó su propio certificado (no el que trae la app). */
    val certificadoVidaaEsPropio: Boolean get() = archivoVidaa.exists()

    /**
     * Certificado con el que presentarse a una tele VIDAA: el que el usuario haya
     * importado o, si no, el de la app oficial que trae la app (muchas teles lo exigen).
     */
    var certificadoVidaa: Identidad?
        get() = try {
            when {
                archivoVidaa.exists() -> Identidad.importar(archivoVidaa.readBytes())
                else -> recursos.openRawResource(R.raw.vidaa_cliente).use {
                    Identidad.desdePem(it.reader().readText())
                }
            }
        } catch (e: Exception) {
            Log.w("MandoTv", "Certificado VIDAA ilegible", e)
            null
        }
        set(c) { if (c == null) archivoVidaa.delete() else archivoVidaa.writeBytes(c.exportar()) }

    val pases: List<PaseVidaa>
        get() = try {
            val l = JSONArray(prefs.getString("pases", "[]"))
            (0 until l.length()).map { l.getJSONObject(it) }.map {
                PaseVidaa(
                    it.getString("huella"), MetodoVidaa.valueOf(it.getString("metodo")), it.getString("cliente"),
                    it.getString("usuario"), it.getString("acceso"), it.getString("renovacion"), it.getLong("fecha"),
                )
            }
        } catch (e: Exception) {
            Log.w("MandoTv", "Pases ilegibles; habrá que emparejar de nuevo", e)
            emptyList()
        }

    @Synchronized
    fun guardarPase(p: PaseVidaa) {
        // El más reciente primero. Varias teles pueden compartir huella: se guardan unos cuantos.
        val otros = pases.filter { it.huella != p.huella || it.usuario != p.usuario }.take(5)
        val l = JSONArray()
        for (x in listOf(p) + otros) {
            l.put(
                JSONObject().put("huella", x.huella).put("metodo", x.metodo.name).put("cliente", x.cliente)
                    .put("usuario", x.usuario).put("acceso", x.acceso).put("renovacion", x.renovacion).put("fecha", x.fecha),
            )
        }
        prefs.edit().putString("pases", l.toString()).apply()
    }
}
