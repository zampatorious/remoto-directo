package mandotv.app

import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputFilter
import android.text.InputType
import android.util.Log
import android.view.GestureDetector
import android.view.HapticFeedbackConstants
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.FutureTask
import mandotv.protocolo.Buscador
import mandotv.protocolo.CodigoIncorrecto
import mandotv.protocolo.ControlTv
import mandotv.protocolo.Destino
import mandotv.protocolo.Emparejador
import mandotv.protocolo.HaceFaltaCertificado
import mandotv.protocolo.HaceFaltaEmparejar
import mandotv.protocolo.Identidad
import mandotv.protocolo.Opcion
import mandotv.protocolo.OyenteTv
import mandotv.protocolo.Pulsacion
import mandotv.protocolo.SesionTv
import mandotv.protocolo.SesionVidaa
import mandotv.protocolo.Tecla
import mandotv.protocolo.Volumen
import mandotv.protocolo.enlaceParaTv

class MandoActivity : Activity() {
    private lateinit var datos: Datos
    private lateinit var red: Red
    private val ui = Handler(Looper.getMainLooper())
    private val hilo = Executors.newSingleThreadExecutor()

    /** Cambia al empezar algo nuevo o salir; lo que llegue de un intento anterior se descarta. */
    private var intento = 0
    private var sesion: ControlTv? = null
    private var appsTele = emptyList<Opcion>()
    private var entradas = emptyList<Opcion>()
    private var emparejador: Emparejador? = null
    private var dialogo: AlertDialog? = null
    private var reintentos = 0
    /** Mostrando el emparejamiento de una tele VIDAA (botón de PIN visible). */
    private var emparejandoVidaa = false
    private var enPrimerPlano = false
    /** El servicio que mantiene viva la conexión al cambiar de app está en marcha. */
    private var servicioVivo = false

    /** Película o vídeo compartido desde otra app, a la espera de que la tele esté lista. */
    private var pendiente: String? = null

    private val panelBuscar by lazy { findViewById<View>(R.id.panelBuscar) }
    private val panelMando by lazy { findViewById<View>(R.id.panelMando) }
    private val estado by lazy { findViewById<TextView>(R.id.estado) }
    private val progreso by lazy { findViewById<View>(R.id.progreso) }
    private val lista by lazy { findViewById<LinearLayout>(R.id.lista) }
    private val nombreTv by lazy { findViewById<TextView>(R.id.nombreTv) }
    private val volumen by lazy { findViewById<TextView>(R.id.volumen) }

