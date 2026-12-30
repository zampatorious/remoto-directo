package mandotv.protocolo

import java.io.Closeable
import java.io.IOException
import java.net.SocketTimeoutException
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/** Códigos de tecla de Android que entiende la tele. */
object Tecla {
    const val INICIO = 3
    const val ATRAS = 4
    const val NUMERO_0 = 7
    const val ARRIBA = 19
    const val ABAJO = 20
    const val IZQUIERDA = 21
    const val DERECHA = 22
    const val OK = 23
    const val SUBIR_VOLUMEN = 24
    const val BAJAR_VOLUMEN = 25
    const val ENCENDIDO = 26
    const val BORRAR = 67
    const val INTRO = 66
    const val PLAY_PAUSA = 85
    const val REBOBINAR = 89
    const val AVANZAR = 90
    const val SILENCIO = 164
    const val SUBIR_CANAL = 166
    const val BAJAR_CANAL = 167
    const val AJUSTES = 176
    const val ENTRADA = 178
}

enum class Pulsacion(internal val valor: Int) { MANTENER(1), SOLTAR(2), CORTA(3) }

data class Volumen(val nivel: Int, val maximo: Int, val silencio: Boolean)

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
}

/**
 * Conexión abierta con la tele. El constructor bloquea mientras conecta y lanza
 * [HaceFaltaEmparejar] si la tele no está en [huellasConocidas] o nos rechaza.
 * Con [recienEmparejada] se acepta la tele tal cual, para guardar su [huellaTv].
 * Las órdenes se envían desde un hilo propio: se pueden llamar desde la interfaz.
 */
class SesionTv(
    identidad: Identidad,
    destino: Destino,
    huellasConocidas: Set<String>,
    private val oyente: OyenteTv,
    recienEmparejada: Boolean = false,
    crearSocket: CreadorSocket = { java.net.Socket() },
) : Closeable {
    private val conexion: ConexionTls
    private val envios = Executors.newSingleThreadExecutor { Thread(it, "tv-envio").apply { isDaemon = true } }

    @Volatile private var cerrada = false
    @Volatile private var lista = false
    @Volatile private var contadorIme = 0
    @Volatile private var contadorCampo = 0
    private var funciones = FUNCIONES

    val huellaTv: String

    init {
        conexion = try {
            ConexionTls(identidad, destino.host, destino.puertoMando, crearSocket)
        } catch (e: Rechazado) {
            throw HaceFaltaEmparejar()
        }
        huellaTv = conexion.huellaTv
        if (!recienEmparejada && huellaTv !in huellasConocidas) {
            conexion.close()
            throw HaceFaltaEmparejar()
        }
        // La tele manda un latido cada 5 s; 16 s sin nada es que se ha ido.
        conexion.esperaLectura(16_000)
    }

    /** Empieza a escuchar a la tele. */
    fun empezar() {
        Thread({ escuchar() }, "tv-lectura").apply { isDaemon = true }.start()
    }

    fun tecla(codigo: Int, pulsacion: Pulsacion = Pulsacion.CORTA) =
        enviar { mensaje(10) { entero(1, codigo); entero(2, pulsacion.valor) } }

    /** Escribe en el cuadro de texto que tenga el foco en la tele. */
    fun texto(texto: String) {
        if (texto.isEmpty()) return
        enviar {
            mensaje(21) {
                entero(1, contadorIme)
                entero(2, contadorCampo)
                mensaje(3) {
                    entero(1, 1)
                    mensaje(2) { entero(1, texto.length); entero(2, texto.length); texto(3, texto) }
                }
            }
        }
    }

    /** Abre una app por su nombre de paquete. */
    fun abrirApp(paquete: String) = abrirEnlace("market://launch?id=$paquete")

    /** Abre un enlace (una película, un vídeo) en la app de la tele que lo entienda. */
    fun abrirEnlace(url: String) = enviar { mensaje(90) { texto(1, url) } }

    override fun close() {
        cerrada = true
        envios.shutdown()
        // Cerrar un socket TLS puede escribir en la red: fuera del hilo de interfaz.
        Thread { conexion.close() }.start()
    }

    private fun enviar(contenido: Escritor.() -> Unit) {
        val datos = Escritor().apply(contenido).aBytes()
        try {
            envios.execute {
                try {
                    conexion.enviar(datos)
                } catch (e: IOException) {
                    conexion.close() // el hilo de lectura avisa
                }
            }
        } catch (_: RejectedExecutionException) {
            // Pulsación justo al cerrar.
        }
    }

    private fun escuchar() {
        val error = try {
            while (true) atender(conexion.recibir())
            @Suppress("UNREACHABLE_CODE") null
        } catch (e: IOException) {
            e
        }
        conexion.close()
        envios.shutdown()
        if (cerrada) return
        // Con TLS 1.3 el rechazo del certificado no llega hasta la primera lectura.
        oyente.desconectada(if (!lista && error !is SocketTimeoutException) HaceFaltaEmparejar() else error!!)
    }

    private fun atender(m: Lectura) {
        m.mensaje(1)?.let { conf ->
            funciones = FUNCIONES and conf.entero(1)
            conf.mensaje(2)?.let { oyente.modelo("${it.texto(2)} ${it.texto(1)}".trim()) }
            enviar {
                mensaje(1) {
                    entero(1, funciones)
                    mensaje(2) {
                        entero(3, 1); texto(4, "1"); texto(5, "atvremote"); texto(6, "1.0.0")
                    }
                }
            }
        }
        if (m.tiene(2)) enviar { mensaje(2) { entero(1, funciones) } }
        m.mensaje(8)?.let { ping -> enviar { mensaje(9) { entero(1, ping.entero(1)) } } }
        m.mensaje(20)?.let {
            contadorIme = it.mensaje(1)?.entero(1) ?: 0
            contadorCampo = it.mensaje(2)?.entero(1) ?: 0
            it.mensaje(1)?.let { app ->
                val paquete = app.texto(12)
                if (paquete.isNotEmpty()) oyente.appEnPantalla(paquete, app.texto(10))
            }
        }
        m.mensaje(21)?.let {
            if (contadorIme == 0) contadorIme = it.entero(1)
            if (contadorCampo == 0) contadorCampo = it.entero(2)
        }
        m.mensaje(22)?.mensaje(2)?.let { contadorCampo = it.entero(1) }
        m.mensaje(40)?.let { lista = true; oyente.listo(it.entero(1) != 0) }
        m.mensaje(50)?.let { oyente.volumen(Volumen(it.entero(7), it.entero(6), it.entero(8) != 0)) }
    }

    private companion object {
        // latido, teclas, texto, encendido, volumen y abrir apps
        const val FUNCIONES = 1 or 2 or 4 or 32 or 64 or 512
    }
}
