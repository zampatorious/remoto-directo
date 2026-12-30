package mandotv.app

import android.os.Build
import android.view.View
import android.view.WindowInsets

/** Android 15 dibuja la app bajo las barras del sistema: se deja su hueco. */
fun respetarBarras(v: View) {
    if (Build.VERSION.SDK_INT < 30) return
    v.setOnApplyWindowInsetsListener { vista, i ->
        val b = i.getInsets(
            WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime(),
        )
        vista.setPadding(b.left, b.top, b.right, b.bottom)
        WindowInsets.CONSUMED
    }
}