    override fun onCreate(guardado: Bundle?) {
        super.onCreate(guardado)
        setContentView(R.layout.activity_mando)
        respetarBarras(findViewById(R.id.raiz))
        datos = Datos(this)
        red = Red(this)

        findViewById<View>(R.id.buscar).setOnClickListener { buscar() }
        findViewById<View>(R.id.ip).setOnClickListener { pedirIp() }
        findViewById<View>(R.id.repartir).setOnClickListener {
            startActivity(Intent(this, PuenteActivity::class.java))
        }
        findViewById<View>(R.id.cambiar).setOnClickListener { buscar(conectarSiHayUna = false) }

        // Las flechas, el volumen y los canales se repiten al dejar el dedo puesto.
        mapOf(
            R.id.arriba to Tecla.ARRIBA, R.id.abajo to Tecla.ABAJO,
            R.id.izquierda to Tecla.IZQUIERDA, R.id.derecha to Tecla.DERECHA,
            R.id.volMas to Tecla.SUBIR_VOLUMEN, R.id.volMenos to Tecla.BAJAR_VOLUMEN,
            R.id.canalMas to Tecla.SUBIR_CANAL, R.id.canalMenos to Tecla.BAJAR_CANAL,
        ).forEach { (id, tecla) -> repetir(findViewById(id), tecla) }
        mapOf(
            R.id.ok to Tecla.OK, R.id.atras to Tecla.ATRAS, R.id.inicio to Tecla.INICIO,
            R.id.encendido to Tecla.ENCENDIDO, R.id.silencio to Tecla.SILENCIO,
            R.id.play to Tecla.PLAY_PAUSA, R.id.rebobinar to Tecla.REBOBINAR,
            R.id.avanzar to Tecla.AVANZAR, R.id.ajustes to Tecla.AJUSTES,
        ).forEach { (id, tecla) -> pulsar(findViewById(id), tecla) }
        for ((id, i) in listOf(R.id.netflix to 0, R.id.youtube to 1)) {
            findViewById<View>(id).setOnClickListener { sesion?.abrirApp(APPS_CONOCIDAS[i].paquete) }
        }
        findViewById<View>(R.id.modo).setOnClickListener { datos.tactil = !datos.tactil; aplicarModo() }
        prepararTactil()
        aplicarModo()
        findViewById<View>(R.id.apps).setOnClickListener { apps() }
        findViewById<View>(R.id.entrada).setOnClickListener { cambiarEntrada() }
        findViewById<View>(R.id.pin).setOnClickListener { pedirPin(false) }
        findViewById<View>(R.id.certificado).setOnClickListener { elegirCertificado() }
        findViewById<View>(R.id.teclado).setOnClickListener { escribir() }
        findViewById<View>(R.id.numeros).setOnClickListener { numeros() }
        orientar(resources.configuration)
        if (cerrarSiPiden(intent)) return
        // Al volver desde «recientes» o girar, Android repite el mismo intent: ya está atendido.
        if (guardado == null && intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) recibir(intent)
    }

    override fun onNewIntent(nuevo: Intent) {
        super.onNewIntent(nuevo)
        if (cerrarSiPiden(nuevo)) return
        recibir(nuevo)
        if (panelMando.visibility == View.VISIBLE && sesion != null) enviarPendiente()
    }

    override fun onStart() {
        super.onStart()
        enPrimerPlano = true
        // Si seguimos conectados tras cambiar de app, no reconectamos: la sesión se mantuvo viva.
        if (sesion != null) return
        reintentos = 0
        datos.ultima?.let { conectar(it) } ?: buscar()
    }

    override fun onStop() {
        super.onStop()
        enPrimerPlano = false
        // No cerramos la sesión al pasar a segundo plano: así sigue conectada al cambiar de app.
        // Solo soltamos cualquier diálogo abierto para no dejarlo colgado.
        dialogo?.dismiss()
        dialogo = null
    }

    /** Arranca el servicio en primer plano para que el sistema no congele ni mate la conexión. */
    private fun mantenerViva() {
        if (servicioVivo || !enPrimerPlano) return // iniciar un servicio en primer plano exige estarlo
        try {
            startForegroundService(Intent(this, MandoService::class.java))
            servicioVivo = true
        } catch (_: Exception) {
        }
    }

    private fun soltar() {
        if (!servicioVivo) return
        try {
            stopService(Intent(this, MandoService::class.java))
        } catch (_: Exception) {
        }
        servicioVivo = false
    }

    /** El botón «Desconectar» del aviso: suelta la tele y cierra la app. */
    private fun cerrarSiPiden(i: Intent): Boolean {
        if (!i.getBooleanExtra(MandoService.CERRAR, false)) return false
        soltar()
        sesion?.let { s -> Thread { runCatching { s.close() } }.start() }
        sesion = null
        finishAndRemoveTask()
        return true
    }

    override fun onDestroy() {
        super.onDestroy()
        // Al cerrar la app de verdad sí soltamos la tele (no solo al cambiar de app).
        soltar()
        sesion?.let { s -> Thread { runCatching { s.close() } }.start() }
        sesion = null
        hilo.shutdown()
    }

    override fun onConfigurationChanged(c: Configuration) {
        super.onConfigurationChanged(c)
        orientar(c)
    }

