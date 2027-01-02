package com.familia.juegos;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Ventana única que muestra los juegos guardados dentro de la app y enlaza los móviles de la red de casa. */
public class Principal extends Activity implements Movil.Oyente, Zona.Aviso, Azul.Aviso {
    private WebView web;
    private Servidor servidor;
    private boolean viva = true;
    private final Map<Integer, Movil> moviles = new HashMap<>();
    private int siguiente = 1;
    private Azul azul;                     // emisión por Bluetooth, si se ha pedido
    private String clave;
    private Zona zona;                     // señal WiFi propia, si se ha pedido

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xFF123F35);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Puente(), "Nativo"); // la ventana solo carga páginas de la propia app
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.atras ? atras() : false", r -> { if (!"true".equals(r)) finish(); });
    }

    @Override
    protected void onDestroy() {
        viva = false;
        if (azul != null) azul.cierra();
        if (zona != null) zona.cierra();
        if (servidor != null) servidor.cierra();
        web.destroy();
        super.onDestroy();
    }

    /** Lo que puede llamar la página. */
    private final class Puente {
        @JavascriptInterface public void wifi() { runOnUiThread(Principal.this::abreWifi); }
        @JavascriptInterface public void bt() { runOnUiThread(Principal.this::pideBt); }
        @JavascriptInterface public void zona() { runOnUiThread(Principal.this::pideZona); }
        @JavascriptInterface public void envia(String id, String m) {
            runOnUiThread(() -> {
                try { Movil x = moviles.get(Integer.parseInt(id)); if (x != null) x.envia(m); } catch (NumberFormatException e) { /* conexión desconocida */ }
            });
        }
    }

    private void evento(Object... kv) {
        JSONObject o = new JSONObject();
        try { for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); } catch (JSONException e) { return; }
        if (viva) web.evaluateJavascript("window.enlaceEvento && enlaceEvento(" + JSONObject.quote(o.toString()) + ")", null);
    }

    /** Cambia cada vez que se abre la app. */
    private String clave() {
        if (clave != null) return clave;
        String letras = "abcdefghjkmnpqrstuvwxyz23456789"; SecureRandom r = new SecureRandom(); StringBuilder k = new StringBuilder();
        for (int i = 0; i < 12; i++) k.append(letras.charAt(r.nextInt(letras.length())));
        return clave = k.toString();
    }

    private void arranca() throws IOException {
        if (servidor == null) servidor = new Servidor(n -> getAssets().open(n), clave(), this);
    }

    private JSONArray enlaces(List<String> direcciones) {
        JSONArray l = new JSONArray();
        for (String d : direcciones) l.put("http://" + d + ":" + servidor.puerto() + "/#" + servidor.clave);
        return l;
    }

    /** Enlace por la red a la que ya está conectada la tablet. */
    private void abreWifi() {
        try { arranca(); } catch (IOException e) { evento("t", "wifi", "l", new JSONArray()); return; }
        evento("t", "wifi", "l", enlaces(Servidor.direcciones()));
    }

    /* ---------- Bluetooth ---------- */
    /** La página del mando tiene que venir de una dirección https para que Chrome le deje usar el Bluetooth. */
    private static final String PAGINA = "https://zampatorious.github.io/remoto-directo/juegos/app/movil.html#bt.";

    private void pideBt() {
        if (!getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) { sinBluetooth("Esta tablet no tiene el Bluetooth que hace falta."); return; }
        if (Build.VERSION.SDK_INT >= 31 && checkSelfPermission(Manifest.permission.BLUETOOTH_ADVERTISE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT}, 2); return;
        }
        BluetoothAdapter b = ((BluetoothManager) getSystemService(BLUETOOTH_SERVICE)).getAdapter();
        if (b == null) { sinBluetooth("Esta tablet no tiene Bluetooth."); return; }
        if (!b.isEnabled()) { startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), 3); return; }
        if (azul != null) azul.cierra();
        azul = new Azul(this, clave(), this, this);
        try { azul.abre(); } catch (RuntimeException e) { sinBluetooth("El Bluetooth de la tablet no responde. Apágalo, enciéndelo y prueba otra vez."); }
    }
    @Override protected void onActivityResult(int codigo, int r, Intent i) {
        if (codigo == 3) { if (r == RESULT_OK) pideBt(); else sinBluetooth("Hace falta encender el Bluetooth de la tablet."); }
    }
    @Override public void emitiendo(String nombre) { runOnUiThread(() -> evento("t", "bt", "nombre", nombre, "url", PAGINA + clave())); }
    @Override public void sinBluetooth(String m) { runOnUiThread(() -> evento("t", "sinbt", "m", m)); }

    /* ---------- señal propia ---------- */
    private void pideZona() {
        if (Build.VERSION.SDK_INT < 26) { evento("t", "aviso", "m", "Esta versión de Android no deja crear la señal desde la app. Usad la WiFi de casa, o activa la zona WiFi en los ajustes de la tablet."); return; }
        String[] p = Build.VERSION.SDK_INT >= 33 ? new String[]{Manifest.permission.NEARBY_WIFI_DEVICES}
                : new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
        if (checkSelfPermission(p[0]) == PackageManager.PERMISSION_GRANTED) abreZona(); else requestPermissions(p, 1);
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permisos, int[] dados) {
        if (permisos.length == 0) return;
        if (codigo == 2) {
            for (int d : dados) if (d != PackageManager.PERMISSION_GRANTED) { sinBluetooth("Sin ese permiso la tablet no puede emitir por Bluetooth. Puedes darlo en Ajustes, Aplicaciones, Juegos en familia."); return; }
            pideBt(); return;
        }
        if (checkSelfPermission(permisos[0]) == PackageManager.PERMISSION_GRANTED) abreZona();
        else evento("t", "aviso", "m", "Sin ese permiso la tablet no puede crear la señal. Puedes darlo en Ajustes, Aplicaciones, Juegos en familia, o usar la WiFi de casa.");
    }

    private void abreZona() {
        try { arranca(); } catch (IOException e) { evento("t", "aviso", "m", "No se ha podido preparar el enlace."); return; }
        if (zona != null && zona.nombre != null) { anunciaZona(0); return; }
        final List<String> antes = Servidor.direcciones();
        if (zona != null) zona.cierra();
        zona = new Zona(this, antes, this);
        zona.abre();
    }

    @Override public void lista() { anunciaZona(12); }
    @Override public void falla(String motivo) { zona = null; evento("t", "sinzona", "m", motivo); }

    /** La dirección de la red nueva puede tardar unos segundos en aparecer. */
    private void anunciaZona(int intentos) {
        if (!viva || zona == null) return;
        List<String> todas = Servidor.direcciones(), nuevas = new ArrayList<>(todas);
        nuevas.removeAll(zona.antes);
        if (nuevas.isEmpty() && intentos > 0) { web.postDelayed(() -> anunciaZona(intentos - 1), 500); return; }
        evento("t", "zona", "ssid", zona.nombre, "clave", zona.contrasena, "l", enlaces(nuevas.isEmpty() ? todas : nuevas));
    }

    /* Avisos del servidor, que llegan desde otros hilos. */
    private Integer numero(Movil m) { for (Map.Entry<Integer, Movil> e : moviles.entrySet()) if (e.getValue() == m) return e.getKey(); return null; }
    @Override public void entra(Movil m) { runOnUiThread(() -> { int n = siguiente++; moviles.put(n, m); evento("t", "entra", "id", n); }); }
    @Override public void sale(Movil m) { runOnUiThread(() -> { Integer n = numero(m); if (n != null) { moviles.remove(n); evento("t", "sale", "id", n); } }); }
    @Override public void mensaje(Movil m, String t) { runOnUiThread(() -> { Integer n = numero(m); if (n != null) evento("t", "msg", "id", n, "m", t); }); }
}
