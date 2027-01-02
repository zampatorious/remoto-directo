package mandotv.protocolo

import java.io.EOFException
import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLException
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import org.json.JSONTokener

/** Esta tele solo habla con quien presente el certificado de la app oficial de VIDAA. */
class HaceFaltaCertificado : IOException("La tele exige el certificado de VIDAA")

/**
 * Conexión con una tele VIDAA. El constructor bloquea mientras conecta. Si no hay un
 * pase guardado que valga, la tele enseña un PIN y se avisa con [OyenteTv.pideCodigo].
 *
 * @param certificado el de la app oficial, si se tiene; muchas teles lo exigen.
 * @param mac identificador de este mando; debe ser siempre el mismo.
 * @param guardarPase se llama con cada pase nuevo o renovado.
 */
class SesionVidaa(
    private val certificado: Identidad?,
    private val destino: Destino,
    private val mac: String,
    pases: List<PaseVidaa>,
    /** El [certificado] lo importó el usuario; si no, es el que trae la app. */
    private val certificadoPropio: Boolean = false,
    private val oyente: OyenteTv,
    private val guardarPase: (PaseVidaa) -> Unit,
    private val crearSocket: CreadorSocket = { Socket() },
    // La lectura ha de aguantar más que el latido, o la conexión se cae en los silencios
    // (p. ej. mientras se mira el PIN). La tele responde a cada latido y eso la mantiene viva.
    private val latidoS: Int = 10,
    private val lecturaMs: Int = 30_000,
    // Margen para que la tele diga si pide PIN antes de darla por emparejada.
    private val graciaS: Int = 8,
) : ControlTv {
    private class Conexion(val mqtt: Mqtt, val huella: String)

    private val hilo = Executors.newSingleThreadScheduledExecutor { Thread(it, "vidaa-envio").apply { isDaemon = true } }
    private val mqtt: Mqtt

    @Volatile private var pase: PaseVidaa
    @Volatile private var cerrada = false
    @Volatile private var lista = false
    private var conPase = false
    private var renovar = false
    private var codigoPedido = false
    private var pinAceptado = false
    // La tele nos ha enviado un estado normal (no de autenticación): señal de que ya nos autoriza.
    @Volatile private var vistoAutorizado = false
    private var reproduciendo = true
    private var volumen = Volumen(0, 0, false)
    @Volatile private var apps: Map<String, JSONObject> = emptyMap()
    @Volatile private var fuentes: Map<String, JSONObject> = emptyMap()

    init {
        var abierta: Conexion? = null
        var elegido: PaseVidaa? = null
        try {
            // 1. Con un pase guardado de esta misma tele.
            val primera = abrir()
            abierta = primera
            for (p in pases.filter { it.huella == primera.huella }) {
                for (clave in clavesDe(p)) {
                    val c = abierta ?: abrir()
                    abierta = c
                    if (entrar(c, p.cliente, p.usuario, clave, p.metodo)) {
                        elegido = p
                        conPase = true
                        val viejo = System.currentTimeMillis() - p.fecha > TimeUnit.DAYS.toMillis(1)
                        renovar = p.renovacion.isNotEmpty() && (viejo || clave == p.renovacion)
                        break
                    }
                    abierta = null
                }
                if (elegido != null) break
            }
            // 2. Como mando nuevo.
            if (elegido == null) {
                val ficha = if (destino.porPuente) null else leerFicha()
                val ahora = System.currentTimeMillis() / 1000
                // Las claves dependen de la hora: si el reloj de la tele va mal, se usa el suyo.
                val horas = listOfNotNull(ahora, ficha?.hora?.takeIf { it - ahora !in -5..5 })
                buscar@ for (metodo in MetodoVidaa.orden(ficha?.version)) {
                    for (hora in if (metodo == MetodoVidaa.FIJO) listOf(ahora) else horas) {
                        val c = abierta ?: abrir()
                        abierta = c
                        val cr = CredencialesVidaa.crear(metodo, mac, hora)
                        if (entrar(c, cr.cliente, cr.usuario, cr.clave, metodo)) {
                            elegido = PaseVidaa(c.huella, metodo, cr.cliente, cr.usuario)
                            break@buscar
                        }
                        abierta = null
                    }
                }
            }
        } catch (e: IOException) {
            abierta?.mqtt?.close()
            throw e
        }
        pase = elegido ?: throw IOException("La tele no acepta la conexión")
        mqtt = abierta!!.mqtt
        mqtt.tiempoLectura(lecturaMs)
    }

    /** true si entra; si la tele rechaza la clave, cierra la conexión y devuelve false. */
    private fun entrar(c: Conexion, cliente: String, usuario: String, clave: String, metodo: MetodoVidaa): Boolean {
        // Con el método fijo la tele autoriza el nombre de los temas; el de la conexión solo ha de ser único.
        val id = if (metodo == MetodoVidaa.FIJO) "${cliente}_${System.nanoTime().toString(36)}" else cliente
        try {
            c.mqtt.conectar(id, usuario, clave, latidoS)
            return true
        } catch (e: SocketTimeoutException) {
            c.mqtt.close()
            throw e
        } catch (e: IOException) {
            c.mqtt.close()
            // Con TLS 1.3, la falta de certificado no se nota hasta la primera respuesta.
            if (seRechazoCert() && c.huella.isNotEmpty() && e is SSLException) throw HaceFaltaCertificado()
            if (e is CredencialesRechazadas || e is EOFException) return false
            throw e
        }
    }

    private fun clavesDe(p: PaseVidaa) =
        if (p.metodo == MetodoVidaa.FIJO) listOf("multimqttservice")
        else listOf(p.acceso, p.renovacion).filter { it.isNotEmpty() }

    /** Casi todas cifran; algunas antiguas hablan MQTT a secas. */
    private fun abrir(): Conexion = try {
        val tls = ConexionTls(certificado, destino.host, destino.puertoMando, crearSocket)
        tls.esperaLectura(8000)
        Conexion(Mqtt(tls.socket), tls.huellaTv)
    } catch (e: Rechazado) {
        throw if (seRechazoCert()) HaceFaltaCertificado() else e
    } catch (e: SSLException) {
        abrirSinCifrar()
    } catch (e: EOFException) {
        abrirSinCifrar()
    }

    private fun abrirSinCifrar(): Conexion {
        val s = crearSocket(destino.host)
        try {
            s.connect(InetSocketAddress(destino.host, destino.puertoMando), 5000)
            s.soTimeout = 8000
            return Conexion(Mqtt(s), "")
        } catch (e: IOException) {
            runCatching { s.close() }
            throw e
        }
    }

    /** El certificado que presentamos no vale: conviene ofrecer importar otro. */
    private fun seRechazoCert() = certificado == null || !certificadoPropio

    private class Ficha(val version: Int?, val hora: Long?)

    private fun leerFicha(): Ficha? {
        for (puerto in listOf(38400, 18400)) {
            try {
                crearSocket(destino.host).use { s ->
                    s.connect(InetSocketAddress(destino.host, puerto), 1500)
                    s.soTimeout = 3000
                    s.getOutputStream().write(
                        ("GET /MediaServer/rendererdevicedesc.xml HTTP/1.0\r\n" +
                            "Host: ${destino.host}:$puerto\r\nConnection: close\r\n\r\n").toByteArray(),
                    )
                    val texto = StringBuilder()
                    val lector = s.getInputStream().reader()
                    val trozo = CharArray(4096)
                    try {
                        while (texto.length < 200_000) {
                            val n = lector.read(trozo)
                            if (n < 0) break
                            texto.append(trozo, 0, n)
                        }
                    } catch (_: SocketTimeoutException) {
                        // Algunas no cierran la conexión: vale con lo recibido.
                    }
                    val version = Regex("""transport_protocol\s*[=:>]\s*(\d+)""").find(texto)
                    if (version != null) return Ficha(version.groupValues[1].toIntOrNull(), horaHttp(texto))
                }
            } catch (_: IOException) {
                // Sin ficha se prueban todos los métodos.
            }
        }
        return null
    }

    private fun horaHttp(respuesta: CharSequence): Long? {
        val fecha = Regex("""(?im)^Date:\s*(.+?)\s*$""").find(respuesta)?.groupValues?.get(1) ?: return null
        return runCatching {
            java.text.SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz", java.util.Locale.US).parse(fecha)!!.time / 1000
        }.getOrNull()
    }

    // ---------- Sesión ----------

    override fun empezar() {
        enviar {
            mqtt.suscribir(
                listOf(
                    "$DIFUSION/ui_service/state", "$DIFUSION/ui_service/volume",
                    "$DIFUSION/platform_service/actions/volumechange", "$DIFUSION/platform_service/actions/tvsleep",
                ) + listOf(
                    "ui_service/data/state", "ui_service/data/sourcelist", "ui_service/data/applist",
                    "ui_service/data/authentication", "ui_service/data/authenticationcode",
                    "ui_service/data/vidaa_app_connect", "platform_service/data/tokenissuance",
                    "platform_service/data/getdeviceinfo",
                ).map { "/remoteapp/mobile/${pase.cliente}/$it" },
            )
            when {
                // Un token válido es la prueba de que seguimos autorizados: al mando directo.
                conPase && !sinPase() -> {
                    if (renovar) publicar("platform_service", "data/gettoken", JSONObject().put("refreshtoken", pase.renovacion))
                    preparado()
                }
                // Sin token (teles antiguas): el login estático lo acepta el MQTT aunque la tele ya
                // no nos autorice, así que hay que preguntarle su estado por si vuelve a pedir el PIN.
                sinPase() -> publicar("ui_service", "actions/gettvstate")
                else -> publicar(
                    "ui_service", "actions/vidaa_app_connect",
                    JSONObject().put("app_version", 2).put("connect_result", 0).put("device_type", "Mobile App"),
                )
            }
        }
        hilo.scheduleWithFixedDelay(
            { intentar { mqtt.latido() } }, latidoS.toLong(), latidoS.toLong(), TimeUnit.SECONDS,
        )
        // Mientras no haya un token que lo confirme, esperamos a saber si la tele pide PIN o ya autoriza.
        if (!conPase || sinPase()) {
            hilo.schedule({
                intentar {
                    if (!codigoPedido && !lista) when {
                        // Antigua que ya nos había mandado un estado normal: nos autoriza, al mando.
                        sinPase() && vistoAutorizado -> { guardar(pase); preparado() }
                        // No sabemos si pide PIN; ofrecemos meterlo (el botón sigue si no hacía falta).
                        else -> pedirCodigo(false)
                    }
                }
            }, graciaS.toLong(), TimeUnit.SECONDS)
        }
        Thread({ escuchar() }, "vidaa-lectura").apply { isDaemon = true }.start()
    }

    /** Las teles anteriores a los pases autorizan el nombre del mando, sin más. */
    private fun sinPase() = pase.metodo == MetodoVidaa.FIJO || pase.metodo == MetodoVidaa.ANTIGUO

    fun enviarCodigo(pin: String) = enviar {
        val numero = pin.toIntOrNull()
        if (numero == null) pedirCodigo(true)
        else publicar("ui_service", "actions/authenticationcode", JSONObject().put("authNum", numero))
    }

    // A partir de aquí, todo lo que cambia el estado corre en [hilo].

    private fun pedirCodigo(mal: Boolean) {
        codigoPedido = true
        oyente.pideCodigo(mal)
    }

    private fun preparado() {
        if (lista) return
        lista = true
        oyente.listo(true)
        publicar("platform_service", "actions/getdeviceinfo")
        publicar("platform_service", "actions/getvolume")
        publicar("ui_service", "actions/gettvstate")
        publicar("ui_service", "actions/applist")
        publicar("ui_service", "actions/sourcelist")
    }

    private fun escuchar() {
        val error: IOException = try {
            while (true) {
                val (tema, texto) = mqtt.recibir()
                enviar { atender(tema, texto) }
            }
            @Suppress("UNREACHABLE_CODE") IOException()
        } catch (e: IOException) {
            e
        }
        mqtt.close()
        hilo.shutdown()
        if (!cerrada) oyente.desconectada(error)
    }

    private fun atender(tema: String, texto: String) {
        val valor = try {
            JSONTokener(texto).nextValue()
        } catch (e: JSONException) {
            null
        }
        val datos = valor as? JSONObject ?: JSONObject()
        when (tema.substringAfterLast('/')) {
            "authentication" -> if (!lista && !codigoPedido) pedirCodigo(false)
            "vidaa_app_connect" -> Unit // solo confirma la petición; si no llega el aviso, salta el plazo
            "authenticationcode" -> when {
                lista || pinAceptado -> Unit
                datos.optInt("result") != 1 -> pedirCodigo(true)
                else -> {
                    pinAceptado = true
                    publicar("platform_service", "data/gettoken", JSONObject().put("refreshtoken", ""))
                    publicar("ui_service", "actions/authenticationcodeclose")
                    if (sinPase()) { guardar(pase); preparado() }
                }
            }
            "tokenissuance" -> {
                val acceso = datos.optString("accesstoken")
                if (acceso.isNotEmpty()) {
                    guardar(pase.copy(
                        acceso = acceso,
                        renovacion = datos.optString("refreshtoken").ifEmpty { pase.renovacion },
                    ))
                    preparado()
                }
            }
            "state" -> {
                val tipo = datos.optString("statetype")
                when {
                    // La tele avisa por estado de que hace falta el PIN: lo pedimos (no saltamos al mando).
                    tipo.startsWith("authentication") -> if (!lista && !codigoPedido) pedirCodigo(false)
                    // Cualquier estado normal significa que ya nos autoriza.
                    tipo.isNotEmpty() -> vistoAutorizado = true
                }
                if (tipo == "app") {
                    val nombre = datos.optString("name")
                    if (nombre.isNotEmpty()) oyente.appEnPantalla(nombre, nombre)
                }
            }
            "volume", "volumechange" -> {
                val n = datos.optInt("volume_value", -1)
                if (n >= 0) {
                    when (datos.optInt("volume_type")) {
                        0 -> volumen = volumen.copy(nivel = n, maximo = 100)
                        2 -> volumen = volumen.copy(silencio = n == 1)
                        else -> return
                    }
                    oyente.volumen(volumen)
                }
            }
            "getdeviceinfo" -> oyente.modelo(datos.optString("tv_name").ifEmpty { datos.optString("model_name") })
            "applist" -> (valor as? JSONArray)?.let { l ->
                apps = porId(l) { it.optString("appId").ifEmpty { it.optString("name") } }
                oyente.apps(apps.map { (id, a) -> Opcion(id, a.optString("name")) }.filter { it.nombre.isNotEmpty() })
            }
            "sourcelist" -> (valor as? JSONArray)?.let { l ->
                fuentes = porId(l) { it.optString("sourceid") }
                oyente.entradas(fuentes.map { (id, f) ->
                    Opcion(id, f.optString("displayname").ifEmpty { f.optString("sourcename") }.ifEmpty { id })
                })
            }
        }
    }

    private fun porId(l: JSONArray, id: (JSONObject) -> String): Map<String, JSONObject> =
        (0 until l.length()).mapNotNull { l.optJSONObject(it) }.associateBy(id).filterKeys { it.isNotEmpty() }

    private fun guardar(p: PaseVidaa) {
        pase = p.copy(fecha = System.currentTimeMillis())
        guardarPase(pase)
    }

    // ---------- Órdenes ----------

    override fun tecla(codigo: Int, pulsacion: Pulsacion) {
        if (pulsacion == Pulsacion.SOLTAR) return
        enviar {
            val nombre = when (codigo) {
                Tecla.OK -> if (pulsacion == Pulsacion.MANTENER) "KEY_OK_LONG_PRESS" else "KEY_OK"
                Tecla.PLAY_PAUSA -> {
                    reproduciendo = !reproduciendo
                    if (reproduciendo) "KEY_PLAY" else "KEY_PAUSE"
                }
                in Tecla.NUMERO_0..Tecla.NUMERO_0 + 9 -> "KEY_${codigo - Tecla.NUMERO_0}"
                else -> TECLAS[codigo]
            }
            if (nombre != null) mqtt.publicar(orden("remote_service", "actions/sendkey"), nombre)
        }
    }

    // VIDAA recibe el texto letra a letra por "input", con el campo ya enfocado en la tele.
    // Formato comprobado en proyectos de ingeniería inversa (UniRemote): fichas "Lit_<carácter>".
    override fun texto(texto: String): Boolean {
        val tema = orden("remote_service", "actions/input")
        val fichas = texto.mapNotNull { c ->
            when (c) {
                ' ' -> "Lit_SPACE"
                '\n' -> "Lit_ENTER"
                '\t' -> "Lit_TAB"
                '\r' -> null
                else -> "Lit_$c"
            }
        }
        // Espaciadas ~180 ms sin bloquear el hilo (que también manda latidos y atiende la tele).
        fichas.forEachIndexed { i, ficha ->
            try {
                hilo.schedule({ intentar { mqtt.publicar(tema, ficha) } }, i * 180L, TimeUnit.MILLISECONDS)
            } catch (_: RejectedExecutionException) {
            }
        }
        // Las apps web (Movistar+ y demás BWS) no usan el teclado del sistema: la cadena entera
        // por "bwsinputdata". Cada app escucha solo su canal, así que no se duplica el texto.
        enviar {
            publicar("platform_service", "actions/bwsinputdata", JSONObject().put("text", texto).put("action", "insert"))
        }
        return true
    }

    override fun abrirApp(id: String) = enviar {
        val conocida = CONOCIDAS[id]
        val app = apps[id]
            ?: apps.values.find { it.optString("name").equals(conocida?.first ?: id, ignoreCase = true) }
        val datos = when {
            app != null -> JSONObject().put("appId", app.opt("appId")).put("name", app.opt("name")).put("url", app.opt("url"))
            conocida != null -> JSONObject().put("name", conocida.first).put("url", conocida.second)
                .put("urlType", 37).put("storeType", 0)
            else -> return@enviar
        }
        publicar("ui_service", "actions/launchapp", datos)
    }

    /** VIDAA no abre una película concreta desde fuera: se abre la app que toca. */
    override fun abrirEnlace(url: String): Boolean {
        appDelEnlace(url)?.let { abrirApp(it) }
        return false
    }

    override fun cambiarEntrada(id: String) =
        enviar { publicar("ui_service", "actions/changesource", JSONObject().put("sourceid", id)) }

    override fun close() {
        cerrada = true
        hilo.shutdown()
        Thread { mqtt.close() }.start()
    }

    private fun orden(servicio: String, accion: String) = "/remoteapp/tv/$servicio/${pase.cliente}/$accion"

    private fun publicar(servicio: String, accion: String, datos: JSONObject? = null) =
        mqtt.publicar(orden(servicio, accion), datos?.toString().orEmpty())

    private fun enviar(f: () -> Unit) {
        try {
            hilo.execute { intentar(f) }
        } catch (_: RejectedExecutionException) {
            // Pulsación justo al cerrar.
        }
    }

    private fun intentar(f: () -> Unit) = try {
        f()
    } catch (e: IOException) {
        mqtt.close() // el hilo de lectura avisa
    }

    private companion object {
        const val DIFUSION = "/remoteapp/mobile/broadcast"

        val TECLAS = mapOf(
            Tecla.INICIO to "KEY_HOME", Tecla.ATRAS to "KEY_RETURNS", Tecla.AJUSTES to "KEY_MENU",
            Tecla.ARRIBA to "KEY_UP", Tecla.ABAJO to "KEY_DOWN",
            Tecla.IZQUIERDA to "KEY_LEFT", Tecla.DERECHA to "KEY_RIGHT",
            Tecla.SUBIR_VOLUMEN to "KEY_VOLUMEUP", Tecla.BAJAR_VOLUMEN to "KEY_VOLUMEDOWN",
            Tecla.SILENCIO to "KEY_MUTE", Tecla.ENCENDIDO to "KEY_POWER",
            Tecla.SUBIR_CANAL to "KEY_CHANNELUP", Tecla.BAJAR_CANAL to "KEY_CHANNELDOWN",
            Tecla.REBOBINAR to "KEY_BACK", Tecla.AVANZAR to "KEY_FORWARDS",
        )

        /** Paquete en Google TV → nombre y dirección en VIDAA. */
        val CONOCIDAS = mapOf(
            "com.netflix.ninja" to ("Netflix" to "netflix"),
            "com.google.android.youtube.tv" to ("YouTube" to "youtube"),
            "com.amazon.amazonvideo.livingroom" to ("Prime Video" to "amazon"),
        )
    }
}
