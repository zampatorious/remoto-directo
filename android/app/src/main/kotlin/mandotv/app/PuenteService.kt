package mandotv.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import java.io.IOException
import mandotv.protocolo.Buscador
import mandotv.protocolo.Destino
import mandotv.protocolo.Puente

/** Mantiene el puente abierto aunque se apague la pantalla del móvil que reparte el WiFi. */
class PuenteService : Service() {
    private var puente: Puente? = null
    private var reserva: WifiManager.LocalOnlyHotspotReservation? = null

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == PARAR) {
            stopSelf()
            return START_NOT_STICKY
        }
        val aviso = notificacion()
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(1, aviso, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } else {
            startForeground(1, aviso)
        }
        if (puente == null) {
            try {
                puente = Puente(
                    buscarTv = { puerto -> buscarTv(this, vidaa = puerto == Destino.PUERTO_VIDAA) },
                    // Solo desde la red local, nunca desde los datos móviles.
                    aceptar = { it.localAddress in Buscador.direccionesLocales() },
                )
                activo = true
            } catch (e: IOException) {
                stopSelf()
            }
        }
        when (i?.action) {
            CREAR_WIFI -> crearWifi()
            QUITAR_WIFI -> quitarWifi()
        }
        return START_STICKY
    }

    override fun onDestroy() {
        activo = false
        quitarWifi()
        puente?.let { p -> Thread { p.close() }.start() }
        super.onDestroy()
    }

    /** WiFi propia sin internet. Android elige el nombre y la clave, y la apaga al cerrar la reserva. */
    private fun crearWifi() {
        if (wifi is Wifi.Encendida || wifi == Wifi.Encendiendo) return
        wifi = Wifi.Encendiendo
        val respuesta = object : WifiManager.LocalOnlyHotspotCallback() {
            override fun onStarted(r: WifiManager.LocalOnlyHotspotReservation) {
                if (!activo) { // se paró el servicio mientras arrancaba
                    r.close()
                    return
                }
                reserva = r
                wifi = datosDe(r)
            }

            override fun onStopped() {
                reserva = null
                wifi = Wifi.Apagada
            }

            override fun onFailed(motivo: Int) { wifi = Wifi.Error }
        }
        try {
            getSystemService(WifiManager::class.java)
                .startLocalOnlyHotspot(respuesta, Handler(Looper.getMainLooper()))
        } catch (e: SecurityException) { // sin permiso, o con la ubicación apagada en Android 12 o anterior
            wifi = Wifi.Error
        } catch (e: IllegalStateException) { // ya hay una en marcha
            wifi = Wifi.Error
        }
    }

    @Suppress("DEPRECATION") // Los datos se leen de forma distinta según la versión.
    private fun datosDe(r: WifiManager.LocalOnlyHotspotReservation): Wifi {
        val (nombre, clave) = if (Build.VERSION.SDK_INT >= 30) {
            r.softApConfiguration.let { it.ssid to it.passphrase }
        } else {
            r.wifiConfiguration.let { it?.SSID to it?.preSharedKey }
        }
        return Wifi.Encendida(nombre.orEmpty().trim('"'), clave.orEmpty().trim('"'))
    }

    private fun quitarWifi() {
        reserva?.close()
        reserva = null
        wifi = Wifi.Apagada
    }

    private fun notificacion(): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CANAL, getString(R.string.puente_titulo), NotificationManager.IMPORTANCE_LOW),
        )
        val abrir = PendingIntent.getActivity(
            this, 0, Intent(this, PuenteActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        val parar = PendingIntent.getService(
            this, 1, Intent(this, PuenteService::class.java).setAction(PARAR), PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, CANAL)
            .setSmallIcon(R.drawable.ic_tv)
            .setContentTitle(getString(R.string.puente_activo))
            .setContentIntent(abrir)
            .addAction(Notification.Action.Builder(null, getString(R.string.puente_parar), parar).build())
            .setOngoing(true)
            .build()
    }

    sealed interface Wifi {
        data object Apagada : Wifi
        data object Encendiendo : Wifi
        data object Error : Wifi
        data class Encendida(val nombre: String, val clave: String) : Wifi
    }

    companion object {
        const val PARAR = "parar"
        const val CREAR_WIFI = "crear_wifi"
        const val QUITAR_WIFI = "quitar_wifi"

        @Volatile var wifi: Wifi = Wifi.Apagada
            private set
        private const val CANAL = "puente"

        @Volatile var activo = false
            private set

        /** La última tele usada desde este móvil si responde; si no, la primera que aparezca. */
        fun buscarTv(c: Context, vidaa: Boolean): String? {
            val red = Red(c)
            val puerto = if (vidaa) Destino.PUERTO_VIDAA else Destino.PUERTO_MANDO
            val ultima = Datos(c).ultima?.takeIf { !it.porPuente && it.vidaa == vidaa }?.host
            if (ultima != null && Buscador.responde(ultima, puerto, red::crearSocket)) return ultima
            return Buscador.buscar(puerto, crearSocket = red::crearSocket).firstOrNull()
        }
    }
}
