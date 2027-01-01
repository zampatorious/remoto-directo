package com.familia.juegos;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Mensajes de texto sobre Bluetooth de bajo consumo, que solo lleva trozos pequeños: un mensaje por línea.
 * La primera línea del móvil debe traer la clave del código QR. No depende de Android para poder probarlo.
 */
abstract class Tubo implements Movil {
    private static final int MAX_LINEA = 64 * 1024;
    private final String clave;
    private final Oyente oyente;
    private final ByteArrayOutputStream entra = new ByteArrayOutputStream();
    private byte[] cola = new byte[0];
    private boolean ocupado, dentro, cerrado;
    private int trozo = 20; // lo que cabe seguro; crece cuando el móvil negocia más

    Tubo(String clave, Oyente oyente) { this.clave = clave; this.oyente = oyente; }

    /** Manda un trozo. Si devuelve false hay que llamar luego a enviado() para reintentarlo. */
    protected abstract boolean emite(byte[] b);

    synchronized void cabe(int bytes) { trozo = Math.max(20, Math.min(512, bytes)); }
    @Override public synchronized void envia(String m) {
        byte[] b = (m + "\n").getBytes(StandardCharsets.UTF_8); int n = cola.length;
        cola = Arrays.copyOf(cola, n + b.length); System.arraycopy(b, 0, cola, n, b.length); bombea();
    }
    /** El trozo anterior ya ha salido. */
    synchronized void enviado() { ocupado = false; bombea(); }
    private void bombea() {
        if (ocupado || cerrado || cola.length == 0) return;
        ocupado = true; int n = Math.min(trozo, cola.length);
        if (emite(Arrays.copyOf(cola, n))) cola = Arrays.copyOfRange(cola, n, cola.length);
    }
    void recibe(byte[] b) {
        for (byte x : b) {
            if (cerrado) return;
            if (x != '\n') { entra.write(x); if (entra.size() > MAX_LINEA) { cierra(); return; } continue; }
            String l = new String(entra.toByteArray(), StandardCharsets.UTF_8); entra.reset();
            if (dentro) oyente.mensaje(this, l);
            else if (l.equals("clave:" + clave)) { dentro = true; oyente.entra(this); }
            else cierra();
        }
    }
    void cortado() { if (cerrado) return; cerrado = true; if (dentro) oyente.sale(this); }
}
