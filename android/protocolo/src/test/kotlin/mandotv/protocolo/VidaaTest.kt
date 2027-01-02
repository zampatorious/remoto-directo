package mandotv.protocolo

import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.net.ServerSocket
import java.net.Socket
import java.security.KeyStore
import java.security.cert.X509Certificate
import java.util.Base64
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import javax.net.ssl.KeyManagerFactory
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLServerSocket
import javax.net.ssl.X509TrustManager
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

private const val MAC = "56:b8:88:4e:f7:19"

/** Tele VIDAA simulada; [metodo] es el único con el que deja entrar. */
private class VidaaFalsa(
    val metodo: MetodoVidaa, cifrada: Boolean = true, exigeCertificado: Boolean = false,
    // La tele avisa de que pide PIN con un estado "authentication" en vez de por su topic.
    val avisaPorEstado: Boolean = false, yaAutorizada: Boolean = false,
) : AutoCloseable {
    val ordenes = LinkedBlockingQueue<Pair<String, String>>()
    val servidor: ServerSocket
    var claveValida = "A1"
    var autorizado = yaAutorizada
    @Volatile var latidos = 0

    init {
        servidor = if (!cifrada) ServerSocket(0) else {
            val id = Identidad.nueva("tele")
            val ks = KeyStore.getInstance("PKCS12").apply {
                load(null, null); setKeyEntry("a", id.clave, charArrayOf('x'), arrayOf(id.certificado))
            }
            val kmf = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm()).apply { init(ks, charArrayOf('x')) }
            val tm = object : X509TrustManager {
                override fun checkClientTrusted(c: Array<X509Certificate>, a: String) = Unit
                override fun checkServerTrusted(c: Array<X509Certificate>, a: String) = Unit
                override fun getAcceptedIssuers() = emptyArray<X509Certificate>()
            }
            SSLContext.getInstance("TLS").apply { init(kmf.keyManagers, arrayOf(tm), null) }
                .serverSocketFactory.createServerSocket(0).also { (it as SSLServerSocket).needClientAuth = exigeCertificado }
        }
        Thread {
            while (true) {
                val s = try { servidor.accept() } catch (e: IOException) { break }
                Thread { try { s.use(::atender) } catch (_: IOException) {} }.apply { isDaemon = true }.start()
            }
        }.apply { isDaemon = true }.start()
    }

    val destino get() = Destino("127.0.0.1", servidor.localPort, servidor.localPort, true)

    private fun atender(s: Socket) {
        val e = DataInputStream(s.getInputStream())
        val o = DataOutputStream(s.getOutputStream())
        fun leer(): Pair<Int, ByteArray> {
            val t = e.readUnsignedByte(); var n = 0; var d = 0
            do { val b = e.readUnsignedByte(); n = n or ((b and 127) shl d); d += 7 } while (b > 127)
            return t to ByteArray(n).also(e::readFully)
        }
        val (t, con) = leer()
        if (t != 0x10) return
        val d = DataInputStream(con.inputStream())
        check(d.readUTF() == "MQTT"); d.readInt() // versión, banderas y latido
        d.readUTF()
        val usuario = d.readUTF(); val clave = d.readUTF()
        val vale = clave == claveValida || when (metodo) {
            MetodoVidaa.FIJO -> usuario == "hisenseservice" && clave == "multimqttservice"
            else -> usuario.startsWith("his$") && usuario.drop(4).toLong().let {
                val seg = if (metodo == MetodoVidaa.ANTIGUO) it else it xor 0x569814772b03a968L
                clave == CredencialesVidaa.crear(metodo, MAC, seg).clave
            }
        }
        o.write(byteArrayOf(0x20, 2, 0, if (vale) 0 else 5)); o.flush()
        if (!vale) return
        fun decir(tema: String, texto: String) {
            val c = ByteArrayOutputStream()
            DataOutputStream(c).run { writeUTF(tema); writeShort(9); write(texto.toByteArray()) } // QoS 1
            o.write(0x32); var n = c.size()
            do { val b = n and 127; n = n shr 7; o.write(if (n > 0) b or 128 else b) } while (n > 0)
            o.write(c.toByteArray()); o.flush()
        }
        if (clave == claveValida) autorizado = true
        while (true) {
            val (tipo, datos) = leer()
            if (tipo == 0xc0) { latidos++; o.write(byteArrayOf(0xd0.toByte(), 0)); o.flush() }
            if (tipo == 0x40) check(datos.contentEquals(byteArrayOf(0, 9)))
            if (tipo != 0x30) continue
            val p = DataInputStream(datos.inputStream())
            val tema = p.readUTF(); val texto = p.readBytes().toString(Charsets.UTF_8)
            ordenes += tema to texto
            val yo = "/remoteapp/mobile/" + tema.split("/")[4]
            when (tema.substringAfterLast('/')) {
                "vidaa_app_connect" -> decir("$yo/ui_service/data/authentication", "")
                "gettvstate" -> when {
                    autorizado -> decir("/remoteapp/mobile/broadcast/ui_service/state", """{"statetype":"app","name":"Netflix"}""")
                    avisaPorEstado -> decir("/remoteapp/mobile/broadcast/ui_service/state", """{"statetype":"authentication"}""")
                    else -> decir("$yo/ui_service/data/authentication", "")
                }
                "authenticationcode" -> {
                    autorizado = JSONObject(texto).getInt("authNum") == 1234
                    decir("$yo/ui_service/data/authenticationcode", """{"result":${if (autorizado) 1 else 100}}""")
                }
                "gettoken" -> if (metodo >= MetodoVidaa.MEDIO) {
                    decir("$yo/platform_service/data/tokenissuance", """{"accesstoken":"$claveValida","refreshtoken":"R1"}""")
                }
                "getvolume" -> decir("/remoteapp/mobile/broadcast/ui_service/volume", """{"volume_type":0,"volume_value":17}""")
                "getdeviceinfo" -> decir("$yo/platform_service/data/getdeviceinfo", """{"tv_name":"Salón"}""")
                "applist" -> decir("$yo/ui_service/data/applist", """[{"appId":"1","name":"Netflix","url":"netflix","x":1},{"appId":"77","name":"RTVE Play","url":"http://r"}]""")
                "sourcelist" -> decir("$yo/ui_service/data/sourcelist", """[{"sourceid":"3","sourcename":"HDMI1","displayname":"Consola"}]""")
            }
        }
    }

    fun esperar(fin: String): String {
        while (true) {
            val (t, c) = ordenes.poll(8, TimeUnit.SECONDS) ?: error("No llegó $fin")
            if (t.endsWith("/$fin")) return c
        }
    }

    override fun close() = servidor.close()
}

