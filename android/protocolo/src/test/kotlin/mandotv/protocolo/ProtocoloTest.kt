package mandotv.protocolo

import java.io.IOException
import java.security.KeyStore
import java.security.cert.X509Certificate
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import javax.net.ssl.KeyManagerFactory
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLServerSocket
import javax.net.ssl.SSLSocket
import javax.net.ssl.X509TrustManager
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

/** Tele simulada: empareja y solo acepta en el puerto del mando a quien ya emparejó. */
private class TvFalsa : AutoCloseable {
    val identidad = Identidad.nueva("tele")
    val emparejados = mutableSetOf<String>()
    val recibidos = LinkedBlockingQueue<Lectura>()
    val codigos = LinkedBlockingQueue<String>()
    @Volatile var ultima: SSLSocket? = null
    private val mando = servidor(true) { s ->
        ultima = s
        enviarMensaje(s.outputStream, Escritor().mensaje(1) {
            entero(1, 1023); mensaje(2) { texto(1, "Q43UA231B"); texto(2, "QILIVE") }
        }.aBytes())
        while (true) {
            val m = Lectura(recibirMensaje(s.inputStream))
            recibidos += m
            if (m.tiene(1)) enviarMensaje(s.outputStream, Escritor().mensaje(2) {}.aBytes())
            if (m.tiene(2)) {
                enviarMensaje(s.outputStream, Escritor().mensaje(8) { entero(1, 77) }.aBytes())
                enviarMensaje(s.outputStream, Escritor().mensaje(50) { entero(6, 100); entero(7, 12); entero(8, 1) }.aBytes())
                enviarMensaje(s.outputStream, Escritor().mensaje(20) { mensaje(1) { texto(12, "org.xbmc.kodi"); texto(10, "Kodi") } }.aBytes())
                enviarMensaje(s.outputStream, Escritor().mensaje(40) { entero(1, 1) }.aBytes())
            }
        }
    }
    private val emparejar = servidor(false) { s ->
        fun leer(campo: Int) = Lectura(recibirMensaje(s.inputStream)).also { check(it.tiene(campo)) }
        fun decir(campo: Int, estado: Int = 200) = enviarMensaje(
            s.outputStream, Escritor().entero(1, 2).entero(2, estado).mensaje(campo) {}.aBytes(),
        )
        leer(10); decir(11); leer(20); decir(20); leer(30)
        val cliente = s.session.peerCertificates[0] as X509Certificate
        val codigo = (0..255).map { "%02x".format(it) + "a1b2" }
            .first { calcularSecreto(cliente, identidad.certificado, it) != null }
        codigos += codigo
        decir(31)
        leer(40)
        emparejados += huella(cliente)
        decir(41)
    }
    val destino = Destino("127.0.0.1", mando.localPort, emparejar.localPort)

    private fun servidor(exigir: Boolean, atender: (SSLSocket) -> Unit): SSLServerSocket {
        val ks = KeyStore.getInstance("PKCS12").apply {
            load(null, null); setKeyEntry("a", identidad.clave, charArrayOf('x'), arrayOf(identidad.certificado))
        }
        val kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm()).apply { init(ks, charArrayOf('x')) }
        val tm = object : X509TrustManager {
            override fun checkClientTrusted(c: Array<X509Certificate>, a: String) {
                if (exigir && huella(c[0]) !in emparejados) throw java.security.cert.CertificateException("desconocido")
            }
            override fun checkServerTrusted(c: Array<X509Certificate>, a: String) = Unit
            override fun getAcceptedIssuers() = emptyArray<X509Certificate>()
        }
        val ctx = SSLContext.getInstance("TLS").apply { init(kmf.keyManagers, arrayOf(tm), null) }
        val ss = ctx.serverSocketFactory.createServerSocket(0) as SSLServerSocket
        ss.needClientAuth = true
        Thread {
            while (true) {
                val s = try { ss.accept() as SSLSocket } catch (e: IOException) { break }
                Thread { try { atender(s) } catch (_: Exception) {} finally { s.close() } }.apply { isDaemon = true }.start()
            }
        }.apply { isDaemon = true }.start()
        return ss
    }

    fun esperarMensaje(campo: Int): Lectura {
        while (true) {
            val m = recibidos.poll(5, TimeUnit.SECONDS) ?: error("No llegó el campo $campo")
            m.mensaje(campo)?.let { return it }
        }
    }

    override fun close() { mando.close(); emparejar.close(); ultima?.close() }
}

private class Oyente : OyenteTv {
    val avisos = LinkedBlockingQueue<Any>()
    override fun listo(encendida: Boolean) { avisos += "listo:$encendida" }
    override fun modelo(nombre: String) { avisos += nombre }
    override fun volumen(v: Volumen) { avisos += v }
    override fun appEnPantalla(paquete: String, nombre: String) { avisos += "$paquete=$nombre" }
    override fun desconectada(error: IOException) { avisos += error }
    fun siguiente(): Any = avisos.poll(5, TimeUnit.SECONDS) ?: error("Sin avisos")
}

class ProtocoloTest {
    private val tv = TvFalsa()
    private val yo = Identidad.nueva()
    private val oyente = Oyente()

    @After fun cerrar() = tv.close()

    private fun emparejar(destino: Destino = tv.destino) = Emparejador(yo, destino, "Prueba").use {
        it.iniciar()
        it.terminar(tv.codigos.poll(5, TimeUnit.SECONDS)!!)
    }

