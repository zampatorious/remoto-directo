package com.familia.juegos;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothGattServerCallback;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** La tablet se anuncia por Bluetooth, como unos auriculares, y los móviles se conectan desde Chrome. */
@SuppressLint("MissingPermission") // Principal pide los permisos antes de llegar aquí
@SuppressWarnings("deprecation")   // las llamadas nuevas solo existen desde Android 13
final class Azul extends BluetoothGattServerCallback {
    interface Aviso { void emitiendo(String nombre); void sinBluetooth(String motivo); }

    // Los mismos que en movil.js.
    static final UUID SERVICIO = UUID.fromString("6f0c1b52-8a3e-4d1b-9c57-2e7a4b90d3a1"), BAJA = UUID.fromString("6f0c1b53-8a3e-4d1b-9c57-2e7a4b90d3a1"),
            SUBE = UUID.fromString("6f0c1b54-8a3e-4d1b-9c57-2e7a4b90d3a1"), AVISOS = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    private final Context ctx;
    private final String clave;
    private final Movil.Oyente oyente;
    private final Aviso aviso;
    private final BluetoothAdapter radio;
    private final Map<String, Aparato> aparatos = new ConcurrentHashMap<>();
    private final Handler luego = new Handler(Looper.getMainLooper());
    private BluetoothGattServer servidor;
    private BluetoothGattCharacteristic baja;
    private BluetoothLeAdvertiser emisora;
    private boolean conNombre = true;

    Azul(Context ctx, String clave, Movil.Oyente oyente, Aviso aviso) {
        this.ctx = ctx; this.clave = clave; this.oyente = oyente; this.aviso = aviso;
        radio = ((BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE)).getAdapter();
    }

    /** Un móvil conectado. */
    private final class Aparato extends Tubo {
        final BluetoothDevice d;
        Aparato(BluetoothDevice d) { super(clave, oyente); this.d = d; }
        @Override protected boolean emite(byte[] b) {
            boolean ok = false;
            synchronized (baja) { try { baja.setValue(b); ok = servidor.notifyCharacteristicChanged(d, baja, false); } catch (RuntimeException e) { /* se reintenta */ } }
            if (!ok) luego.postDelayed(this::enviado, 60);
            return ok;
        }
        @Override public void cierra() { aparatos.remove(d.getAddress()); cortado(); try { servidor.cancelConnection(d); } catch (RuntimeException e) { /* ya no está */ } }
    }

    void abre() {
        emisora = radio.getBluetoothLeAdvertiser();
        servidor = emisora == null ? null : ((BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE)).openGattServer(ctx, this);
        if (servidor == null) { aviso.sinBluetooth("Esta tablet no puede emitir por Bluetooth."); return; }
        baja = new BluetoothGattCharacteristic(BAJA, BluetoothGattCharacteristic.PROPERTY_NOTIFY, BluetoothGattCharacteristic.PERMISSION_READ);
        baja.addDescriptor(new BluetoothGattDescriptor(AVISOS, BluetoothGattDescriptor.PERMISSION_READ | BluetoothGattDescriptor.PERMISSION_WRITE));
        BluetoothGattService s = new BluetoothGattService(SERVICIO, BluetoothGattService.SERVICE_TYPE_PRIMARY);
        s.addCharacteristic(baja);
        s.addCharacteristic(new BluetoothGattCharacteristic(SUBE, BluetoothGattCharacteristic.PROPERTY_WRITE, BluetoothGattCharacteristic.PERMISSION_WRITE));
        if (!servidor.addService(s)) aviso.sinBluetooth("El Bluetooth de la tablet no responde. Apágalo, enciéndelo y prueba otra vez.");
    }

    void cierra() {
        try { if (emisora != null) emisora.stopAdvertising(anuncio); } catch (RuntimeException e) { /* Bluetooth apagado */ }
        for (Aparato a : aparatos.values()) a.cierra();
        try { if (servidor != null) servidor.close(); } catch (RuntimeException e) { /* Bluetooth apagado */ }
    }

    private void anuncia() {
        AdvertiseSettings como = new AdvertiseSettings.Builder().setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH).setConnectable(true).setTimeout(0).build();
        emisora.startAdvertising(como, new AdvertiseData.Builder().addServiceUuid(new ParcelUuid(SERVICIO)).build(),
                new AdvertiseData.Builder().setIncludeDeviceName(conNombre).build(), anuncio);
    }

    private final AdvertiseCallback anuncio = new AdvertiseCallback() {
        @Override public void onStartSuccess(AdvertiseSettings s) { String n = radio.getName(); aviso.emitiendo(n == null ? "" : n); }
        @Override public void onStartFailure(int e) {
            if (e == ADVERTISE_FAILED_DATA_TOO_LARGE && conNombre) { conNombre = false; anuncia(); return; } // nombre demasiado largo
            if (e == ADVERTISE_FAILED_ALREADY_STARTED) { onStartSuccess(null); return; }
            aviso.sinBluetooth("La tablet no ha podido emitir por Bluetooth (código " + e + "). Apaga y enciende el Bluetooth y prueba otra vez.");
        }
    };

    /* ---------- lo que piden los móviles; llega desde otros hilos ---------- */
    @Override public void onServiceAdded(int estado, BluetoothGattService s) {
        if (estado == BluetoothGatt.GATT_SUCCESS) anuncia(); else aviso.sinBluetooth("El Bluetooth de la tablet no responde. Apágalo, enciéndelo y prueba otra vez.");
    }
    @Override public void onConnectionStateChange(BluetoothDevice d, int estado, int nuevo) {
        if (nuevo == BluetoothProfile.STATE_CONNECTED) { Aparato viejo = aparatos.put(d.getAddress(), new Aparato(d)); if (viejo != null) viejo.cortado(); }
        else if (nuevo == BluetoothProfile.STATE_DISCONNECTED) { Aparato a = aparatos.remove(d.getAddress()); if (a != null) a.cortado(); }
    }
    private Aparato de(BluetoothDevice d) { return aparatos.get(d.getAddress()); }
    @Override public void onMtuChanged(BluetoothDevice d, int mtu) { Aparato a = de(d); if (a != null) a.cabe(mtu - 3); }
    @Override public void onNotificationSent(BluetoothDevice d, int estado) { Aparato a = de(d); if (a != null) a.enviado(); }
    @Override public void onCharacteristicWriteRequest(BluetoothDevice d, int id, BluetoothGattCharacteristic c, boolean aPlazos, boolean contesta, int desde, byte[] v) {
        boolean ok = SUBE.equals(c.getUuid()) && !aPlazos && desde == 0;
        if (contesta) servidor.sendResponse(d, id, ok ? BluetoothGatt.GATT_SUCCESS : BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED, desde, null);
        Aparato a = de(d); if (ok && a != null && v != null) a.recibe(v);
    }
    @Override public void onCharacteristicReadRequest(BluetoothDevice d, int id, int desde, BluetoothGattCharacteristic c) { servidor.sendResponse(d, id, BluetoothGatt.GATT_READ_NOT_PERMITTED, 0, null); }
    @Override public void onDescriptorReadRequest(BluetoothDevice d, int id, int desde, BluetoothGattDescriptor x) { servidor.sendResponse(d, id, BluetoothGatt.GATT_SUCCESS, desde, desde > 0 ? new byte[0] : BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE); }
    @Override public void onDescriptorWriteRequest(BluetoothDevice d, int id, BluetoothGattDescriptor x, boolean aPlazos, boolean contesta, int desde, byte[] v) { if (contesta) servidor.sendResponse(d, id, BluetoothGatt.GATT_SUCCESS, desde, null); }
}
