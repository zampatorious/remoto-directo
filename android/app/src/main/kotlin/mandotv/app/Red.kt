package mandotv.app

import android.content.Context
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import java.io.IOException
import java.net.Inet4Address
import java.net.InetAddress
import java.net.Socket

/** Elige por qué red salir hacia la tele. */
class Red(contexto: Context) {
    private val cm = contexto.getSystemService(ConnectivityManager::class.java)

    @Suppress("DEPRECATION") // Lo que queremos es la lista de ahora mismo, sin suscribirnos.
    private fun redesWifi(): List<Pair<Network, LinkProperties>> = cm.allNetworks.mapNotNull { red ->
        val c = cm.getNetworkCapabilities(red) ?: return@mapNotNull null
        val local = c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
            c.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
        if (!local || c.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) return@mapNotNull null
        cm.getLinkProperties(red)?.let { red to it }
    }

    /**
     * Si el WiFi no tiene internet, Android manda el tráfico por los datos móviles y
     * la tele no aparece; por eso el socket se ata a la red WiFi en la que está.
     * En el móvil que reparte el WiFi no hay tal red y vale un socket normal.
     */
    fun crearSocket(host: String): Socket {
        val destino = InetAddress.getByName(host)
        val red = redesWifi().firstOrNull { (_, lp) ->
            lp.routes.any { !it.isDefaultRoute && it.matches(destino) }
        }?.first
        val socket = Socket()
        try {
            red?.bindSocket(socket)
        } catch (e: IOException) {
            socket.close()
            throw e
        }
        return socket
    }

    /** El router o el móvil que nos da WiFi: ahí puede haber un puente. */
    fun puertasDeEnlace(): List<String> = redesWifi().flatMap { (_, lp) ->
        lp.routes.filter { it.isDefaultRoute }.mapNotNull { (it.gateway as? Inet4Address)?.hostAddress }
    }.filter { it != "0.0.0.0" }.distinct()
}
