package mandotv.protocolo

import java.io.ByteArrayOutputStream
import java.io.EOFException
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream

/** Lo justo de Protocol Buffers para hablar con la tele, sin dependencias. */
class Escritor {
    private val salida = ByteArrayOutputStream()

    fun entero(campo: Int, valor: Int) = apply {
        varint(salida, (campo shl 3).toLong())
        varint(salida, valor.toLong())
    }

    fun bytes(campo: Int, valor: ByteArray) = apply {
        varint(salida, ((campo shl 3) or 2).toLong())
        varint(salida, valor.size.toLong())
        salida.write(valor, 0, valor.size)
    }

    fun texto(campo: Int, valor: String) = bytes(campo, valor.toByteArray(Charsets.UTF_8))

    fun mensaje(campo: Int, contenido: Escritor.() -> Unit) =
        bytes(campo, Escritor().apply(contenido).aBytes())

    fun aBytes(): ByteArray = salida.toByteArray()
}

/** Mensaje ya leído. Si un campo se repite, vale el último. */
class Lectura(datos: ByteArray) {
    private val enteros = HashMap<Int, Long>()
    private val bloques = HashMap<Int, ByteArray>()

    init {
        var pos = 0
        fun varint(): Long {
            var r = 0L
            var despl = 0
            while (true) {
                if (pos >= datos.size || despl > 63) throw IOException("Mensaje mal formado")
                val b = datos[pos++].toInt()
                r = r or ((b and 0x7f).toLong() shl despl)
                if (b and 0x80 == 0) return r
                despl += 7
            }
        }
        fun avanzar(n: Long): Int {
            if (n < 0 || n > datos.size - pos) throw IOException("Mensaje mal formado")
            return pos.also { pos += n.toInt() }
        }
        while (pos < datos.size) {
            val clave = varint()
            val campo = (clave ushr 3).toInt()
            when ((clave and 7).toInt()) {
                0 -> enteros[campo] = varint()
                1 -> avanzar(8)
                2 -> {
                    val largo = varint()
                    val desde = avanzar(largo)
                    bloques[campo] = datos.copyOfRange(desde, pos)
                }
                5 -> avanzar(4)
                else -> throw IOException("Mensaje mal formado")
            }
        }
    }

    fun tiene(campo: Int) = campo in bloques || campo in enteros
    fun entero(campo: Int): Int = enteros[campo]?.toInt() ?: 0
    fun texto(campo: Int): String = bloques[campo]?.toString(Charsets.UTF_8).orEmpty()
    fun mensaje(campo: Int): Lectura? = bloques[campo]?.let { Lectura(it) }
}

private fun varint(salida: OutputStream, valor: Long) {
    var v = valor
    while (v and 0x7fL.inv() != 0L) {
        salida.write(((v and 0x7f) or 0x80).toInt())
        v = v ushr 7
    }
    salida.write(v.toInt())
}

private const val MAX_MENSAJE = 1 shl 20

/** Cada mensaje viaja precedido de su longitud en varint. */
internal fun enviarMensaje(salida: OutputStream, datos: ByteArray) {
    val trama = ByteArrayOutputStream(datos.size + 5)
    varint(trama, datos.size.toLong())
    trama.write(datos, 0, datos.size)
    salida.write(trama.toByteArray())
    salida.flush()
}

internal fun recibirMensaje(entrada: InputStream): ByteArray {
    var largo = 0
    var despl = 0
    while (true) {
        val b = entrada.read()
        if (b < 0) throw EOFException("La tele cerró la conexión")
        largo = largo or ((b and 0x7f) shl despl)
        if (b and 0x80 == 0) break
        despl += 7
        if (despl > 28) throw IOException("Longitud de mensaje no válida")
    }
    if (largo < 0 || largo > MAX_MENSAJE) throw IOException("Mensaje demasiado grande")
    val datos = ByteArray(largo)
    var leidos = 0
    while (leidos < largo) {
        val n = entrada.read(datos, leidos, largo - leidos)
        if (n < 0) throw EOFException("La tele cerró la conexión")
        leidos += n
    }
    return datos
}
