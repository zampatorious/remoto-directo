package mandotv.protocolo

import java.io.Closeable
import java.io.IOException
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * Corre en el móvil que reparte el WiFi. Muchos puntos de acceso no dejan que los
 * aparatos conectados se vean entre sí, pero todos ven al móvil; así que este
 * recibe al mando y lo pasa a la tele.
 *
 * Solo copia bytes: el cifrado y el emparejamiento son entre el mando y la tele,
 * de modo que un aparato sin emparejar no puede controlar nada a través de él.
 *
 * @param buscarTv devuelve la IP de la tele que atiende ese puerto, o null; se llama la primera vez y si cambia de IP.
 * @param aceptar decide si se atiende una conexión según la dirección local por la que entra.
 */
class Puente(
    private val buscarTv: (puerto: Int) -> String?,
    private val aceptar: (Socket) -> Boolean = { true },
    puertos: Map<Int, Int> = mapOf(
        Destino.PUENTE_MANDO to Destino.PUERTO_MANDO,
        Destino.PUENTE_EMPAREJAR to Destino.PUERTO_EMPAREJAR,
        Destino.PUENTE_VIDAA to Destino.PUERTO_VIDAA,
    ),
) : Closeable {
    private val hilos = Executors.newCachedThreadPool { Thread(it, "puente").apply { isDaemon = true } }
    private val abiertos: MutableSet<Closeable> = Collections.synchronizedSet(HashSet())
    @Volatile private var cerrado = false
    private val teles = ConcurrentHashMap<Int, String>()

    init {
        try {
            for ((escucha, destino) in puertos) {
                val servidor = ServerSocket()
                abiertos += servidor
                servidor.reuseAddress = true
                servidor.bind(InetSocketAddress(escucha))
                hilos.execute { atender(servidor, destino) }
            }
        } catch (e: IOException) {
            close()
            throw e
        }
    }

    private fun atender(servidor: ServerSocket, puertoTv: Int) {
        while (!cerrado) {
            val mando = try {
                servidor.accept()
            } catch (e: IOException) {
                return
            }
            if (!aceptar(mando)) {
                cerrar(mando)
                continue
            }
            runCatching { hilos.execute { unir(mando, puertoTv) } }.onFailure { cerrar(mando) }
        }
    }

    private fun unir(mando: Socket, puertoTv: Int) {
        abiertos += mando
        val tele = conectarTv(puertoTv)
        if (tele == null) {
            cerrar(mando)
            return
        }
        abiertos += tele
        if (cerrado) {
            cerrar(mando, tele)
            return
        }
        runCatching {
            mando.tcpNoDelay = true
            tele.tcpNoDelay = true
            hilos.execute { copiar(mando, tele) }
            copiar(tele, mando)
        }.onFailure { cerrar(mando, tele) }
    }

    private fun conectarTv(puerto: Int): Socket? {
        teles[puerto]?.let { conocida -> abrir(conocida, puerto)?.let { return it } }
        val nueva = synchronized(this) { buscarTv(puerto) } ?: return null
        teles[puerto] = nueva
        return abrir(nueva, puerto)
    }

    private fun abrir(host: String, puerto: Int): Socket? {
        val s = Socket()
        return try {
            s.connect(InetSocketAddress(host, puerto), 2000)
            s
        } catch (e: IOException) {
            runCatching { s.close() }
            null
        }
    }

    private fun copiar(de: Socket, a: Socket) {
        try {
            val bufer = ByteArray(8192)
            val entrada = de.getInputStream()
            val salida = a.getOutputStream()
            while (true) {
                val n = entrada.read(bufer)
                if (n < 0) break
                salida.write(bufer, 0, n)
            }
        } catch (_: IOException) {
            // Un extremo se fue; se cierran los dos.
        } finally {
            cerrar(de, a)
        }
    }

    private fun cerrar(vararg sockets: Closeable) = sockets.forEach {
        runCatching { it.close() }
        abiertos -= it
    }

    override fun close() {
        cerrado = true
        synchronized(abiertos) { abiertos.toList() }.forEach { cerrar(it) }
        hilos.shutdownNow()
    }
}
