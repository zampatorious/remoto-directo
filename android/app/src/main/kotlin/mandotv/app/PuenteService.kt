package mandotv.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import java.io.IOException
import mandotv.protocolo.Buscador
import mandotv.protocolo.Destino
import mandotv.protocolo.Puente

/** Mantiene el puente abierto aunque se apague la pantalla del móvil que reparte el WiFi. */
class PuenteService : Service() {
    private var puente: Puente? = null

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
                    buscarTv = { buscarTv(this) },
                    // Solo desde la red local, nunca desde los datos móviles.
                    aceptar = { it.localAddress in Buscador.direccionesLocales() },
                )
                activo = true
            } catch (e: IOException) {
                stopSelf()
            }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        activo = false
        puente?.let { p -> Thread { p.close() }.start() }
        super.onDestroy()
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

    companion object {
        const val PARAR = "parar"
        private const val CANAL = "puente"

        @Volatile var activo = false
            private set

        /** La última tele usada desde este móvil si responde; si no, la primera que aparezca. */
        fun buscarTv(c: Context): String? {
            val red = Red(c)
            val ultima = Datos(c).ultima?.takeIf { !it.porPuente }?.host
            if (ultima != null && Buscador.responde(ultima, Destino.PUERTO_MANDO, red::crearSocket)) return ultima
            return Buscador.buscar(crearSocket = red::crearSocket).firstOrNull()
        }
    }
}