    /** En horizontal, los dos bloques del mando van uno al lado del otro. */
    private fun orientar(c: Configuration) {
        val apaisado = c.screenWidthDp > c.screenHeightDp && c.screenWidthDp >= 560
        findViewById<LinearLayout>(R.id.bloques).orientation =
            if (apaisado) LinearLayout.HORIZONTAL else LinearLayout.VERTICAL
        val ancho = if (apaisado) LinearLayout.LayoutParams(0, -2, 1f) else LinearLayout.LayoutParams(-1, -2)
        for (id in listOf(R.id.bloque1, R.id.bloque2)) {
            findViewById<View>(id).layoutParams = LinearLayout.LayoutParams(ancho)
        }
        val maximo = ((if (apaisado) 960 else 480) * resources.displayMetrics.density).toInt()
        val pantalla = (c.screenWidthDp * resources.displayMetrics.density).toInt()
        for (panel in listOf(panelBuscar, panelMando)) {
            panel.layoutParams = (panel.layoutParams as FrameLayout.LayoutParams).apply { width = minOf(maximo, pantalla) }
        }
    }

    // ---------- Buscar y conectar ----------

    private fun abandonar(): Int {
        ui.removeCallbacksAndMessages(null)
        dialogo?.dismiss()
        dialogo = null
        sesion?.close()
        sesion = null
        appsTele = emptyList()
        entradas = emptyList()
        volumen.text = ""
        nombreTv.setText(R.string.tele)
        cerrarEmparejador()
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        return ++intento
    }

    /** Hace [trabajo] fuera de la interfaz y entrega el resultado si sigue interesando. */
    private fun <T> enRed(n: Int, trabajo: () -> T, alTerminar: (Result<T>) -> Unit) = hilo.execute {
        val r = runCatching(trabajo)
        runOnUiThread {
            if (n == intento) alTerminar(r)
            else (r.getOrNull() as? AutoCloseable)?.let { Thread { it.close() }.start() }
        }
    }

    private fun mostrarBusqueda(texto: String, ocupado: Boolean) {
        panelMando.visibility = View.GONE
        panelBuscar.visibility = View.VISIBLE
        lista.removeAllViews()
        findViewById<View>(R.id.certificado).visibility = View.GONE
        emparejandoVidaa = false
        findViewById<View>(R.id.pin).visibility = View.GONE
        estado.text = texto
        progreso.visibility = if (ocupado) View.VISIBLE else View.GONE
    }

    private class Hallazgo(val teles: List<Destino>, val hayRed: Boolean)

