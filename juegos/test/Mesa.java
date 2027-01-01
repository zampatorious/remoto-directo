package com.familia.juegos;

import java.io.BufferedReader;
import java.io.FileInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/** Saca el servidor de la app por la consola para que enlace.js lo pruebe sin Android: "id TAB mensaje" por línea. */
public class Mesa {
    public static void main(String[] a) throws Exception {
        Map<Integer, Movil> ms = new ConcurrentHashMap<>(); Map<Movil, Integer> ns = new ConcurrentHashMap<>(); AtomicInteger n = new AtomicInteger();
        Servidor s = new Servidor(f -> new FileInputStream(a[0] + "/" + f), "clave123", new Movil.Oyente() {
            public void entra(Movil m) { int i = n.incrementAndGet(); ms.put(i, m); ns.put(m, i); di("entra\t" + i); }
            public void sale(Movil m) { int i = ns.remove(m); ms.remove(i); di("sale\t" + i); }
            public void mensaje(Movil m, String t) { di("msg\t" + ns.get(m) + "\t" + t); }
        });
        di("puerto\t" + s.puerto());
        BufferedReader r = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        for (String l; (l = r.readLine()) != null; ) { String[] p = l.split("\t", 2); Movil m = ms.get(Integer.parseInt(p[0])); if (m != null) m.envia(p[1]); }
        s.cierra(); System.exit(0);
    }
    static synchronized void di(String t) { System.out.write((t + "\n").getBytes(StandardCharsets.UTF_8), 0, (t + "\n").getBytes(StandardCharsets.UTF_8).length); System.out.flush(); }
}
