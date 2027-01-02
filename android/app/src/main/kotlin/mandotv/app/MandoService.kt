package mandotv.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * Mantiene viva la conexión con la tele cuando el móvil cambia a otra app.
 *
 * No hace trabajo propio: existe para que Android trate el proceso como de primer plano y
 * no lo congele ni lo mate, que es lo que cortaba la conexión al salir de la app. La sesión
 * sigue en [MandoActivity]; este servicio solo evita que el sistema la pare.
 */
class MandoService : Service() {
    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == PARAR) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(2, notificacion(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } else {
            startForeground(2, notificacion())
        }
        return START_NOT_STICKY
    }

    private fun notificacion(): Notification {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CANAL, getString(R.string.conexion_titulo), NotificationManager.IMPORTANCE_LOW),
        )
        val abrir = PendingIntent.getActivity(
            this, 0, Intent(this, MandoActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        val desconectar = PendingIntent.getActivity(
            this, 2,
            Intent(this, MandoActivity::class.java)
                .setAction(Intent.ACTION_MAIN)
                .putExtra(CERRAR, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, CANAL)
            .setSmallIcon(R.drawable.ic_tv)
            .setContentTitle(getString(R.string.conexion_activa))
            .setContentText(getString(R.string.conexion_texto))
            .setContentIntent(abrir)
            .addAction(Notification.Action.Builder(null, getString(R.string.desconectar), desconectar).build())
            .setOngoing(true)
            .build()
    }

    companion object {
        const val PARAR = "parar"
        const val CERRAR = "cerrar"
        private const val CANAL = "conexion"
    }
}
