package com.familia.juegos;

import android.annotation.SuppressLint;
import android.annotation.TargetApi;
import android.content.Context;
import android.net.wifi.SoftApConfiguration;
import android.net.wifi.WifiConfiguration;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

import java.util.List;

/** Señal WiFi propia de la tablet, sin internet, que dura mientras la app está abierta. */
@TargetApi(26)
@SuppressLint("MissingPermission") // Principal pide el permiso antes
final class Zona {
    interface Aviso { void lista(); void falla(String motivo); }

    final List<String> antes;   // direcciones que ya había, para reconocer la nueva
    String nombre, contrasena;
    private final Context contexto;
    private final Aviso aviso;
    private WifiManager.LocalOnlyHotspotReservation reserva;
    private boolean cerrada;

    Zona(Context contexto, List<String> antes, Aviso aviso) { this.contexto = contexto; this.antes = antes; this.aviso = aviso; }

    void abre() {
        WifiManager w = (WifiManager) contexto.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (w == null) { aviso.falla("Este aparato no tiene WiFi."); return; }
        try { w.startLocalOnlyHotspot(new Respuesta(), new Handler(Looper.getMainLooper())); }
        catch (SecurityException e) { aviso.falla(Build.VERSION.SDK_INT < 33 ? "Enciende la ubicación de la tablet y prueba otra vez: Android la exige para crear la señal." : "Android no ha dejado crear la señal. Usad la WiFi de casa."); }
        catch (RuntimeException e) { aviso.falla("La señal ya se estaba creando. Espera un momento y prueba otra vez."); }
    }

    void cierra() { cerrada = true; if (reserva != null) { reserva.close(); reserva = null; } }

    private final class Respuesta extends WifiManager.LocalOnlyHotspotCallback {
        @Override public void onStarted(WifiManager.LocalOnlyHotspotReservation r) {
            if (cerrada) { r.close(); return; }
            reserva = r;
            if (Build.VERSION.SDK_INT >= 30) { SoftApConfiguration c = r.getSoftApConfiguration(); nombre = c.getSsid(); contrasena = c.getPassphrase(); }
            else { WifiConfiguration c = r.getWifiConfiguration(); if (c != null) { nombre = c.SSID; contrasena = c.preSharedKey; } }
            if (nombre == null || contrasena == null) { cierra(); aviso.falla("La tablet no ha dado los datos de la señal. Usad la WiFi de casa."); return; }
            aviso.lista();
        }
        @Override public void onStopped() { reserva = null; if (!cerrada) { nombre = null; aviso.falla("La señal se ha apagado. Puedes crearla otra vez."); } }
        @Override public void onFailed(int motivo) {
            aviso.falla(motivo == ERROR_INCOMPATIBLE_MODE ? "Apaga la zona WiFi en los ajustes de la tablet y prueba otra vez."
                    : motivo == ERROR_TETHERING_DISALLOWED ? "Esta tablet tiene prohibido crear señales WiFi. Usad la WiFi de casa."
                    : "No se ha podido crear la señal. Prueba otra vez o usad la WiFi de casa.");
        }
    }
}
