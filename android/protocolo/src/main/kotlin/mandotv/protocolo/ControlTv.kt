package mandotv.protocolo

import java.io.Closeable
import java.io.IOException

enum class Pulsacion(internal val valor: Int) { MANTENER(1), SOLTAR(2), CORTA(3) }

data class Volumen(val nivel: Int, val maximo: Int, val silencio: Boolean)

/** App o entrada HDMI tal como la nombra la tele. */
data class Opcion(val id: String, val nombre: String)

/** Los avisos llegan desde los hilos de red. */
interface OyenteTv {
    /** La tele ya acepta órdenes. */
    fun listo(encendida: Boolean)
    fun modelo(nombre: String)
    fun volumen(v: Volumen)
    /** App que hay ahora en pantalla. [nombre] puede venir vacío. */
    fun appEnPantalla(paquete: String, nombre: String)
    /** Se perdió la conexión sin haber llamado a close(). */
    fun desconectada(error: IOException)

    // Solo VIDAA
    /** La tele muestra un PIN; hay que responder con [SesionVidaa.enviarCodigo]. */
    fun pideCodigo(anteriorIncorrecto: Boolean) = Unit
    fun apps(instaladas: List<Opcion>) = Unit
    fun entradas(lista: List<Opcion>) = Unit
}

/** Lo que el mando puede hacer con una tele, sea del sistema que sea. No bloquea. */
interface ControlTv : Closeable {
    /** Empieza a escuchar a la tele. */
    fun empezar()
    fun tecla(codigo: Int, pulsacion: Pulsacion = Pulsacion.CORTA)
    /** Escribe donde esté el cursor en la tele. Devuelve false si esta tele no sabe hacerlo. */
    fun texto(texto: String): Boolean
    /** Abre una app por su nombre de paquete o por el id que dio la tele. */
    fun abrirApp(id: String)
    /** Abre una película o un vídeo. Devuelve false si solo se ha podido abrir la app. */
    fun abrirEnlace(url: String): Boolean
    fun cambiarEntrada(id: String) = Unit
}
