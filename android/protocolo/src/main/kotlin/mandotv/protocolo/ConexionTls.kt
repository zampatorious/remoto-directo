package mandotv.protocolo

import java.io.Closeable
import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import java.security.MessageDigest
import java.security.Principal
import java.security.PrivateKey
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngine
import javax.net.ssl.SSLException
import javax.net.ssl.SSLSocket
import javax.net.ssl.X509ExtendedKeyManager
import javax.net.ssl.X509TrustManager

/** Dónde está la tele: directamente o a través del móvil que reparte el WiFi. */
data class Destino(
    val host: String,
    val puertoMando: Int = PUERTO_MANDO,
    val puertoEmparejar: Int = PUERTO_EMPAREJAR,
    val vidaa: Boolean = false,
) {
    val porPuente get() = puertoMando == PUENTE_MANDO || puertoMando == PUENTE_VIDAA

    companion object {
        const val PUERTO_MANDO = 6466
        const val PUERTO_EMPAREJAR = 6467
        const val PUENTE_MANDO = 46466
        const val PUENTE_EMPAREJAR = 46467

        /** Las teles VIDAA lo hacen todo por un solo puerto. */
        const val PUERTO_VIDAA = 36669
        const val PUENTE_VIDAA = 46669

        fun directo(host: String, vidaa: Boolean = false) =
            if (vidaa) Destino(host, PUERTO_VIDAA, PUERTO_VIDAA, true) else Destino(host)

        fun puente(host: String, vidaa: Boolean = false) =
            if (vidaa) Destino(host, PUENTE_VIDAA, PUENTE_VIDAA, true)
            else Destino(host, PUENTE_MANDO, PUENTE_EMPAREJAR)
    }
}

/** Crea un socket sin conectar hacia [host]; Android lo usa para elegir la red WiFi. */
typealias CreadorSocket = (host: String) -> Socket

/** La tele no reconoce este mando: hay que emparejar. */
class HaceFaltaEmparejar : IOException("Hay que emparejar el mando con la tele")

/** La tele rechazó el mando después de presentarse. */
internal class Rechazado(causa: Throwable) : IOException(causa)

internal class ConexionTls(
    identidad: Identidad?,
    host: String,
    puerto: Int,
    crearSocket: CreadorSocket,
    esperaMs: Int = 5000,
) : Closeable {
    val socket: SSLSocket
    val certificadoTv: X509Certificate

    init {
        // La tele usa un certificado autofirmado: no hay autoridad que consultar.
        // Se comprueba contra la huella guardada al emparejar (ver SesionTv), y el
        // propio código de emparejamiento verifica ambos certificados.
        var visto: X509Certificate? = null
        val confianza = object : X509TrustManager {
            override fun checkClientTrusted(c: Array<X509Certificate>, a: String) = throw SSLException("No soy servidor")
            override fun checkServerTrusted(c: Array<X509Certificate>, a: String) { visto = c[0] }
            override fun getAcceptedIssuers() = emptyArray<X509Certificate>()
        }
        val contexto = SSLContext.getInstance("TLS")
        contexto.init(identidad?.let { arrayOf(LlaveFija(it)) }, arrayOf(confianza), null)

        val base = crearSocket(host)
        try {
            base.connect(InetSocketAddress(host, puerto), esperaMs)
            base.tcpNoDelay = true
            base.soTimeout = 10_000
            socket = contexto.socketFactory.createSocket(base, host, puerto, true) as SSLSocket
            socket.useClientMode = true
            socket.startHandshake()
            certificadoTv = visto ?: throw IOException("La tele no se ha identificado")
        } catch (e: IOException) {
            runCatching { base.close() }
            // Según el modelo, el rechazo llega como error TLS o como un corte brusco.
            throw if (visto != null && e !is SocketTimeoutException) Rechazado(e) else e
        }
    }

    val huellaTv: String get() = huella(certificadoTv)

    fun esperaLectura(ms: Int) { socket.soTimeout = ms }

    fun enviar(datos: ByteArray) = enviarMensaje(socket.outputStream, datos)

    fun recibir(): Lectura = Lectura(recibirMensaje(socket.inputStream))

    override fun close() { runCatching { socket.close() } }
}

fun huella(cert: X509Certificate): String =
    MessageDigest.getInstance("SHA-256").digest(cert.encoded)
        .joinToString("") { "%02x".format(it.toInt() and 0xff) }

/** Presenta siempre nuestro certificado, pida la tele las autoridades que pida. */
private class LlaveFija(private val id: Identidad) : X509ExtendedKeyManager() {
    override fun chooseClientAlias(t: Array<String>?, i: Array<Principal>?, s: Socket?) = ALIAS
    override fun chooseEngineClientAlias(t: Array<String>?, i: Array<Principal>?, e: SSLEngine?) = ALIAS
    override fun getClientAliases(t: String?, i: Array<Principal>?) = arrayOf(ALIAS)
    override fun getCertificateChain(alias: String?): Array<X509Certificate> = arrayOf(id.certificado)
    override fun getPrivateKey(alias: String?): PrivateKey = id.clave
    override fun getServerAliases(t: String?, i: Array<Principal>?): Array<String>? = null
    override fun chooseServerAlias(t: String?, i: Array<Principal>?, s: Socket?): String? = null

    private companion object { const val ALIAS = "mando" }
}
