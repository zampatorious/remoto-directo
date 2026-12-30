package mandotv.protocolo

import java.io.IOException
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.util.concurrent.Callable
import java.util.concurrent.Executors

/** Busca teles probando el puerto del mando en la red WiFi. */
object Buscador {
    /** Puerto de control de las teles VIDAA, que hablan otro protocolo. */
    const val PUERTO_VIDAA = 36669

    private val NO_SON_WIFI = listOf("rmnet", "ccmni", "pdp", "ppp", "tun", "v4-", "dummy", "clat")

    /** Direcciones IPv4 propias en redes locales (WiFi o punto de acceso), sin datos móviles ni VPN. */
    fun direccionesLocales(): List<Inet4Address> = try {
        NetworkInterface.getNetworkInterfaces().toList()
            .filter { i -> i.isUp && !i.isLoopback && NO_SON_WIFI.none { i.name.startsWith(it) } }
            .flatMap { it.inetAddresses.toList() }
            .filterIsInstance<Inet4Address>()
            .filter { it.isSiteLocalAddress }
    } catch (e: IOException) {
        emptyList()
    }

    /** Hosts de los /24 de [locales] que aceptan conexiones en [puerto]. */
    fun buscar(
        puerto: Int = Destino.PUERTO_MANDO,
        locales: List<Inet4Address> = direccionesLocales(),
        crearSocket: CreadorSocket = { java.net.Socket() },
    ): List<String> {
        val propias = locales.map { it.hostAddress }.toSet()
        val candidatos = locales
            .map { it.hostAddress!!.substringBeforeLast('.') }.distinct()
            .flatMap { red -> (1..254).map { "$red.$it" } }
            .filter { it !in propias }
        if (candidatos.isEmpty()) return emptyList()
        val hilos = Executors.newFixedThreadPool(64)
        try {
            return hilos
                .invokeAll(candidatos.map { h -> Callable { h.takeIf { responde(h, puerto, crearSocket) } } })
                .mapNotNull { it.get() }
        } finally {
            hilos.shutdownNow()
        }
    }

    fun responde(host: String, puerto: Int, crearSocket: CreadorSocket, esperaMs: Int = 800): Boolean = try {
        crearSocket(host).use { it.connect(InetSocketAddress(host, puerto), esperaMs) }
        true
    } catch (e: IOException) {
        false
    }
}
