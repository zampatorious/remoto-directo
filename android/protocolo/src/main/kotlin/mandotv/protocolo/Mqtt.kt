package mandotv.protocolo

import java.io.ByteArrayOutputStream
import java.io.Closeable
import java.io.DataInputStream
import java.io.IOException
import java.net.Socket

/** La tele contestó, pero no acepta estas credenciales. */
internal class CredencialesRechazadas(codigo: Int) : IOException("La tele rechazó la conexión ($codigo)")

/** Cliente MQTT 3.1.1 mínimo, solo con lo que usan las teles VIDAA. */
internal class Mqtt(private val socket: Socket) : Closeable {
    private val entrada = DataInputStream(socket.getInputStream().buffered())
    private val salida = socket.getOutputStream()
    private var siguienteId = 1

    /** Cambia el tiempo máximo de espera por un mensaje. */
    fun tiempoLectura(ms: Int) { socket.soTimeout = ms }

    fun conectar(cliente: String, usuario: String, clave: String, latidoS: Int) {
        paquete(0x10) {
            cadena("MQTT")
            write(4) // versión 3.1.1
            write(0xc2) // usuario, contraseña y sesión limpia
            corto(latidoS * 2)
            cadena(cliente)
            cadena(usuario)
            cadena(clave)
        }
        val (tipo, datos) = leer()
        if (tipo shr 4 != 2 || datos.size < 2) throw IOException("Respuesta inesperada de la tele")
        if (datos[1].toInt() != 0) throw CredencialesRechazadas(datos[1].toInt())
    }

    fun suscribir(temas: List<String>) = paquete(0x82) {
        corto(siguienteId++)
        temas.forEach { cadena(it); write(0) }
    }

    fun publicar(tema: String, contenido: String) = paquete(0x30) {
        cadena(tema)
        write(contenido.toByteArray(Charsets.UTF_8))
    }

    fun latido() = paquete(0xc0) {}

    /** Espera el siguiente mensaje publicado; devuelve su tema y su contenido. */
    fun recibir(): Pair<String, String> {
        while (true) {
            val (tipo, datos) = leer()
            if (tipo shr 4 != 3) continue // confirmaciones y latidos
            fun leerCorto(en: Int): Int {
                if (en + 2 > datos.size) throw IOException("Mensaje mal formado")
                return ((datos[en].toInt() and 0xff) shl 8) or (datos[en + 1].toInt() and 0xff)
            }
            val finTema = 2 + leerCorto(0)
            if (finTema > datos.size) throw IOException("Mensaje mal formado")
            val tema = String(datos, 2, finTema - 2, Charsets.UTF_8)
            val calidad = (tipo shr 1) and 3
            val desde = if (calidad == 0) finTema else finTema + 2
            if (calidad == 1) leerCorto(finTema).let { id -> paquete(0x40) { corto(id) } }
            if (desde > datos.size) throw IOException("Mensaje mal formado")
            return tema to String(datos, desde, datos.size - desde, Charsets.UTF_8)
        }
    }

    private fun leer(): Pair<Int, ByteArray> {
        val tipo = entrada.readUnsignedByte()
        var largo = 0
        var despl = 0
        while (true) {
            val b = entrada.readUnsignedByte()
            largo = largo or ((b and 0x7f) shl despl)
            if (b and 0x80 == 0) break
            despl += 7
            if (despl > 21) throw IOException("Mensaje mal formado")
        }
        if (largo > 4 shl 20) throw IOException("Mensaje demasiado grande")
        return tipo to ByteArray(largo).also { entrada.readFully(it) }
    }

    @Synchronized
    private fun paquete(cabecera: Int, contenido: ByteArrayOutputStream.() -> Unit) {
        val cuerpo = ByteArrayOutputStream().apply(contenido).toByteArray()
        val todo = ByteArrayOutputStream(cuerpo.size + 5)
        todo.write(cabecera)
        var n = cuerpo.size
        do {
            val b = n and 0x7f
            n = n ushr 7
            todo.write(if (n > 0) b or 0x80 else b)
        } while (n > 0)
        todo.write(cuerpo, 0, cuerpo.size)
        salida.write(todo.toByteArray())
        salida.flush()
    }

    private fun ByteArrayOutputStream.corto(n: Int) { write(n shr 8); write(n and 0xff) }

    private fun ByteArrayOutputStream.cadena(s: String) {
        val b = s.toByteArray(Charsets.UTF_8)
        corto(b.size)
        write(b, 0, b.size)
    }

    override fun close() { runCatching { socket.close() } }
}
