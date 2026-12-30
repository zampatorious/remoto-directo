package mandotv.protocolo

import java.io.Closeable
import java.io.IOException
import java.math.BigInteger
import java.security.MessageDigest
import java.security.cert.X509Certificate
import java.security.interfaces.RSAPublicKey

/** El código no coincide con el de la pantalla. */
class CodigoIncorrecto : IOException("El código no es correcto")

/**
 * Emparejamiento de Android TV Remote v2. [iniciar] hace que la tele muestre un
 * código de 6 caracteres; [terminar] lo confirma. Ambas bloquean.
 */
class Emparejador(
    private val identidad: Identidad,
    destino: Destino,
    private val nombreMando: String,
    crearSocket: CreadorSocket = { java.net.Socket() },
) : Closeable {
    private val conexion = ConexionTls(identidad, destino.host, destino.puertoEmparejar, crearSocket)

    fun iniciar() {
        enviar { mensaje(10) { texto(1, "atvremote"); texto(2, nombreMando) } }
        esperar(11)
        enviar { mensaje(20) { mensaje(1) { codificacion() }; entero(3, ROL_ENTRADA) } }
        esperar(20)
        enviar { mensaje(30) { mensaje(1) { codificacion() }; entero(2, ROL_ENTRADA) } }
        esperar(31)
    }

    fun terminar(codigo: String) {
        val secreto = calcularSecreto(identidad.certificado, conexion.certificadoTv, codigo)
            ?: throw CodigoIncorrecto()
        enviar { mensaje(40) { bytes(1, secreto) } }
        esperar(41)
    }

    override fun close() = conexion.close()

    private fun enviar(contenido: Escritor.() -> Unit) =
        conexion.enviar(Escritor().entero(1, 2).entero(2, ESTADO_OK).apply(contenido).aBytes())

    private fun esperar(campo: Int) {
        val m = conexion.recibir()
        when (val estado = m.entero(2)) {
            ESTADO_OK -> Unit
            ESTADO_MAL_SECRETO -> throw CodigoIncorrecto()
            else -> throw IOException("La tele rechazó el emparejamiento ($estado)")
        }
        if (!m.tiene(campo)) throw IOException("Respuesta inesperada de la tele")
    }

    private fun Escritor.codificacion() { entero(1, HEXADECIMAL); entero(2, 6) }

    private companion object {
        const val ESTADO_OK = 200
        const val ESTADO_MAL_SECRETO = 402
        const val ROL_ENTRADA = 1
        const val HEXADECIMAL = 3
    }
}

/** Devuelve null si el código no cuadra: su primer byte es una suma de control. */
internal fun calcularSecreto(mando: X509Certificate, tv: X509Certificate, codigo: String): ByteArray? {
    if (!Regex("[0-9a-fA-F]{6}").matches(codigo)) return null
    val bytes = codigo.chunked(2).map { it.toInt(16).toByte() }
    val resumen = MessageDigest.getInstance("SHA-256")
    for (cert in listOf(mando, tv)) {
        val clave = cert.publicKey as? RSAPublicKey ?: throw IOException("Certificado no compatible")
        resumen.update(sinSigno(clave.modulus))
        resumen.update(sinSigno(clave.publicExponent))
    }
    resumen.update(bytes[1])
    resumen.update(bytes[2])
    return resumen.digest().takeIf { it[0] == bytes[0] }
}

private fun sinSigno(n: BigInteger): ByteArray =
    n.toByteArray().let { if (it.size > 1 && it[0] == 0.toByte()) it.copyOfRange(1, it.size) else it }
