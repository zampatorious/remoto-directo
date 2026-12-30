package mandotv.protocolo

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.math.BigInteger
import java.security.GeneralSecurityException
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.Signature
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.interfaces.RSAPrivateKey
import java.security.interfaces.RSAPublicKey
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Base64

/**
 * Certificado propio de este mando. La tele lo recuerda al emparejar, así que
 * hay que guardarlo: si se pierde, toca emparejar otra vez.
 */
class Identidad(val clave: PrivateKey, val certificado: X509Certificate) {

    fun exportar(): ByteArray {
        val almacen = KeyStore.getInstance("PKCS12")
        almacen.load(null, null)
        almacen.setKeyEntry(ALIAS, clave, CLAVE_ALMACEN, arrayOf(certificado))
        return ByteArrayOutputStream().also { almacen.store(it, CLAVE_ALMACEN) }.toByteArray()
    }

    companion object {
        private const val ALIAS = "mando"

        // No protege nada: el archivo vive en el almacenamiento privado de la app.
        // PKCS12 simplemente exige una contraseña.
        private val CLAVE_ALMACEN = "mando".toCharArray()

        fun importar(datos: ByteArray): Identidad {
            val almacen = KeyStore.getInstance("PKCS12")
            almacen.load(ByteArrayInputStream(datos), CLAVE_ALMACEN)
            return Identidad(
                almacen.getKey(ALIAS, CLAVE_ALMACEN) as PrivateKey,
                almacen.getCertificate(ALIAS) as X509Certificate,
            )
        }

        /** Lee un certificado y su clave RSA en formato PEM, en cualquier orden. */
        fun desdePem(texto: String): Identidad {
            fun bloque(tipo: String) = Regex("-----BEGIN $tipo-----([^-]+)-----END $tipo-----").find(texto)
                ?.let { Base64.getMimeDecoder().decode(it.groupValues[1]) }
            val cert = bloque("CERTIFICATE") ?: throw IOException("Falta el certificado")
            val pkcs8 = bloque("PRIVATE KEY")
                ?: bloque("RSA PRIVATE KEY")?.let {
                    secuencia(entero(BigInteger.ZERO), secuencia(oid(1, 2, 840, 113549, 1, 1, 1), der(0x05)), der(0x04, it))
                }
                ?: throw IOException("Falta la clave privada")
            try {
                val x509 = CertificateFactory.getInstance("X.509")
                    .generateCertificate(ByteArrayInputStream(cert)) as X509Certificate
                val clave = KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(pkcs8))
                if ((clave as RSAPrivateKey).modulus != (x509.publicKey as? RSAPublicKey)?.modulus) {
                    throw IOException("La clave no es la de ese certificado")
                }
                return Identidad(clave, x509)
            } catch (e: GeneralSecurityException) {
                throw IOException("Certificado o clave no válidos", e)
            }
        }

        fun nueva(nombre: String = "mando-tv"): Identidad {
            val par = KeyPairGenerator.getInstance("RSA").apply { initialize(2048) }.generateKeyPair()

            val algoritmo = secuencia(oid(1, 2, 840, 113549, 1, 1, 11), der(0x05)) // sha256WithRSA
            val titular = secuencia(der(0x31, secuencia(oid(2, 5, 4, 3), der(0x0c, nombre.toByteArray()))))
            // Fechas fijas y amplias: muchas teles arrancan con el reloj sin poner en hora.
            val validez = secuencia(
                der(0x17, "200101000000Z".toByteArray()),
                der(0x17, "491231235959Z".toByteArray()),
            )
            val esCa = secuencia(oid(2, 5, 29, 19), der(0x04, secuencia(der(0x01, byteArrayOf(-1)))))
            val cuerpo = secuencia(
                der(0xa0, entero(BigInteger.valueOf(2))), // v3
                entero(BigInteger.valueOf(System.currentTimeMillis())),
                algoritmo,
                titular,
                validez,
                titular,
                par.public.encoded,
                der(0xa3, secuencia(esCa)),
            )
            val firma = Signature.getInstance("SHA256withRSA").run {
                initSign(par.private)
                update(cuerpo)
                sign()
            }
            val cert = secuencia(cuerpo, algoritmo, der(0x03, byteArrayOf(0) + firma))
            val x509 = CertificateFactory.getInstance("X.509")
                .generateCertificate(ByteArrayInputStream(cert)) as X509Certificate
            return Identidad(par.private, x509)
        }

        private fun der(etiqueta: Int, contenido: ByteArray = ByteArray(0)): ByteArray {
            val n = contenido.size
            val cabecera = when {
                n < 0x80 -> byteArrayOf(etiqueta.toByte(), n.toByte())
                n < 0x100 -> byteArrayOf(etiqueta.toByte(), 0x81.toByte(), n.toByte())
                else -> byteArrayOf(etiqueta.toByte(), 0x82.toByte(), (n shr 8).toByte(), n.toByte())
            }
            return cabecera + contenido
        }

        private fun secuencia(vararg partes: ByteArray) =
            der(0x30, partes.fold(ByteArray(0)) { a, b -> a + b })

        private fun entero(v: BigInteger) = der(0x02, v.toByteArray())

        private fun oid(vararg n: Int): ByteArray {
            val salida = ByteArrayOutputStream()
            salida.write(n[0] * 40 + n[1])
            for (v in n.drop(2)) {
                var resto = v ushr 7
                val grupos = mutableListOf(v and 0x7f)
                while (resto > 0) {
                    grupos.add(0, (resto and 0x7f) or 0x80)
                    resto = resto ushr 7
                }
                grupos.forEach(salida::write)
            }
            return der(0x06, salida.toByteArray())
        }
    }
}
