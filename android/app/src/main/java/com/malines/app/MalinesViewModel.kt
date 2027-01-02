package com.malines.app

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.malines.app.data.ActionReceipt
import com.malines.app.data.ApiException
import com.malines.app.data.ContentCacheStats
import com.malines.app.data.GameAction
import com.malines.app.data.GameSession
import com.malines.app.data.GameSessionState
import com.malines.app.data.HostakaUser
import com.malines.app.data.IntroOverlayState
import com.malines.app.data.LivociaPackStore
import com.malines.app.data.PackDownloadState
import com.malines.app.data.isLivociaId
import com.malines.app.data.isLivociaServer
import com.malines.app.data.MalinesApi
import com.malines.app.data.Preferences
import com.malines.app.data.PresentationSpec
import com.malines.app.data.ResolvedPresentation
import com.malines.app.data.ServerContentStore
import com.malines.app.data.ServerDetailState
import com.malines.app.data.ServerInfo
import com.malines.app.data.ServerListState
import com.malines.app.data.ToastEvent
import com.malines.app.data.buildActionPayload
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File

enum class Screen { Welcome, Auth, Home, ServerBrowser, Game }

enum class AuthStep { Login, Register, TwoFactor, RegisterCode, Forgot, Reset }

enum class GameTab(val title: String) { Map("Map"), Overview("Overview"), Actions("Actions"), Server("Server") }

class MalinesViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = Preferences(app)
    private val api = MalinesApi()
    private val contentStore = ServerContentStore(app)
    private val packStore = LivociaPackStore(app)
    private val emailRegex = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$")
    private var toastCounter = 0L
    private var pendingToken: String = ""
    private var pendingEmail: String = ""
    private var presentationGeneration = 0L
    private var introShownForEntry = false

    var screen by mutableStateOf(Screen.Welcome)
        private set

    var authUser by mutableStateOf<HostakaUser?>(null)
        private set

    var authStep by mutableStateOf(AuthStep.Login)
        private set

    var authBusy by mutableStateOf(false)
        private set

    var authError by mutableStateOf<String?>(null)
        private set

    var authNotice by mutableStateOf<String?>(null)
        private set

    var pendingEmailHint by mutableStateOf("")
        private set

    var authEmail by mutableStateOf("")
        private set

    var soundOn by mutableStateOf(prefs.soundOn)
        private set

    var lastServer by mutableStateOf<ServerInfo?>(null)
        private set

    var serverListState by mutableStateOf(ServerListState())
        private set

    var selectedServerId by mutableStateOf<String?>(null)
        private set

    var serverDetailState by mutableStateOf(ServerDetailState())
        private set

    var activeServer by mutableStateOf<ServerInfo?>(null)
        private set

    var gameSessionState by mutableStateOf(GameSessionState())
        private set

    var actionSubmitting by mutableStateOf(false)
        private set

    var actionReceipts by mutableStateOf<List<ActionReceipt>>(emptyList())
        private set

    var showSettings by mutableStateOf(false)
        private set

    var showQuit by mutableStateOf(false)
        private set

    var toast by mutableStateOf<ToastEvent?>(null)
        private set

    var presentationState by mutableStateOf(ResolvedPresentation.origens())
        private set

    var contentCacheStats by mutableStateOf(ContentCacheStats())
        private set

    var introOverlay by mutableStateOf<IntroOverlayState?>(null)
        private set

    var musicOn by mutableStateOf(prefs.musicOn)
        private set

    var language by mutableStateOf(prefs.language)
        private set

    var packDownload by mutableStateOf<PackDownloadState?>(null)
        private set

    var packServer by mutableStateOf<ServerInfo?>(null)
        private set

    var showPlayChoice by mutableStateOf(false)
        private set

    val audioEnabled: Boolean
        get() = soundOn && musicOn

    val isLivociaActive: Boolean
        get() = activeServer?.isLivociaServer == true || gameSessionState.session?.livocia != null

    init {
        lastServer = prefs.lastServer
        val savedToken = prefs.token
        val savedUser = prefs.user
        if (savedToken.isNotBlank()) {
            authUser = savedUser
            screen = Screen.Home
            verifySavedSession(savedToken, savedUser)
            val pending = prefs.pendingRestartServer
            if (pending != null && pending.hasConnection) {
                prefs.pendingRestartServer = null
                lastServer = pending
                prefs.lastServer = pending
                enterServer(pending)
            }
        } else {
            prefs.pendingRestartServer = null
            screen = Screen.Welcome
        }
    }

    private val token: String
        get() = prefs.token

    /* ================= Feedback ================= */

    fun showToast(message: String) {
        if (message.isBlank()) return
        toastCounter += 1
        toast = ToastEvent(toastCounter, message)
    }

    fun clearToast(id: Long) {
        if (toast?.id == id) toast = null
    }

    fun toggleSound() {
        soundOn = !soundOn
        prefs.soundOn = soundOn
        showToast(if (soundOn) "Sound on" else "Sound muted")
    }

    fun toggleMusic() {
        musicOn = !musicOn
        prefs.musicOn = musicOn
        showToast(if (musicOn) "Music on" else "Music off")
    }

    fun changeLanguage(value: String) {
        language = value
        prefs.language = value
        showToast("Language set to $value")
    }

    fun openSettings() {
        showSettings = true
        refreshContentStats()
    }

    fun closeSettings() {
        showSettings = false
    }

    fun refreshContentStats() {
        viewModelScope.launch {
            contentCacheStats = withContext(Dispatchers.IO) { contentStore.stats() }
        }
    }

    fun clearLocalContent() {
        viewModelScope.launch {
            withContext(Dispatchers.IO) { contentStore.clearAll() }
            contentCacheStats = withContext(Dispatchers.IO) { contentStore.stats() }
            if (activeServer != null) {
                presentationState = ResolvedPresentation.origens()
                loadGameSession()
            }
            showToast("Local server files cleared")
        }
    }

    fun dismissIntro() {
        if (introOverlay == null) return
        introOverlay = null
    }

    fun requestQuit() {
        showQuit = true
    }

    fun dismissQuit() {
        showQuit = false
    }

    /* ================= Session bootstrap ================= */

    private fun verifySavedSession(savedToken: String, savedUser: HostakaUser?) {
        viewModelScope.launch {
            try {
                val fresh = withContext(Dispatchers.IO) { api.fetchMe(savedToken) }
                if (token == savedToken) {
                    prefs.user = fresh
                    authUser = fresh
                }
            } catch (error: ApiException) {
                if (token != savedToken) return@launch
                if (error.status == 401 || error.status == 403) {
                    prefs.clearSession()
                    authUser = null
                    screen = Screen.Welcome
                    authStep = AuthStep.Login
                    showToast("Your session expired. Please log in again.")
                } else if (savedUser == null) {
                    prefs.clearSession()
                    authUser = null
                    screen = Screen.Welcome
                    authStep = AuthStep.Login
                    showToast(error.message)
                }
            } catch (_: Exception) {
                // Keep the cached account when the device is temporarily offline.
            }
        }
    }

    /* ================= Account flow ================= */

    fun showWelcome() {
        authError = null
        authNotice = null
        screen = Screen.Welcome
    }

    fun openAuth(step: AuthStep = AuthStep.Login) {
        authError = null
        authNotice = null
        pendingToken = ""
        pendingEmail = ""
        pendingEmailHint = ""
        authStep = step
        screen = Screen.Auth
    }

    fun switchAuthStep(step: AuthStep) {
        if (authBusy) return
        authError = null
        authNotice = null
        if (step == AuthStep.Login || step == AuthStep.Register) {
            pendingToken = ""
            pendingEmail = ""
            pendingEmailHint = ""
        }
        authStep = step
    }

    fun updateAuthEmail(value: String) {
        authEmail = value
    }

    private fun normalizeEmail(raw: String): String {
        val visible = raw.trim().filterNot { ch ->
            ch == '\u200B' || ch == '\u200C' || ch == '\u200D' ||
                ch == '\u200E' || ch == '\u200F' || ch == '\uFEFF'
        }
        return visible.lowercase(java.util.Locale.ROOT)
    }

    private fun validEmail(email: String): Boolean = emailRegex.matches(email)

    fun submitLogin(emailInput: String, password: String) {
        if (authBusy) return
        val email = normalizeEmail(emailInput)
        authEmail = email
        if (!validEmail(email)) {
            authError = "Enter a valid email address."
            return
        }
        if (password.isBlank()) {
            authError = "Enter your password."
            return
        }
        runAuth {
            val data = try {
                withContext(Dispatchers.IO) { api.login(email, password) }
            } catch (error: ApiException) {
                if (error.status == 401) {
                    authError = "${error.message} — Check the email and password, or tap Forgot password to reset your Hostaka password. Accounts created in the older local prototype are not Hostaka accounts."
                    return@runAuth
                }
                throw error
            }
            val nested = data.optJSONObject("data")
            val requires2FA = data.optBoolean("requires2FA", false) || nested?.optBoolean("requires2FA", false) == true
            if (requires2FA) {
                pendingToken = data.optString("pendingToken").ifBlank {
                    nested?.optString("pendingToken").orEmpty()
                }
                authStep = AuthStep.TwoFactor
                authError = null
                authNotice = "Two-factor verification is required for this account."
                return@runAuth
            }
            acceptSession(data)
        }
    }

    fun submitTwoFactor(codeInput: String) {
        if (authBusy) return
        val code = codeInput.trim()
        if (code.isBlank()) {
            authError = "Enter the verification code."
            return
        }
        runAuth {
            val data = withContext(Dispatchers.IO) { api.verifyTwoFactor(pendingToken, code) }
            acceptSession(data)
        }
    }

    fun submitRegister(usernameInput: String, emailInput: String, password: String, confirm: String) {
        if (authBusy) return
        val username = usernameInput.trim()
        val email = normalizeEmail(emailInput)
        when {
            username.length !in 3..32 -> {
                authError = "Username must be between 3 and 32 characters."
                return
            }
            !validEmail(email) -> {
                authError = "Enter a valid email address."
                return
            }
            password.length < 6 -> {
                authError = "Password must be at least 6 characters."
                return
            }
            password != confirm -> {
                authError = "Passwords do not match."
                return
            }
        }
        runAuth {
            val data = withContext(Dispatchers.IO) { api.registerStart(username, email, password) }
            val issuedToken = api.extractToken(data)
            if (issuedToken.isNotBlank()) {
                acceptSession(data)
                return@runAuth
            }
            pendingEmail = email
            pendingEmailHint = email
            authStep = AuthStep.RegisterCode
            authNotice = "We sent a verification code to $email."
        }
    }

    fun resendRegisterCode() {
        if (authBusy || pendingEmail.isBlank()) return
        runAuth(keepStep = true) {
            withContext(Dispatchers.IO) { api.registerResend(pendingEmail) }
            authNotice = "A new verification code was sent to $pendingEmail."
        }
    }

    fun submitRegisterCode(codeInput: String) {
        if (authBusy) return
        val code = codeInput.trim()
        if (code.isBlank()) {
            authError = "Enter the verification code."
            return
        }
        runAuth {
            val data = withContext(Dispatchers.IO) { api.registerVerify(pendingEmail, code) }
            acceptSession(data)
        }
    }

    fun submitForgot(emailInput: String) {
        if (authBusy) return
        val email = normalizeEmail(emailInput)
        authEmail = email
        if (!validEmail(email)) {
            authError = "Enter a valid email address."
            return
        }
        runAuth {
            withContext(Dispatchers.IO) { api.passwordForgot(email) }
            pendingEmail = email
            pendingEmailHint = email
            authStep = AuthStep.Reset
            authNotice = "We sent a password reset code to $email."
        }
    }

    fun resendResetCode() {
        if (authBusy || pendingEmail.isBlank()) return
        runAuth(keepStep = true) {
            withContext(Dispatchers.IO) { api.passwordResend(pendingEmail) }
            authNotice = "A new reset code was sent to $pendingEmail."
        }
    }

    fun submitReset(codeInput: String, newPassword: String, confirm: String) {
        if (authBusy) return
        val code = codeInput.trim()
        when {
            code.isBlank() -> {
                authError = "Enter the verification code."
                return
            }
            newPassword.length < 6 -> {
                authError = "Password must be at least 6 characters."
                return
            }
            newPassword != confirm -> {
                authError = "Passwords do not match."
                return
            }
        }
        runAuth {
            val data = withContext(Dispatchers.IO) { api.passwordReset(pendingEmail, code, newPassword) }
            acceptSession(data)
        }
    }

    private fun runAuth(keepStep: Boolean = false, block: suspend () -> Unit) {
        authBusy = true
        authError = null
        if (!keepStep) authNotice = null
        viewModelScope.launch {
            try {
                block()
            } catch (error: ApiException) {
                authError = error.message
            } catch (error: Exception) {
                authError = "Something went wrong. Please try again."
            } finally {
                authBusy = false
            }
        }
    }

    private suspend fun acceptSession(data: org.json.JSONObject) {
        val newToken = api.extractToken(data)
        if (newToken.isBlank()) {
            throw ApiException(502, "Hostaka did not return a valid session.")
        }
        val user = try {
            withContext(Dispatchers.IO) { api.fetchMe(newToken) }
        } catch (error: ApiException) {
            if (error.status == 401 || error.status == 403) throw error
            val fallback = data.optJSONObject("user")?.let { HostakaUser.parse(it) }
            if (fallback != null && (fallback.id.isNotBlank() || fallback.username.isNotBlank())) fallback else throw error
        }
        prefs.saveSession(newToken, user)
        authUser = user
        authBusy = false
        authError = null
        authNotice = null
        pendingToken = ""
        pendingEmail = ""
        pendingEmailHint = ""
        authStep = AuthStep.Login
        showSettings = false
        screen = Screen.Home
        showToast("Welcome, ${user.shownName}")
    }

    fun logout() {
        val oldToken = token
        prefs.clearSession()
        authUser = null
        showSettings = false
        showQuit = false
        activeServer = null
        gameSessionState = GameSessionState()
        actionReceipts = emptyList()
        presentationGeneration += 1
        presentationState = ResolvedPresentation.origens()
        introOverlay = null
        selectedServerId = null
        serverDetailState = ServerDetailState()
        packDownload = null
        packServer = null
        prefs.pendingRestartServer = null
        showPlayChoice = false
        screen = Screen.Welcome
        authStep = AuthStep.Login
        authError = null
        authNotice = null
        viewModelScope.launch(Dispatchers.IO) { api.logout(oldToken) }
        showToast("Signed out")
    }

    /* ================= Server directory ================= */

    fun openServerBrowser() {
        if (authUser == null) {
            openAuth(AuthStep.Login)
            return
        }
        screen = Screen.ServerBrowser
        refreshServers()
    }

    fun backToHome() {
        screen = Screen.Home
    }

    fun refreshServers() {
        if (serverListState.loading) return
        serverListState = serverListState.copy(loading = true, error = null)
        viewModelScope.launch {
            try {
                val directory = withContext(Dispatchers.IO) { api.fetchServers() }
                serverListState = ServerListState(
                    loading = false,
                    servers = directory.servers,
                    error = null,
                    generatedAt = directory.generatedAt,
                    loaded = true,
                )
                val currentId = selectedServerId
                val stillThere = directory.servers.firstOrNull { it.id == currentId }
                when {
                    stillThere != null -> {
                        val currentDetail = serverDetailState.server
                        if (currentDetail?.id == stillThere.id) {
                            serverDetailState = serverDetailState.copy(server = currentDetail)
                        } else {
                            selectServer(stillThere)
                        }
                    }
                    directory.servers.isNotEmpty() -> selectServer(directory.servers.first())
                    else -> {
                        selectedServerId = null
                        serverDetailState = ServerDetailState()
                    }
                }
            } catch (error: Exception) {
                serverListState = serverListState.copy(
                    loading = false,
                    error = error.userMessage("Unable to load the server directory"),
                    loaded = true,
                )
            }
        }
    }

    fun selectServer(server: ServerInfo) {
        selectedServerId = server.id
        serverDetailState = ServerDetailState(server = server, loading = true)
        viewModelScope.launch {
            try {
                val detailed = withContext(Dispatchers.IO) { api.fetchServer(server.id) }
                if (selectedServerId == server.id) {
                    serverDetailState = ServerDetailState(server = detailed, loading = false)
                    serverListState = serverListState.copy(
                        servers = serverListState.servers.map { if (it.id == detailed.id) detailed else it },
                    )
                }
            } catch (error: Exception) {
                if (selectedServerId == server.id) {
                    serverDetailState = serverDetailState.copy(
                        loading = false,
                        error = error.userMessage("Unable to load server details"),
                    )
                }
            }
        }
    }

    fun enterSelectedServer() {
        val server = serverDetailState.server ?: return
        if (!server.hasConnection) {
            showToast("This server does not publish a connection endpoint")
            return
        }
        requestEnterServer(server)
    }

    fun continueGame() {
        if (authUser == null) {
            openAuth(AuthStep.Login)
            return
        }
        val saved = lastServer
        if (saved == null) {
            showToast("No saved server on this device")
            return
        }
        if (!saved.hasConnection) {
            showToast("The saved server no longer has a connection endpoint")
            return
        }
        if (saved.isLivociaServer) {
            showPlayChoice = true
        } else {
            enterServer(saved)
        }
    }

    fun dismissPlayChoice() {
        showPlayChoice = false
    }

    fun playAsCharacter() {
        showToast("This option is currently not enabled.")
    }

    fun playAsCountry() {
        showPlayChoice = false
        val server = lastServer ?: return
        requestEnterServer(server)
    }

    private fun packServerId(server: ServerInfo): String =
        server.worldId.takeIf { it.isLivociaId() } ?: "ms.livocia.server"

    private fun requestEnterServer(server: ServerInfo) {
        if (server.isLivociaServer) {
            val packId = packServerId(server)
            if (!packStore.isInstalled(packId)) {
                promptPackDownload(server, packId)
                return
            }
            val apiBase = server.connection.api.trim()
            if (apiBase.isBlank()) {
                enterServer(server)
                return
            }
            val authToken = token
            viewModelScope.launch {
                val manifest = withContext(Dispatchers.IO) {
                    runCatching { api.getJson(apiBase, "pack/manifest", authToken) }.getOrNull()
                }
                val remoteVersion = manifest?.optString("version", "").orEmpty()
                val installedVersion = packStore.installedVersion(packId)
                if (remoteVersion.isNotBlank() && remoteVersion != installedVersion) {
                    if (activeServer == null) promptPackDownload(server, packId)
                    return@launch
                }
                if (activeServer == null && packDownload == null) enterServer(server)
            }
            return
        }
        enterServer(server)
    }

    private fun promptPackDownload(server: ServerInfo, packId: String) {
        packServer = server
        packDownload = PackDownloadState(
            serverId = packId,
            serverName = server.name,
            promptVisible = true,
            destination = packStore.destinationFor(packId).absolutePath,
        )
    }

    fun declinePackDownload() {
        packDownload = null
        packServer = null
    }

    fun beginPackDownload() {
        val server = packServer ?: return
        val current = packDownload ?: return
        val packId = current.serverId
        val apiBase = server.connection.api.trim()
        if (apiBase.isBlank()) {
            showToast("This server has no HTTP API endpoint")
            return
        }
        lastServer = server
        prefs.lastServer = server
        packDownload = current.copy(promptVisible = false, running = true, error = null)
        val authToken = token
        viewModelScope.launch {
            try {
                val manifest = withContext(Dispatchers.IO) { api.getJson(apiBase, "pack/manifest", authToken) }
                withContext(Dispatchers.IO) {
                    packStore.download(apiBase, packId, authToken, manifest) { state ->
                        val name = server.name
                        packDownload = state.copy(
                            serverName = name,
                            serverId = packId,
                            promptVisible = false,
                            restartRequired = state.done,
                        )
                    }
                }
            } catch (error: Exception) {
                packDownload = packDownload?.copy(
                    running = false,
                    error = error.userMessage("Unable to download server files"),
                )
            }
        }
    }

    fun retryPackDownload() {
        val current = packDownload ?: return
        packDownload = current.copy(running = false, error = null, promptVisible = true)
    }

    fun finishPackDownloadRestart() {
        val server = packServer ?: lastServer
        if (server != null && server.hasConnection) {
            prefs.pendingRestartServer = server
            prefs.lastServer = server
            lastServer = server
        }
        packDownload = null
        packServer = null
    }

    fun consumePendingRestart() {
        val pending = prefs.pendingRestartServer ?: return
        prefs.pendingRestartServer = null
        if (token.isBlank() || activeServer != null) return
        if (!pending.hasConnection) return
        lastServer = pending
        prefs.lastServer = pending
        enterServer(pending)
    }

    fun dismissPackError() {
        packDownload = packDownload?.let { if (it.error == null && !it.running && !it.done) null else it }
        if (packDownload == null) packServer = null
    }

    fun selectLivociaCountry(countryId: String, rulerName: String) {
        val server = activeServer ?: lastServer ?: return
        val apiBase = server.connection.api.trim()
        if (apiBase.isBlank()) return
        val authToken = token
        viewModelScope.launch {
            try {
                val body = JSONObject().put("countryId", countryId).put("rulerName", rulerName)
                val result = withContext(Dispatchers.IO) { api.postJson(apiBase, "session/country", authToken, body) }
                val session = result.optJSONObject("session") ?: result
                saveLivociaSnapshot(server, session)
                val parsed = withContext(Dispatchers.IO) { GameSession.parse(session) }
                if (activeServer?.id == server.id) {
                    gameSessionState = GameSessionState(loading = false, session = parsed, error = null, offline = false)
                    applyPresentation(server, parsed.presentation)
                    showToast("You now rule ${parsed.livocia?.country?.name ?: "your country"}")
                }
            } catch (error: Exception) {
                showToast(error.userMessage("Unable to select this country"))
            }
        }
    }

    fun livociaGet(path: String, onResult: (JSONObject?) -> Unit = {}) {
        val server = activeServer ?: return
        val apiBase = server.connection.api.trim()
        if (apiBase.isBlank()) return
        val authToken = token
        viewModelScope.launch {
            try {
                val data = withContext(Dispatchers.IO) { api.getJson(apiBase, path, authToken) }
                onResult(data)
            } catch (error: Exception) {
                showToast(error.userMessage("Request failed"))
                onResult(null)
            }
        }
    }

    fun livociaPost(path: String, body: JSONObject = JSONObject(), onResult: (JSONObject?) -> Unit = {}) {
        val server = activeServer ?: return
        val apiBase = server.connection.api.trim()
        if (apiBase.isBlank()) return
        val authToken = token
        viewModelScope.launch {
            try {
                val data = withContext(Dispatchers.IO) { api.postJson(apiBase, path, authToken, body) }
                onResult(data)
            } catch (error: Exception) {
                showToast(error.userMessage("Request failed"))
                onResult(null)
            }
        }
    }

    fun refreshLivociaSession(showErrors: Boolean = false) {
        val server = activeServer ?: return
        val apiBase = server.connection.api.trim()
        if (apiBase.isBlank()) return
        val authToken = token
        viewModelScope.launch {
            try {
                val raw = withContext(Dispatchers.IO) { api.fetchSessionJson(apiBase, authToken) }
                if (activeServer?.id == server.id) {
                    installSession(server, raw, offline = false, applyPres = false)
                }
            } catch (error: Exception) {
                if (showErrors) showToast(error.userMessage("Unable to refresh session"))
            }
        }
    }

    private fun saveLivociaSnapshot(server: ServerInfo, rawJson: JSONObject) {
        runCatching {
            val file = File(getApplication<Application>().filesDir, "livocia-session-ms.livocia.server.json")
            file.writeText(rawJson.toString())
        }
    }

    private fun enterServer(server: ServerInfo) {
        lastServer = server
        prefs.lastServer = server
        activeServer = server
        actionReceipts = emptyList()
        presentationGeneration += 1
        introShownForEntry = false
        presentationState = ResolvedPresentation.origens()
        introOverlay = null
        gameSessionState = GameSessionState(loading = true)
        screen = Screen.Game
        loadGameSession()
        refreshActiveServer(silent = true)
    }

    fun leaveGame() {
        activeServer = null
        gameSessionState = GameSessionState()
        actionReceipts = emptyList()
        presentationGeneration += 1
        introShownForEntry = false
        introOverlay = null
        presentationState = ResolvedPresentation.origens()
        introOverlay = null
        screen = Screen.Home
        val name = lastServer?.name.orEmpty()
        showToast(if (name.isNotBlank()) "Session saved · Continue resumes $name" else "Session saved")
    }

    fun forgetSavedServer() {
        lastServer = null
        prefs.lastServer = null
        showToast("Saved server removed")
    }

    /* ================= Active server session ================= */

    fun refreshActiveServer(silent: Boolean = false) {
        val current = activeServer ?: return
        if (current.id.isBlank()) return
        viewModelScope.launch {
            try {
                val fresh = withContext(Dispatchers.IO) { api.fetchServer(current.id) }
                if (activeServer?.id == fresh.id) {
                    activeServer = fresh
                    if (lastServer?.id == fresh.id) {
                        lastServer = fresh
                        prefs.lastServer = fresh
                    }
                    if (!silent) showToast("Server status updated")
                }
            } catch (error: Exception) {
                if (!silent) showToast(error.userMessage("Unable to refresh server status"))
            }
        }
    }

    fun loadGameSession() {
        val server = activeServer ?: return
        val apiBase = server.connection.api.trim()
        if (apiBase.isBlank()) {
            gameSessionState = GameSessionState(
                loading = false,
                error = "This server publishes a WebSocket endpoint only. A session HTTP API is required to load your player state.",
                unsupported = true,
            )
            return
        }
        gameSessionState = gameSessionState.copy(loading = true, error = null)
        val authToken = token
        viewModelScope.launch {
            try {
                val raw = withContext(Dispatchers.IO) { api.fetchSessionJson(apiBase, authToken) }
                if (activeServer?.id == server.id) {
                    installSession(server, raw, offline = false)
                }
            } catch (error: Exception) {
                if (activeServer?.id != server.id) return@launch
                val canUseCache = error !is ApiException || error.status !in listOf(401, 403, 404)
                val cached = if (canUseCache) {
                    withContext(Dispatchers.IO) { contentStore.loadSession(server.id) }
                } else {
                    null
                }
                if (cached != null) {
                    try {
                        installSession(server, cached, offline = true)
                        showToast("Offline · loaded the locally saved session")
                        return@launch
                    } catch (_: Exception) {
                        // Fall through to the normal error state.
                    }
                }
                val message = when {
                    error is ApiException && error.status == 404 ->
                        "This server does not expose the Malines client session endpoint yet (/session)."
                    error is ApiException && (error.status == 401 || error.status == 403) ->
                        "The server rejected this session. Make sure the server accepts your Hostaka account."
                    error is ApiException && error.status == 0 -> error.message
                    else -> error.userMessage("Unable to load the game session")
                }
                gameSessionState = gameSessionState.copy(
                    loading = false,
                    error = message,
                    unsupported = error is ApiException && error.status == 404,
                )
            }
        }
    }

    private suspend fun installSession(server: ServerInfo, raw: String, offline: Boolean, applyPres: Boolean = true) {
        val session = withContext(Dispatchers.IO) { GameSession.parse(JSONObject(raw)) }
        if (activeServer?.id != server.id) return
        if (!offline) {
            withContext(Dispatchers.IO) {
                contentStore.saveSession(server.id, raw)
                if (session.livocia != null) {
                    saveLivociaSnapshot(server, JSONObject(raw))
                }
            }
        }
        gameSessionState = GameSessionState(loading = false, session = session, error = null, offline = offline)
        if (applyPres || presentationState.spec.id == "origens") {
            applyPresentation(server, session.presentation)
        }
    }

    private fun applyPresentation(server: ServerInfo, spec: PresentationSpec) {
        val generation = ++presentationGeneration
        val apiBase = server.connection.api.trim()
        val authToken = token
        viewModelScope.launch {
            val resolved = withContext(Dispatchers.IO) {
                contentStore.preparePresentation(apiBase, spec, authToken)
            }
            if (generation != presentationGeneration || activeServer?.id != server.id) return@launch
            presentationState = resolved
            refreshContentStats()
            maybeShowIntro(server, resolved)
        }
    }

    private fun maybeShowIntro(server: ServerInfo, resolved: ResolvedPresentation) {
        val intro = resolved.spec.theme.intro
        if (!intro.isConfigured) return
        val file = intro.asset.takeIf { it.isNotBlank() }?.let { resolved.file(it) }
        if (intro.asset.isNotBlank() && file == null && intro.title.isBlank()) return
        val signature = "${resolved.spec.id}:${resolved.spec.version}:${intro.asset}:${intro.title}"
        // The intro is an opening ceremony: show it every time a server is opened,
        // but never twice during the same server entry (e.g. after picking a country).
        if (introShownForEntry) return
        introShownForEntry = true
        introOverlay = IntroOverlayState(
            serverId = server.id,
            signature = signature,
            spec = intro,
            file = file,
        )
    }

    fun submitGameAction(action: GameAction, values: Map<String, String>) {
        if (actionSubmitting) return
        val server = activeServer ?: return
        val apiBase = server.connection.api.trim()
        if (apiBase.isBlank()) {
            showToast("This server has no HTTP API endpoint")
            return
        }
        val missing = action.fields.firstOrNull { field ->
            field.required && values[field.key].orEmpty().isBlank()
        }
        if (missing != null) {
            showToast("${missing.label.ifBlank { missing.key }} is required")
            return
        }
        val payload = buildActionPayload(action, values)
        val authToken = token
        actionSubmitting = true
        viewModelScope.launch {
            try {
                val receipt = withContext(Dispatchers.IO) {
                    api.submitAction(apiBase, authToken, action, payload)
                }
                actionReceipts = (listOf(receipt) + actionReceipts).take(12)
                showToast(receipt.message)
                actionSubmitting = false
                gameSessionState = gameSessionState.copy(loading = true, error = null)
                try {
                    val raw = withContext(Dispatchers.IO) { api.fetchSessionJson(apiBase, authToken) }
                    if (activeServer?.id == server.id) {
                        installSession(server, raw, offline = false)
                    }
                } catch (error: Exception) {
                    if (activeServer?.id == server.id) {
                        gameSessionState = gameSessionState.copy(loading = false)
                    }
                }
            } catch (error: Exception) {
                val message = error.userMessage("The server rejected the action")
                val receipt = ActionReceipt(
                    actionLabel = action.label,
                    status = "failed",
                    message = message,
                    ok = false,
                )
                actionReceipts = (listOf(receipt) + actionReceipts).take(12)
                showToast(message)
                actionSubmitting = false
            }
        }
    }

    private fun Throwable.userMessage(fallback: String): String {
        val message = message?.trim().orEmpty()
        return if (message.isNotBlank()) message else fallback
    }
}