    private fun comprobarSesion(destino: Destino) {
        SesionTv(yo, destino, setOf(huella(tv.identidad.certificado)), oyente).use { s ->
            s.empezar()
            assertEquals("QILIVE Q43UA231B", oyente.siguiente())
            assertEquals(Volumen(12, 100, true), oyente.siguiente())
            assertEquals("org.xbmc.kodi=Kodi", oyente.siguiente())
            assertEquals("listo:true", oyente.siguiente())
            assertEquals(615, tv.esperarMensaje(1).entero(1))
            assertEquals(77, tv.esperarMensaje(9).entero(1))
            s.tecla(Tecla.SUBIR_VOLUMEN)
            tv.esperarMensaje(10).let { assertEquals(24, it.entero(1)); assertEquals(3, it.entero(2)) }
            s.texto("año")
            assertEquals("año", tv.esperarMensaje(21).mensaje(3)!!.mensaje(2)!!.texto(3))
            s.abrirApp("com.netflix.ninja")
            assertEquals("market://launch?id=com.netflix.ninja", tv.esperarMensaje(90).texto(1))
        }
    }

    @Test fun emparejaYControla() {
        emparejar()
        comprobarSesion(tv.destino)
    }

    @Test fun funcionaATravesDelPuente() {
        val libres = List(2) { java.net.ServerSocket(0).use { s -> s.localPort } }
        Puente({ _ -> "127.0.0.1" }, puertos = mapOf(
            libres[0] to tv.destino.puertoMando, libres[1] to tv.destino.puertoEmparejar,
        )).use {
            val destino = Destino("127.0.0.1", libres[0], libres[1])
            emparejar(destino)
            comprobarSesion(destino)
        }
    }

    @Test fun puenteSinTeleNoPideEmparejar() {
        val libre = java.net.ServerSocket(0).use { it.localPort }
        Puente({ _ -> null }, puertos = mapOf(libre to 1)).use {
            val e = assertThrows(IOException::class.java) {
                SesionTv(yo, Destino("127.0.0.1", libre, 1), emptySet(), oyente)
            }
            assertTrue(e !is HaceFaltaEmparejar)
        }
    }

    @Test fun teleDesconocidaPideEmparejar() {
        assertThrows(HaceFaltaEmparejar::class.java) { SesionTv(yo, tv.destino, emptySet(), oyente) }
    }

    @Test fun teleQueNosOlvidoPideEmparejar() {
        val error = try {
            SesionTv(yo, tv.destino, setOf(huella(tv.identidad.certificado)), oyente).empezar()
            oyente.siguiente()
        } catch (e: HaceFaltaEmparejar) { e }
        assertTrue("$error", error is HaceFaltaEmparejar)
    }

    @Test fun avisaSiSeCortaLaConexion() {
        emparejar()
        SesionTv(yo, tv.destino, setOf(huella(tv.identidad.certificado)), oyente).use {
            it.empezar()
            repeat(4) { oyente.siguiente() }
            tv.ultima!!.close()
            val e = oyente.siguiente()
            assertTrue("$e", e is IOException && e !is HaceFaltaEmparejar)
        }
    }

    @Test fun rechazaCodigosMalos() {
        Emparejador(yo, tv.destino, "Prueba").use {
            it.iniciar()
            val bueno = tv.codigos.poll(5, TimeUnit.SECONDS)!!
            val malo = "%02x".format(bueno.take(2).toInt(16) xor 1) + bueno.drop(2)
            assertThrows(CodigoIncorrecto::class.java) { it.terminar(malo) }
            assertThrows(CodigoIncorrecto::class.java) { it.terminar("12") }
            it.terminar(bueno.uppercase()) // y se puede reintentar
        }
    }

    @Test fun identidadSeGuardaYEsValida() {
        yo.certificado.verify(yo.certificado.publicKey)
        yo.certificado.checkValidity()
        val copia = Identidad.importar(yo.exportar())
        assertEquals(yo.certificado, copia.certificado)
        assertArrayEquals(yo.clave.encoded, copia.clave.encoded)
    }

    @Test fun preparaEnlacesCompartidos() {
        fun caso(entra: String, sale: String?) = assertEquals(sale, enlaceParaTv(entra))
        caso("Mira \"Roma\" en Netflix\n\nhttps://www.netflix.com/es/title/80240715?s=a&trkid=1", "https://www.netflix.com/title/80240715")
        caso("https://youtu.be/dQw4w9WgXcQ?si=abc", "https://www.youtube.com/watch?v=dQw4w9WgXcQ")
        caso("https://youtube.com/shorts/ab_c-1?x=1", "https://www.youtube.com/watch?v=ab_c-1")
        caso("https://www.youtube.com/watch?v=abc", "https://www.youtube.com/watch?v=abc")
        caso("Ver: https://www.disneyplus.com/movies/x/y.", "https://www.disneyplus.com/movies/x/y")
        caso("https://notnetflix.com/title/1?a", "https://notnetflix.com/title/1?a")
        caso("sin enlace", null)
    }

    @Test fun mensajesMalFormadosNoRompen() {
        assertThrows(IOException::class.java) { Lectura(byteArrayOf(0x0a, 0x7f, 1)) }
        assertThrows(IOException::class.java) { Lectura(byteArrayOf(-1)) }
        assertNull(calcularSecreto(yo.certificado, yo.certificado, "zzzzzz"))
    }
}