private class OyenteVidaa : OyenteTv {
    val avisos = LinkedBlockingQueue<Any>()
    override fun listo(encendida: Boolean) { avisos += "listo" }
    override fun modelo(nombre: String) { avisos += "modelo:$nombre" }
    override fun volumen(v: Volumen) { avisos += v }
    override fun appEnPantalla(paquete: String, nombre: String) { avisos += "app:$nombre" }
    override fun desconectada(error: IOException) { avisos += error }
    override fun pideCodigo(anteriorIncorrecto: Boolean) { avisos += "pin:$anteriorIncorrecto" }
    override fun apps(instaladas: List<Opcion>) { avisos.add(instaladas) }
    override fun entradas(lista: List<Opcion>) { avisos.add(lista) }
    fun esperar(que: Any) {
        while (true) if ((avisos.poll(8, TimeUnit.SECONDS) ?: error("No llegó $que")) == que) return
    }
}

class VidaaTest {
    private val abiertas = mutableListOf<AutoCloseable>()
    private val oyente = OyenteVidaa()
    private val pases = mutableListOf<PaseVidaa>()

    @After fun cerrar() = abiertas.forEach { it.close() }

    private fun tele(m: MetodoVidaa, cifrada: Boolean = true, exige: Boolean = false, avisaPorEstado: Boolean = false, yaAutorizada: Boolean = false) =
        VidaaFalsa(m, cifrada, exige, avisaPorEstado, yaAutorizada).also { abiertas += it }

