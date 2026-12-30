package mandotv.protocolo

import java.security.MessageDigest

/**
 * Formas de identificarse según la versión de VIDAA. El algoritmo está documentado
 * en los proyectos pyvidaa y vidaa-control (ambos con licencia MIT).
 */
enum class MetodoVidaa { FIJO, ANTIGUO, MEDIO, MODERNO;

    companion object {
        /** Los más probables primero; [version] es el «transport_protocol» de la tele. */
        fun orden(version: Int?) = when {
            version == null || version >= 3290 -> listOf(MODERNO, MEDIO, ANTIGUO, FIJO)
            version >= 3000 -> listOf(MEDIO, MODERNO, ANTIGUO, FIJO)
            else -> listOf(FIJO, ANTIGUO, MEDIO, MODERNO)
        }
    }
}

/** @param cliente nombre con el que la tele nos autoriza y que va en los temas. */
internal data class CredencialesVidaa(val cliente: String, val usuario: String, val clave: String) {
    companion object {
        private const val PATRON = "38D65DC30F45109A369A86FCE866A85B"
        private const val MASCARA = 0x569814772b03a968L

        /** @param mac identificador propio de este mando, con forma de dirección MAC. */
        fun crear(metodo: MetodoVidaa, mac: String, segundos: Long): CredencialesVidaa {
            if (metodo == MetodoVidaa.FIJO) {
                return CredencialesVidaa("mandotv" + mac.replace(":", ""), "hisenseservice", "multimqttservice")
            }
            val usuario = if (metodo == MetodoVidaa.ANTIGUO) segundos else segundos xor MASCARA
            val sufijo = if (metodo == MetodoVidaa.MODERNO) "h!i@s#\$v%i^d&a*a" else "h*i&s%e!r^v0i1c9"
            val resto = segundos.toString().sumOf { it.digitToInt() } % 10
            return CredencialesVidaa(
                cliente = "$mac\$his\$${md5("$PATRON\$$mac").take(6)}_vidaacommon_001",
                usuario = "his\$$usuario",
                clave = md5("$segundos\$${md5("his$resto$sufijo").take(6)}"),
            )
        }

        private fun md5(s: String) = MessageDigest.getInstance("MD5").digest(s.toByteArray())
            .joinToString("") { "%02X".format(it.toInt() and 0xff) }
    }
}

/** Lo que hay que guardar para no volver a pedir el PIN. */
data class PaseVidaa(
    val huella: String,
    val metodo: MetodoVidaa,
    val cliente: String,
    val usuario: String,
    val acceso: String = "",
    val renovacion: String = "",
    val fecha: Long = 0,
)
