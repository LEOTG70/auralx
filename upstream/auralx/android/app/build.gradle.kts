plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// The installed app points at the deployed web app:
//   gradle :app:assembleRelease -PAURALX_URL=https://auralx.example.com/
val auralxUrl: String = (project.findProperty("AURALX_URL") as String?)
    ?: "https://auralx.nxbots.workers.dev/"

android {
    namespace = "com.muzii.auralx"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.muzii.auralx"
        minSdk = 26
        targetSdk = 35
        versionCode = 15
        versionName = "1.4.1"

        buildConfigField("String", "AURALX_URL", "\"$auralxUrl\"")

        vectorDrawables { useSupportLibrary = true }
    }

    signingConfigs {
        // Populated from CI secrets when present; otherwise the workflow ships a
        // debug-signed muzii.apk so the artifact is always installable.
        create("release") {
            val keystorePath = System.getenv("AURALX_KEYSTORE_FILE")
            if (keystorePath != null) {
                storeFile = file(keystorePath)
                storePassword = System.getenv("AURALX_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("AURALX_KEY_ALIAS")
                keyPassword = System.getenv("AURALX_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (signingConfigs.getByName("release").storeFile != null) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources.excludes += "/META-INF/{AL2.0,LGPL2.1}"
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.10.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.media:media:1.7.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
