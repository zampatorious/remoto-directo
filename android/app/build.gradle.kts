import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "mandotv.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.zampatorious.mandotv"
        minSdk = 26
        targetSdk = 35
        versionCode = 10
        versionName = "1.9"
    }

    lint {
        // El certificado de cliente de VIDAA se incluye a propósito (ver README).
        // Su clave privada es de VIDAA y pública en proyectos MIT; no es un secreto del usuario.
        disable += "PackagedPrivateKey"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}

dependencies {
    implementation(project(":protocolo"))
}
