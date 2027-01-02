package com.malines.app

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.malines.app.ui.AuthScreen
import com.malines.app.ui.GameScreen
import com.malines.app.ui.HomeScreen
import com.malines.app.ui.IntroOverlay
import com.malines.app.ui.LivociaPackDialog
import com.malines.app.ui.LivociaPlayChoiceDialog
import com.malines.app.ui.LocalMlnTheme
import com.malines.app.ui.MalinesTheme
import com.malines.app.ui.MlnColors
import com.malines.app.ui.QuitDialog
import com.malines.app.ui.ServerBrowserScreen
import com.malines.app.ui.SettingsDialog
import com.malines.app.ui.ToastOverlay
import com.malines.app.ui.WelcomeScreen

/**
 * Malines Ungels 1.2.0 — server-driven native Jetpack Compose client.
 * Accounts are provided by Hostaka, servers by the Malines registry.
 * Servers ship presentation packs (theme, fonts, music, intro, sections)
 * into local storage; Origens remains the built-in default style.
 */
class MainActivity : ComponentActivity() {
    private val vm: MalinesViewModel by viewModels()
    private lateinit var music: MusicController

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        setupImmersiveWindow()

        music = MusicController(applicationContext)
        music.setEnabled(vm.audioEnabled)


        vm.consumePendingRestart()

        setContent {
            MalinesTheme(vm.presentationState) {
                val theme = LocalMlnTheme.current
                LaunchedEffect(vm.introOverlay != null) {
                    music.setSuspended(vm.introOverlay != null)
                }
                LaunchedEffect(theme.musicFile?.absolutePath, theme.musicVolume, theme.musicLoop) {
                    music.setTrack(theme.musicFile, theme.musicVolume, theme.musicLoop)
                }
                Box(modifier = Modifier.fillMaxSize()) {
                    MalinesApp(vm, music, onQuit = { finish() })
                    vm.introOverlay?.let { intro ->
                        IntroOverlay(intro, onDismiss = { vm.dismissIntro() })
                    }
                }
            }
        }
    }


    override fun onResume() {
        super.onResume()
        setupImmersiveWindow()
        if (::music.isInitialized) music.resume()
    }

    override fun onPause() {
        super.onPause()
        if (::music.isInitialized) music.pause()
    }

    override fun onDestroy() {
        if (::music.isInitialized) music.release()
        super.onDestroy()
    }

    private fun setupImmersiveWindow() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        WindowCompat.getInsetsController(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }
}

@Composable
private fun MalinesApp(vm: MalinesViewModel, music: MusicController, onQuit: () -> Unit) {
    val lifecycleOwner = LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_RESUME -> music.resume()
                Lifecycle.Event.ON_PAUSE -> music.pause()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(vm.soundOn) {
        music.setEnabled(vm.audioEnabled)
    }

    BackHandler(enabled = vm.screen != Screen.Welcome) {
        when {
            vm.showPlayChoice -> vm.dismissPlayChoice()
            vm.showSettings -> vm.closeSettings()
            vm.showQuit -> vm.dismissQuit()
            vm.screen == Screen.Auth -> vm.showWelcome()
            vm.screen == Screen.ServerBrowser -> vm.backToHome()
            vm.screen == Screen.Game -> vm.leaveGame()
            vm.screen == Screen.Home -> vm.showWelcome()
            else -> Unit
        }
    }

    Box(modifier = Modifier.fillMaxSize().background(MlnColors.Bg)) {
        when (vm.screen) {
            Screen.Welcome -> WelcomeScreen(vm)
            Screen.Auth -> AuthScreen(vm)
            Screen.Home -> HomeScreen(vm)
            Screen.ServerBrowser -> ServerBrowserScreen(vm)
            Screen.Game -> GameScreen(vm)
        }

        // App-level modal overlays
        SettingsDialog(vm)
        QuitDialog(vm, onQuit)
        LivociaPackDialog(vm)
        LivociaPlayChoiceDialog(vm)

        ToastOverlay(vm.toast) { id -> vm.clearToast(id) }
    }

}
