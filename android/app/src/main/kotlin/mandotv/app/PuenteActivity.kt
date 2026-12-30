package mandotv.app

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import kotlin.concurrent.thread

/** Pasos para el móvil que reparte el WiFi. */
class PuenteActivity : Activity() {
    private val ui = Handler(Looper.getMainLooper())
    private val refrescar = object : Runnable {
        override fun run() {
            pintar()
            ui.postDelayed(this, 1000)
        }
    }

    override fun onCreate(guardado: Bundle?) {
        super.onCreate(guardado)
        setContentView(R.layout.activity_puente)
        respetarBarras(findViewById(R.id.raiz))
        findViewById<View>(R.id.abrirAjustes).setOnClickListener { abrirPuntoDeAcceso() }
        findViewById<View>(R.id.crearWifi).setOnClickListener { alternarWifi() }
        findViewById<View>(R.id.comprobar).setOnClickListener { comprobar() }
        findViewById<View>(R.id.alternar).setOnClickListener { alternar() }
    }

    override fun onStart() {
        super.onStart()
        refrescar.run()
    }

    override fun onStop() {
        super.onStop()
        ui.removeCallbacks(refrescar)
    }

    private fun pintar() {
        val activo = PuenteService.activo
        findViewById<Button>(R.id.alternar).setText(
            when {
                PuenteService.wifi is PuenteService.Wifi.Encendida -> R.string.puente_parar_todo
                activo -> R.string.puente_parar
                else -> R.string.puente_empezar
            },
        )
        findViewById<TextView>(R.id.estadoPuente).setText(if (activo) R.string.puente_activo else R.string.puente_parado)
        val wifi = PuenteService.wifi
        findViewById<Button>(R.id.crearWifi)
            .setText(if (wifi is PuenteService.Wifi.Encendida) R.string.wifi_apagar else R.string.wifi_crear)
        findViewById<TextView>(R.id.datosWifi).text = when (wifi) {
            is PuenteService.Wifi.Encendida -> getString(R.string.wifi_datos, wifi.nombre, wifi.clave)
            PuenteService.Wifi.Encendiendo -> getString(R.string.wifi_encendiendo)
            PuenteService.Wifi.Error -> getString(R.string.wifi_error)
            PuenteService.Wifi.Apagada -> getString(R.string.wifi_ayuda)
        }
    }

    /** Android no deja que una app normal encienda el punto de acceso: se abre su pantalla. */
    private fun abrirPuntoDeAcceso() {
        try {
            startActivity(Intent().setClassName("com.android.settings", "com.android.settings.TetherSettings"))
        } catch (e: ActivityNotFoundException) {
            startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS))
        } catch (e: SecurityException) {
            startActivity(Intent(Settings.ACTION_WIRELESS_SETTINGS))
        }
    }

    private fun alternarWifi() {
        val servicio = Intent(this, PuenteService::class.java)
        if (PuenteService.wifi is PuenteService.Wifi.Encendida) {
            startService(servicio.setAction(PuenteService.QUITAR_WIFI))
            return
        }
        val permisos = if (Build.VERSION.SDK_INT >= 33) {
            arrayOf(Manifest.permission.NEARBY_WIFI_DEVICES, Manifest.permission.POST_NOTIFICATIONS)
        } else {
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        }
        if (checkSelfPermission(permisos[0]) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(permisos, PERMISO_WIFI)
        } else {
            startForegroundService(servicio.setAction(PuenteService.CREAR_WIFI))
        }
    }

    override fun onRequestPermissionsResult(peticion: Int, permisos: Array<String>, r: IntArray) {
        if (peticion != PERMISO_WIFI) return
        if (r.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            alternarWifi()
        } else {
            Toast.makeText(this, R.string.wifi_permiso, Toast.LENGTH_LONG).show()
        }
    }

    private fun comprobar() {
        val texto = findViewById<TextView>(R.id.resultado)
        val boton = findViewById<View>(R.id.comprobar)
        texto.setText(R.string.buscando)
        boton.isEnabled = false
        val app = applicationContext
        thread {
            val ip = PuenteService.buscarTv(app, vidaa = false) ?: PuenteService.buscarTv(app, vidaa = true)
            runOnUiThread {
                boton.isEnabled = true
                texto.text = if (ip != null) getString(R.string.tele_vista, ip) else getString(R.string.no_encontrada)
            }
        }
    }

    private fun alternar() {
        val servicio = Intent(this, PuenteService::class.java)
        if (PuenteService.activo) {
            stopService(servicio)
        } else {
            if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) {
                // Si dice que no, el puente funciona igual, solo que sin aviso visible.
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
            }
            startForegroundService(servicio)
        }
        ui.postDelayed({ pintar() }, 300)
    }

    private companion object { const val PERMISO_WIFI = 2 }
}
