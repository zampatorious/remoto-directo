package com.familia.juegos;

/** Un móvil conectado a la mesa. */
interface Movil {
    void envia(String mensaje);
    void cierra();

    /** Lo que avisan las conexiones. Se llaman desde hilos distintos del principal. */
    interface Oyente {
        void entra(Movil m);
        void sale(Movil m);
        void mensaje(Movil m, String texto);
    }
}
