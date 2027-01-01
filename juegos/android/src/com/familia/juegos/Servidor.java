package com.familia.juegos;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * Servidor web mínimo para la red de casa. Sirve la página del mando y pasa mensajes:
 * GET /ev abre el canal de bajada (server-sent events) y POST /di sube un mensaje.
 * Ambos exigen la clave que va en el código QR.
 */
final class Servidor {
    interface Recursos { InputStream abre(String nombre) throws IOException; }

    private static final List<String> FICHEROS = Arrays.asList("movil.html", "movil.js", "motor.js", "enlace.js", "style.css", "baraja.webp",
            "fonts/lilita-one-latin-400-normal.woff2", "fonts/nunito-latin-wght-normal.woff2", "fonts/simbolos.woff2");
    private static final int MAX_MOVILES = 24;

    final String clave;
    private final Recursos recursos;
    private final Movil.Oyente oyente;
    private final ServerSocket puerta;
    private final ExecutorService hilos = Executors.newCachedThreadPool();
    private final Map<String, Canal> canales = new ConcurrentHashMap<>();

    Servidor(Recursos recursos, String clave, Movil.Oyente oyente) throws IOException {
        this.recursos = recursos; this.clave = clave; this.oyente = oyente;
        ServerSocket s = null;
        for (int p = 8080; p < 8090 && s == null; p++) try { s = new ServerSocket(p); } catch (IOException ocupado) { /* siguiente */ }
        puerta = s != null ? s : new ServerSocket(0);
        hilos.execute(() -> {
            while (!puerta.isClosed()) try { Socket c = puerta.accept(); hilos.execute(() -> atiende(c)); } catch (Exception fin) { /* puerta cerrada */ }
        });
    }

    int puerto() { return puerta.getLocalPort(); }

    private static boolean esBluetooth(NetworkInterface n) { return n.getName().startsWith("bt-") || n.getName().startsWith("bnep"); }