    private fun conectar(tv: VidaaFalsa, cert: Identidad? = null, destino: Destino = tv.destino, graciaS: Int = 8) =
        SesionVidaa(cert, destino, MAC, pases.toList(), cert != null, oyente, { p -> pases.clear(); pases += p }, graciaS = graciaS)
            .also { abiertas += it; it.empezar() }

    @Test fun credencialesConocidas() {
        // Valores capturados de la app oficial, publicados en pyvidaa.
        val c = CredencialesVidaa.crear(MetodoVidaa.MODERNO, MAC, 1766974704)
        assertEquals("56:b8:88:4e:f7:19\$his\$256DBF_vidaacommon_001", c.cliente)
        assertEquals("his\$6239759786168176024", c.usuario)
        assertEquals("C3BA44782E18ABF4892AC44D79A622D2", c.clave)
    }

    @Test fun emparejaControlaYRecuerda() {
        val tv = tele(MetodoVidaa.MODERNO)
        val s = conectar(tv)
        oyente.esperar("pin:false")
        s.enviarCodigo("9999")
        oyente.esperar("pin:true")
        s.enviarCodigo("1234")
        oyente.esperar("listo")
        oyente.esperar("modelo:Salón")
        oyente.esperar(Volumen(17, 100, false))
        oyente.esperar("app:Netflix")
        oyente.esperar(listOf(Opcion("1", "Netflix"), Opcion("77", "RTVE Play")))
        oyente.esperar(listOf(Opcion("3", "Consola")))
        assertEquals("A1", pases.single().acceso)

        s.tecla(Tecla.NUMERO_0 + 5); assertEquals("KEY_5", tv.esperar("sendkey"))
        s.tecla(Tecla.ATRAS); assertEquals("KEY_RETURNS", tv.esperar("sendkey"))
        s.tecla(Tecla.OK, Pulsacion.MANTENER); assertEquals("KEY_OK_LONG_PRESS", tv.esperar("sendkey"))
        s.abrirApp("77"); assertEquals("http://r", JSONObject(tv.esperar("launchapp")).getString("url"))
        assertFalse(s.abrirEnlace("https://www.netflix.com/title/1"))
        assertEquals("1", JSONObject(tv.esperar("launchapp")).getString("appId"))
        s.cambiarEntrada("3"); assertEquals("3", JSONObject(tv.esperar("changesource")).getString("sourceid"))
        s.close()

        tv.ordenes.clear(); oyente.avisos.clear()
        conectar(tv)
        assertEquals("listo", oyente.avisos.poll(5, TimeUnit.SECONDS)) // sin PIN
    }

    @Test fun renuevaElPaseCaducado() {
        val tv = tele(MetodoVidaa.MEDIO)
        conectar(tv).let { oyente.esperar("pin:false"); it.enviarCodigo("1234"); oyente.esperar("listo"); it.close() }
        tv.ordenes.clear()
        tv.claveValida = "R1" // el de acceso ya no vale, el de renovación sí
        oyente.avisos.clear()
        conectar(tv)
        oyente.esperar("listo")
        assertTrue(tv.esperar("gettoken").contains("R1"))
    }

    @Test fun pidePinSiLaTeleAvisaPorEstado() {
        // El caso del usuario: la tele pide PIN con un estado, no por su topic.
        val tv = tele(MetodoVidaa.ANTIGUO, avisaPorEstado = true)
        val s = conectar(tv, graciaS = 1)
        oyente.esperar("pin:false")               // debe pedir el PIN
        Thread.sleep(1200)                        // pasa la gracia: no debe saltar al mando
        assertFalse("saltó al mando sin PIN", oyente.avisos.contains("listo"))
        s.enviarCodigo("1234")
        oyente.esperar("listo")
    }

    @Test fun teleYaAutorizadaLlegaAlMandoSinPin() {
        // Tele antigua que ya nos conoce: manda estado normal; al mando por la gracia, sin PIN.
        val tv = tele(MetodoVidaa.ANTIGUO, yaAutorizada = true)
        conectar(tv, graciaS = 1)
        oyente.esperar("listo")
        assertFalse("pidió PIN sin hacer falta", oyente.avisos.contains("pin:false"))
    }

