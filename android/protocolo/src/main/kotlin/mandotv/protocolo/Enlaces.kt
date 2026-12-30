package mandotv.protocolo

/**
 * Saca del texto compartido por otra app el enlace que hay que abrir en la tele,
 * en la forma que entienden las versiones de tele de Netflix y YouTube.
 */
fun enlaceParaTv(compartido: String): String? {
    val url = Regex("""https?://\S+""", RegexOption.IGNORE_CASE).find(compartido)
        ?.value?.trimEnd('.', ',', ')', '"', '\'', '>') ?: return null
    val partes = Regex("""https?://([^/?#]+)([^?#]*)(?:\?([^#]*))?.*""", RegexOption.IGNORE_CASE)
        .matchEntire(url) ?: return url
    val servidor = partes.groupValues[1].lowercase()
    val ruta = partes.groupValues[2]
    fun es(dominio: String) = servidor == dominio || servidor.endsWith(".$dominio")

    if (es("netflix.com")) {
        Regex("""/(title|watch)/(\d+)""").find(ruta)?.let {
            return "https://www.netflix.com/${it.groupValues[1]}/${it.groupValues[2]}"
        }
    }
    val video = when {
        es("youtu.be") -> Regex("""^/([\w-]+)""").find(ruta)
        es("youtube.com") -> Regex("""^/(?:shorts|live)/([\w-]+)""").find(ruta)
        else -> null
    }
    return video?.let { "https://www.youtube.com/watch?v=${it.groupValues[1]}" } ?: url
}