    /** Direcciones de la red que la tablet comparte por Bluetooth. */
    static List<String> bluetooth() {
        List<String> l = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) if (n.isUp() && esBluetooth(n))
                for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address) l.add(a.getHostAddress());
        } catch (IOException e) { /* sin red */ }
        return l;
    }

    /** Direcciones de la red local; primero la WiFi y la zona WiFi propia. */
    static List<String> direcciones() {
        List<String> buenas = new ArrayList<>(), otras = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback() || esBluetooth(n)) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    String i = n.getName();
                    if (i.contains("wlan") || i.startsWith("ap") || i.startsWith("eth")) buenas.add(a.getHostAddress());
                    else if (!i.startsWith("rmnet") && !i.startsWith("tun") && !i.startsWith("ccmni")) otras.add(a.getHostAddress());
                }
            }
        } catch (IOException e) { /* sin red */ }
        buenas.addAll(otras);
        return buenas;
    }

    void cierra() {
        try { puerta.close(); } catch (IOException e) { /* ya cerrada */ }
        for (Canal c : canales.values()) c.cierra();
        hilos.shutdownNow();
    }

    private void atiende(Socket s) {
        try (Socket c = s) {
            c.setSoTimeout(15000); c.setTcpNoDelay(true);
            InputStream in = c.getInputStream(); OutputStream out = c.getOutputStream();
            String[] peticion = linea(in).split(" ");
            if (peticion.length < 2) return;
            int largo = 0;
            for (int i = 0; ; i++) {
                String h = linea(in);
                if (h.isEmpty()) break;
                if (i > 60) return;
                if (h.toLowerCase().startsWith("content-length:")) largo = Integer.parseInt(h.substring(15).trim());
            }
            int q = peticion[1].indexOf('?');
            String ruta = q < 0 ? peticion[1] : peticion[1].substring(0, q);
            Map<String, String> p = new HashMap<>();
            if (q >= 0) for (String par : peticion[1].substring(q + 1).split("&")) { int k = par.indexOf('='); if (k > 0) p.put(par.substring(0, k), par.substring(k + 1)); }
            boolean canal = ruta.equals("/ev") || ruta.equals("/di");
            String id = p.get("c");
            if (canal && (!clave.equals(p.get("k")) || id == null || id.length() > 40)) { responde(out, "403 Forbidden", "text/plain", new byte[0]); return; }
            if (ruta.equals("/ev") && peticion[0].equals("GET")) { baja(id, c, out); return; }
            if (ruta.equals("/di") && peticion[0].equals("POST")) {
                if (largo < 0 || largo > 4096) { responde(out, "413 Too Large", "text/plain", new byte[0]); return; }
                byte[] b = new byte[largo];
                for (int n = 0, r; n < largo; n += r) if ((r = in.read(b, n, largo - n)) < 0) return;
                Canal k = canales.get(id);
                if (k != null) oyente.mensaje(k, new String(b, StandardCharsets.UTF_8));
                responde(out, k != null ? "204 No Content" : "410 Gone", "text/plain", new byte[0]);
                return;
            }
            String f = ruta.equals("/") ? "movil.html" : ruta.substring(1);
            if (!peticion[0].equals("GET") || !FICHEROS.contains(f)) { responde(out, "404 Not Found", "text/plain", new byte[0]); return; }
            ByteArrayOutputStream todo = new ByteArrayOutputStream();
            try (InputStream r = recursos.abre(f)) { byte[] b = new byte[8192]; for (int n; (n = r.read(b)) > 0; ) todo.write(b, 0, n); }
            responde(out, "200 OK", f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".js") ? "text/javascript; charset=utf-8" : f.endsWith(".css") ? "text/css; charset=utf-8" : f.endsWith(".webp") ? "image/webp" : "font/woff2", todo.toByteArray());
        } catch (Exception corte) { /* el móvil se ha ido o la petición no es válida */ }
    }

    private void baja(String id, Socket c, OutputStream out) throws Exception {
        if (canales.size() >= MAX_MOVILES && !canales.containsKey(id)) { responde(out, "503 Busy", "text/plain", new byte[0]); return; }
        Canal k = new Canal(c), viejo = canales.put(id, k);
        if (viejo != null) viejo.cierra();
        out.write("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n: hola\n\n".getBytes(StandardCharsets.UTF_8));
        out.flush();
        oyente.entra(k);
        try {
            while (!c.isClosed()) {
                String m = k.cola.poll(5, TimeUnit.SECONDS);   // el latido descubre a los que se van sin avisar
                out.write((m == null ? ":\n\n" : "data: " + m.replace("\n", " ") + "\n\n").getBytes(StandardCharsets.UTF_8));
                out.flush();
            }
        } finally { canales.remove(id, k); oyente.sale(k); }
    }

    private static void responde(OutputStream out, String estado, String tipo, byte[] cuerpo) throws IOException {
        out.write(("HTTP/1.1 " + estado + "\r\nContent-Type: " + tipo + "\r\nContent-Length: " + cuerpo.length + "\r\nCache-Control: " + (tipo.startsWith("image/") ? "private, max-age=86400" : "no-store") + "\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(cuerpo); out.flush();
    }

    private static String linea(InputStream in) throws IOException {
        StringBuilder s = new StringBuilder();
        for (int b; (b = in.read()) >= 0 && b != '\n'; ) { if (b != '\r') s.append((char) b); if (s.length() > 4000) throw new IOException("cabecera larga"); }
        return s.toString();
    }

    private static final class Canal implements Movil {
        final LinkedBlockingQueue<String> cola = new LinkedBlockingQueue<>();
        private final Socket s;
        Canal(Socket s) { this.s = s; }
        @Override public void envia(String m) { cola.add(m); }
        @Override public void cierra() { try { s.close(); } catch (IOException e) { /* ya cerrado */ } cola.add(""); }
    }
}