    private fun buscar(conectarSiHayUna: Boolean = true) {
        val n = abandonar()
        mostrarBusqueda(getString(R.string.buscando), true)
        enRed(n, {
            val locales = Buscador.direccionesLocales()
            val conVidaa = FutureTask {
                Buscador.buscar(Destino.PUERTO_VIDAA, locales, red::crearSocket).map { Destino.directo(it, vidaa = true) }
            }
            Thread(conVidaa).start()
            val conGoogle = Buscador.buscar(Destino.PUERTO_MANDO, locales, red::crearSocket).map { Destino.directo(it) }
            val teles = (conGoogle + conVidaa.get()).ifEmpty {
                red.puertasDeEnlace()
                    .flatMap { listOf(Destino.puente(it), Destino.puente(it, vidaa = true)) }
                    .filter { Buscador.puenteConTele(it.host, it.puertoMando, red::crearSocket) }
            }
            Hallazgo(teles, locales.isNotEmpty())
        }) { r ->
            val h = r.getOrDefault(Hallazgo(emptyList(), hayRed = false))
            if (h.teles.size == 1 && conectarSiHayUna) {
                conectar(h.teles[0], buscarSiFalla = false)
                return@enRed
            }
            mostrarBusqueda(
                getString(
                    when {
                        h.teles.isNotEmpty() -> R.string.elige_tele
                        h.hayRed -> R.string.no_encontrada
                        else -> R.string.sin_wifi
                    },
                ),
                false,
            )
            for (d in h.teles) {
                lista.addView(Button(this, null, 0, R.style.Boton_Principal).apply {
                    text = getString(if (d.porPuente) R.string.tele_por_puente else R.string.tele_en, d.host)
                    setOnClickListener { conectar(d, buscarSiFalla = false) }
                }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(8) })
            }
        }
    }

    private fun conectar(d: Destino, buscarSiFalla: Boolean = true, recienEmparejada: Boolean = false) {
        val n = abandonar()
        mostrarBusqueda(getString(R.string.conectando), true)
        enRed(n, {
            if (d.vidaa) {
                SesionVidaa(
                    datos.certificadoVidaa, d, datos.mac, datos.pases, datos.certificadoVidaaEsPropio,
                    Avisos(n, d), datos::guardarPase, red::crearSocket,
                )
            } else {
                SesionTv(datos.identidad, d, datos.huellas, Avisos(n, d), recienEmparejada, red::crearSocket)
            }
        }) { r ->
            r.onSuccess {
                sesion = it
                if (it is SesionTv) datos.recordarHuella(it.huellaTv)
                datos.ultima = d
                it.empezar()
            }.onFailure { e ->
                when {
                    e is HaceFaltaEmparejar && !recienEmparejada -> emparejar(d)
                    e is HaceFaltaCertificado -> {
                        mostrarBusqueda(getString(R.string.falta_certificado), false)
                        findViewById<View>(R.id.certificado).visibility = View.VISIBLE
                    }
                    buscarSiFalla -> buscar() // puede haber cambiado de IP
                    else -> mostrarBusqueda(getString(R.string.no_conecta), false)
                }
            }
        }
    }

    private inner class Avisos(private val n: Int, private val destino: Destino) : OyenteTv {
        private fun siVigente(f: () -> Unit) = runOnUiThread { if (n == intento) f() }

        override fun listo(encendida: Boolean) = siVigente {
            reintentos = 0
            emparejandoVidaa = false
            findViewById<View>(R.id.pin).visibility = View.GONE
            dialogo?.dismiss()
            panelBuscar.visibility = View.GONE
            panelMando.visibility = View.VISIBLE
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            mantenerViva() // que la conexión aguante aunque el usuario cambie de app
            enviarPendiente()
        }

        override fun modelo(nombre: String) = siVigente {
            nombreTv.text = nombre.ifEmpty { getString(R.string.tele) }
        }

        override fun appEnPantalla(paquete: String, nombre: String) = siVigente {
            if (destino.vidaa || esDelSistema(paquete)) return@siVigente
            val app = AppTv(
                APPS_CONOCIDAS.find { it.paquete == paquete }?.nombre ?: nombre.ifEmpty { paquete },
                paquete,
            )
            val vistas = datos.appsVistas
            if (app !in vistas) datos.appsVistas = vistas.filter { it.paquete != paquete } + app
        }

        override fun volumen(v: Volumen) = siVigente {
            volumen.text = when {
                v.silencio -> getString(R.string.en_silencio)
                v.maximo > 0 -> getString(R.string.nivel_volumen, v.nivel)
                else -> ""
            }
        }

        override fun pideCodigo(anteriorIncorrecto: Boolean) = siVigente { emparejarVidaa(anteriorIncorrecto) }

        override fun apps(instaladas: List<Opcion>) = siVigente { appsTele = instaladas }

        override fun entradas(lista: List<Opcion>) = siVigente { entradas = lista }

        override fun desconectada(error: IOException) = siVigente {
            if (error is HaceFaltaEmparejar) {
                emparejar(destino)
            } else if (reintentos++ < 3) {
                val m = abandonar()
                mostrarBusqueda(getString(R.string.reconectando), true)
                ui.postDelayed({ if (m == intento) conectar(destino) }, 1000)
            } else {
                abandonar()
                soltar() // no hay conexión que mantener
                mostrarBusqueda(getString(R.string.no_conecta), false)
            }
        }
    }

    // ---------- Emparejar ----------

    private fun cerrarEmparejador() {
        emparejador?.let { e -> Thread { e.close() }.start() }
        emparejador = null
    }

    private fun emparejar(d: Destino) {
        val n = abandonar()
        mostrarBusqueda(getString(R.string.pidiendo_codigo), true)
        enRed(n, {
            val nombre = "${Build.MANUFACTURER} ${Build.MODEL}"
            val e = Emparejador(datos.identidad, d, nombre, red::crearSocket)
            try {
                e.apply { iniciar() }
            } catch (x: IOException) {
                e.close()
                throw x
            }
        }) { r ->
            r.onSuccess { emparejador = it; pedirCodigo(n, d) }
                .onFailure { mostrarBusqueda(getString(R.string.no_empareja), false) }
        }
    }

    private fun pedirCodigo(n: Int, d: Destino, error: String? = null) {
        val campo = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS or
                InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            filters = arrayOf(InputFilter.LengthFilter(6), InputFilter.AllCaps())
            hint = "A1B2C3"
            textSize = 28f
            letterSpacing = 0.3f
            textAlignment = View.TEXT_ALIGNMENT_CENTER
        }
        mostrarDialogo(
            AlertDialog.Builder(this)
                .setTitle(R.string.codigo_titulo)
                .setMessage(error ?: getString(R.string.codigo_ayuda))
                .setView(enmarcar(campo))
                .setPositiveButton(R.string.emparejar) { _, _ ->
                    val e = emparejador ?: return@setPositiveButton
                    val codigo = campo.text.toString().trim()
                    enRed(n, { e.terminar(codigo) }) { r ->
                        val fallo = r.exceptionOrNull()
                        when {
                            fallo == null -> conectar(d, buscarSiFalla = false, recienEmparejada = true)
                            fallo is CodigoIncorrecto -> pedirCodigo(n, d, getString(R.string.codigo_malo))
                            else -> {
                                cerrarEmparejador()
                                mostrarBusqueda(getString(R.string.no_empareja), false)
                            }
                        }
                    }
                }
                .setNegativeButton(android.R.string.cancel) { _, _ ->
                    abandonar()
                    mostrarBusqueda(getString(R.string.sin_emparejar), false)
                }
                .setCancelable(false),
            campo,
        )
    }

    /** Deja a la vista el botón de PIN y abre el cuadro para escribirlo. */
    private fun emparejarVidaa(mal: Boolean) {
        emparejandoVidaa = true
        dialogo?.dismiss()
        panelMando.visibility = View.GONE
        panelBuscar.visibility = View.VISIBLE
        lista.removeAllViews()
        findViewById<View>(R.id.certificado).visibility = View.GONE
        findViewById<View>(R.id.pin).visibility = View.VISIBLE
        progreso.visibility = View.GONE
        estado.text = getString(if (mal) R.string.pin_malo else R.string.escribe_pin)
        pedirPin(mal)
    }

    /** PIN de cuatro cifras de las teles VIDAA. */
    private fun pedirPin(mal: Boolean) {
        val campo = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER
            filters = arrayOf(InputFilter.LengthFilter(4))
            hint = "1234"
            textSize = 28f
            letterSpacing = 0.3f
            textAlignment = View.TEXT_ALIGNMENT_CENTER
        }
        mostrarDialogo(
            AlertDialog.Builder(this)
                .setTitle(R.string.codigo_titulo)
                .setMessage(if (mal) R.string.pin_malo else R.string.pin_ayuda)
                .setView(enmarcar(campo))
                .setPositiveButton(R.string.emparejar) { _, _ ->
                    val s = sesion as? SesionVidaa
                    if (s != null) {
                        s.enviarCodigo(campo.text.toString())
                    } else {
                        // Se cayó la conexión: hay que reconectar para que salga un código nuevo.
                        avisar(R.string.pin_sin_conexion)
                        buscar()
                    }
                }
                // Sin botón de cancelar: el cuadro se cierra con Atrás y el botón de PIN sigue visible.
                .setNegativeButton(android.R.string.cancel, null),
            campo,
        )
    }

    private fun elegirCertificado() {
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        try {
            @Suppress("DEPRECATION") // La alternativa obliga a traer AndroidX.
            startActivityForResult(i, PEDIR_CERTIFICADO)
        } catch (e: ActivityNotFoundException) {
            avisar(R.string.certificado_malo)
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(peticion: Int, resultado: Int, d: Intent?) {
        if (peticion != PEDIR_CERTIFICADO || resultado != RESULT_OK || d == null) return
        val varios = d.clipData
        val archivos = if (varios != null) (0 until varios.itemCount).map { varios.getItemAt(it).uri } else listOfNotNull(d.data)
        try {
            val texto = archivos.joinToString("\n") { uri ->
                contentResolver.openInputStream(uri)!!.reader().use { lector ->
                    val trozo = CharArray(64 * 1024) // de sobra para un certificado
                    var n = 0
                    while (n < trozo.size) {
                        val leidos = lector.read(trozo, n, trozo.size - n)
                        if (leidos < 0) break
                        n += leidos
                    }
                    String(trozo, 0, n)
                }
            }
            datos.certificadoVidaa = Identidad.desdePem(texto)
            avisar(R.string.certificado_bien)
        } catch (e: Exception) {
            Log.w("MandoTv", "No se pudo importar el certificado", e)
            avisar(R.string.certificado_malo)
        }
    }

    private fun pedirIp() {
        val campo = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_PHONE
            hint = "192.168.1.50"
        }
        mostrarDialogo(
            AlertDialog.Builder(this)
                .setTitle(R.string.escribir_ip)
                .setMessage(R.string.ip_ayuda)
                .setView(enmarcar(campo))
                .setPositiveButton(R.string.conectar) { _, _ ->
                    val ip = campo.text.toString().trim()
                    val valida = ip.split('.').let { p -> p.size == 4 && p.all { it.toIntOrNull() in 0..255 } }
                    if (valida) conectarPorIp(ip) else avisar(R.string.ip_mala)
                }
                .setNegativeButton(android.R.string.cancel, null),
            campo,
        )
    }

    private fun conectarPorIp(ip: String) {
        val n = abandonar()
        mostrarBusqueda(getString(R.string.conectando), true)
        enRed(n, { Buscador.responde(ip, Destino.PUERTO_VIDAA, red::crearSocket, 2000) }) { r ->
            conectar(Destino.directo(ip, vidaa = r.getOrDefault(false)), buscarSiFalla = false)
        }
    }

    // ---------- Mando ----------

    private fun cambiarEntrada() {
        if (entradas.isEmpty()) {
            sesion?.tecla(Tecla.ENTRADA)
            return
        }
        val lista = entradas
        mostrarDialogo(
            AlertDialog.Builder(this).setTitle(R.string.entrada)
                .setItems(lista.map { it.nombre }.toTypedArray()) { _, i -> sesion?.cambiarEntrada(lista[i].id) }
                .setNegativeButton(android.R.string.cancel, null),
        )
    }

    /** Enseña la cruceta o el panel táctil según la preferencia, y ajusta el texto del botón. */
    private fun aplicarModo() {
        val tactil = datos.tactil
        findViewById<View>(R.id.cruceta).visibility = if (tactil) View.GONE else View.VISIBLE
        findViewById<View>(R.id.tactil).visibility = if (tactil) View.VISIBLE else View.GONE
        (findViewById<Button>(R.id.modo)).setText(if (tactil) R.string.modo_botones else R.string.modo_tactil)
    }

    /** Panel táctil: deslizar manda flechas; tocar, OK. Como un mando de dedo. */
    private fun prepararTactil() {
        val zona = findViewById<View>(R.id.tactil)
        val gestos = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onDown(e: MotionEvent) = true
            override fun onSingleTapUp(e: MotionEvent): Boolean {
                zona.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                sesion?.tecla(Tecla.OK)
                return true
            }
            override fun onLongPress(e: MotionEvent) {
                zona.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
                sesion?.tecla(Tecla.OK, Pulsacion.MANTENER)
                sesion?.tecla(Tecla.OK, Pulsacion.SOLTAR)
            }
            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                val dx = e2.x - (e1?.x ?: e2.x)
                val dy = e2.y - (e1?.y ?: e2.y)
                if (kotlin.math.abs(dx) < 40 && kotlin.math.abs(dy) < 40) return false
                val tecla = if (kotlin.math.abs(dx) > kotlin.math.abs(dy)) {
                    if (dx > 0) Tecla.DERECHA else Tecla.IZQUIERDA
                } else {
                    if (dy > 0) Tecla.ABAJO else Tecla.ARRIBA
                }
                zona.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                sesion?.tecla(tecla)
                return true
            }
        })
        zona.setOnTouchListener { _, e -> gestos.onTouchEvent(e) }
    }

    private fun pulsar(v: View, tecla: Int) {
        v.setOnClickListener {
            it.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
            sesion?.tecla(tecla)
        }
        if (tecla != Tecla.OK && tecla != Tecla.INICIO && tecla != Tecla.ENCENDIDO) return
        // Pulsación larga de verdad: la tele abre menús al mantener OK, Inicio o Encendido.
        var mantenida = false
        v.setOnLongClickListener {
            mantenida = true
            sesion?.tecla(tecla, Pulsacion.MANTENER)
            true
        }
        v.setOnTouchListener { _, e ->
            if (mantenida && (e.actionMasked == MotionEvent.ACTION_UP || e.actionMasked == MotionEvent.ACTION_CANCEL)) {
                mantenida = false
                sesion?.tecla(tecla, Pulsacion.SOLTAR)
            }
            false
        }
    }

    private fun repetir(v: View, tecla: Int) {
        // El clic normal queda para TalkBack y teclados; con el dedo manda el toque.
        v.setOnClickListener { sesion?.tecla(tecla) }
        val otra = object : Runnable {
            override fun run() {
                sesion?.tecla(tecla)
                v.postDelayed(this, 120)
            }
        }
        v.setOnTouchListener { _, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    v.isPressed = true
                    v.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
                    sesion?.tecla(tecla)
                    v.postDelayed(otra, 450)
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    v.isPressed = false
                    v.removeCallbacks(otra)
                }
            }
            true
        }
    }

    /** Las teclas de volumen del móvil suben y bajan la tele. */
    override fun dispatchKeyEvent(e: KeyEvent): Boolean {
        val tecla = when (e.keyCode) {
            KeyEvent.KEYCODE_VOLUME_UP -> Tecla.SUBIR_VOLUMEN
            KeyEvent.KEYCODE_VOLUME_DOWN -> Tecla.BAJAR_VOLUMEN
            else -> return super.dispatchKeyEvent(e)
        }
        val s = sesion ?: return super.dispatchKeyEvent(e)
        if (e.action == KeyEvent.ACTION_DOWN) s.tecla(tecla)
        return true
    }

    private fun escribir() {
        if (sesion?.texto("") == false) {
            avisar(R.string.texto_no)
            return
        }
        val campo = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT
            imeOptions = EditorInfo.IME_ACTION_DONE
            hint = getString(R.string.texto_pista)
        }
        mostrarDialogo(
            AlertDialog.Builder(this)
                .setTitle(R.string.escribir)
                .setMessage(R.string.texto_ayuda)
                .setView(enmarcar(campo))
                .setPositiveButton(R.string.enviar) { _, _ -> sesion?.texto(campo.text.toString()) }
                .setNeutralButton(R.string.borrar) { _, _ -> repeat(30) { sesion?.tecla(Tecla.BORRAR) } }
                .setNegativeButton(android.R.string.cancel, null),
            campo,
        )
    }

    private fun numeros() {
        val rejilla = GridLayout(this).apply { columnCount = 3 }
        for (n in listOf(1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, null)) {
            val v = if (n == null) View(this) else Button(this, null, 0, R.style.Boton_Texto).apply {
                text = n.toString()
                pulsar(this, Tecla.NUMERO_0 + n)
            }
            rejilla.addView(v, GridLayout.LayoutParams().apply {
                width = 0
                height = dp(56)
                columnSpec = GridLayout.spec(GridLayout.UNDEFINED, 1f)
                setMargins(dp(4), dp(4), dp(4), dp(4))
            })
        }
        mostrarDialogo(
            AlertDialog.Builder(this).setTitle(R.string.canal).setView(enmarcar(rejilla))
                .setPositiveButton(R.string.cerrar, null),
        )
    }

    // ---------- Apps y películas ----------

    private fun apps() {
        // VIDAA da la lista de verdad; en Google TV se usa lo aprendido.
        val vidaa = sesion is SesionVidaa
        val vistas = if (vidaa) appsTele.map { AppTv(it.nombre, it.id) } else datos.appsVistas
            .sortedBy { it.nombre.lowercase() }
        val otras = if (vidaa) emptyList() else APPS_CONOCIDAS.filter { c -> vistas.none { it.paquete == c.paquete } }
        val columna = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(8), dp(20), dp(8))
        }
        fun titulo(id: Int) = columna.addView(TextView(this).apply {
            setText(id)
            setTextColor(getColor(R.color.suave))
            setPadding(0, dp(14), 0, dp(4))
        })
        titulo(
            when {
                !vidaa -> R.string.apps_ayuda
                vistas.isEmpty() -> R.string.apps_sin_lista
                else -> R.string.apps_vidaa
            },
        )
        if (vistas.isNotEmpty()) {
            titulo(if (vidaa) R.string.apps_instaladas else R.string.apps_vistas)
            vistas.forEach { columna.addView(fila(it)) }
        }
        if (otras.isNotEmpty()) titulo(R.string.apps_otras)
        otras.forEach { columna.addView(fila(it)) }
        mostrarDialogo(
            AlertDialog.Builder(this).setTitle(R.string.apps)
                .setView(ScrollView(this).apply { addView(columna) })
                .setPositiveButton(R.string.cerrar, null),
        )
    }

    private fun fila(app: AppTv) = LinearLayout(this).apply {
        addView(Button(context, null, 0, R.style.Boton_Texto).apply {
            text = app.nombre
            setOnClickListener {
                sesion?.abrirApp(app.paquete)
                dialogo?.dismiss()
            }
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(0, dp(4), 0, dp(4)) })
        val movil = APPS_CONOCIDAS.find { it.paquete == app.paquete }?.movil
        val abrir = movil?.let { packageManager.getLaunchIntentForPackage(it) }
        if (abrir != null) {
            addView(Button(context, null, 0, R.style.Boton_Principal).apply {
                setText(R.string.elegir)
                setOnClickListener {
                    avisar(R.string.elegir_ayuda)
                    startActivity(abrir)
                }
            }, LinearLayout.LayoutParams(-2, -2).apply { setMargins(dp(8), dp(4), 0, dp(4)) })
        }
    }

    private fun recibir(i: Intent) {
        if (i.action != Intent.ACTION_SEND) return
        pendiente = enlaceParaTv(i.getStringExtra(Intent.EXTRA_TEXT).orEmpty())
        if (pendiente == null) avisar(R.string.sin_enlace)
    }

    private fun enviarPendiente() {
        val enlace = pendiente ?: return
        pendiente = null
        val exacto = sesion?.abrirEnlace(enlace) ?: return
        avisar(if (exacto) R.string.enviado else R.string.enviado_app)
    }

    // ---------- Utilidades ----------

    private fun mostrarDialogo(b: AlertDialog.Builder, foco: View? = null) {
        dialogo?.dismiss()
        dialogo = b.create().apply {
            if (foco != null) window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE)
            show()
        }
        foco?.requestFocus()
    }

    private fun enmarcar(v: View) = FrameLayout(this).apply {
        setPadding(dp(20), dp(8), dp(20), 0)
        addView(v)
    }

    private fun avisar(texto: Int) = Toast.makeText(this, texto, Toast.LENGTH_LONG).show()

    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

    private companion object { const val PEDIR_CERTIFICADO = 1 }
}