    @Test fun escribeTextoEnVidaa() {
        val tv = tele(MetodoVidaa.MODERNO)
        val s = conectar(tv)
        oyente.esperar("pin:false"); s.enviarCodigo("1234"); oyente.esperar("listo")
        Thread.sleep(300); tv.ordenes.clear() // descarto las órdenes de arranque
        assertTrue(s.texto("Hi 2"))
        val vistas = buildList { repeat(8) { tv.ordenes.poll(2, TimeUnit.SECONDS)?.let { add(it.first.substringAfterLast('/') to it.second) } } }
        // Apps nativas: letra a letra por "input".
        assertTrue("falta Lit_H", vistas.contains("input" to "Lit_H"))
        assertTrue("falta Lit_i", vistas.contains("input" to "Lit_i"))
        assertTrue("falta Lit_SPACE", vistas.contains("input" to "Lit_SPACE"))
        assertTrue("falta Lit_2", vistas.contains("input" to "Lit_2"))
        // Apps web: la cadena entera por "bwsinputdata".
        assertTrue("falta bwsinputdata", vistas.any { it.first == "bwsinputdata" && it.second.contains("Hi 2") })
    }

    @Test fun teleAntiguaSinCifrarNiPases() {
        val tv = tele(MetodoVidaa.FIJO, cifrada = false)
        val s = conectar(tv)
        oyente.esperar("pin:false")
        s.enviarCodigo("1234")
        oyente.esperar("listo")
        assertEquals(MetodoVidaa.FIJO, pases.single().metodo)
    }

    @Test fun avisaSiFaltaElCertificado() {
        val tv = tele(MetodoVidaa.MODERNO, exige = true)
        assertThrows(HaceFaltaCertificado::class.java) { conectar(tv) }
        val id = Identidad.nueva()
        fun pem(tipo: String, b: ByteArray) = "-----BEGIN $tipo-----\n${Base64.getMimeEncoder().encodeToString(b)}\n-----END $tipo-----\n"
        val texto = pem("PRIVATE KEY", id.clave.encoded) + pem("CERTIFICATE", id.certificado.encoded)
        conectar(tv, Identidad.desdePem(texto))
        oyente.esperar("pin:false")
        assertThrows(IOException::class.java) { Identidad.desdePem("hola") }
        assertThrows(IOException::class.java) {
            Identidad.desdePem(pem("PRIVATE KEY", Identidad.nueva().clave.encoded) + pem("CERTIFICATE", id.certificado.encoded))
        }
    }

    @Test fun noSeCaeEnLosSilencios() {
        // El latido cada 1 s debe mantener viva una conexión cuya lectura vence a los 3 s.
        val tv = tele(MetodoVidaa.MODERNO)
        val s = SesionVidaa(null, tv.destino, MAC, emptyList(), false, oyente, {}, { Socket() }, latidoS = 1, lecturaMs = 3000)
        abiertas += s
        s.empezar()
        oyente.esperar("pin:false")
        Thread.sleep(4000) // más que la lectura y que varios latidos
        assertTrue("se desconectó en el silencio", oyente.avisos.none { it is java.io.IOException })
        assertTrue("no llegaron latidos", tv.latidos >= 2)
        s.enviarCodigo("1234")
        oyente.esperar("listo")
    }

    @Test fun elPuenteDistingueElTipoDeTele() {
        val tv = tele(MetodoVidaa.MODERNO)
        val libres = List(2) { ServerSocket(0).use { s -> s.localPort } }
        val puerto = tv.destino.puertoMando
        val puente = Puente({ if (it == puerto) "127.0.0.1" else null }, puertos = mapOf(libres[0] to puerto, libres[1] to 1))
        abiertas += puente
        assertTrue(Buscador.puenteConTele("127.0.0.1", libres[0]) { Socket() })
        assertFalse(Buscador.puenteConTele("127.0.0.1", libres[1]) { Socket() })
        conectar(tv, destino = Destino("127.0.0.1", libres[0], libres[0], true))
        oyente.esperar("pin:false")
    }
}
