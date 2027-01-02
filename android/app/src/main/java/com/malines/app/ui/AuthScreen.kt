package com.malines.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.malines.app.AuthStep
import com.malines.app.MalinesViewModel

@Composable
fun AuthScreen(vm: MalinesViewModel) {
    BoxWithConstraints(modifier = Modifier.fillMaxSize().imePadding()) {
        val availableHeight = maxHeight
        val scale = (maxHeight.value / 390f).coerceIn(0.68f, 1.25f)
        val panelWidth = minOf(maxWidth * 0.62f, 570.dp).coerceAtMost(maxWidth - 32.dp)

        SceneBackground(modifier = Modifier.fillMaxSize(), darken = 0.34f) {
            GlassPanel(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .padding(start = (42 * scale).dp, top = 12.dp, bottom = 12.dp)
                    .width(panelWidth)
                    .heightIn(max = availableHeight - 18.dp),
                corner = 18.dp,
                borderColor = MlnColors.Line,
                background = androidx.compose.ui.graphics.Brush.verticalGradient(
                    listOf(MlnColors.Panel.copy(alpha = 0.94f), MlnColors.BgDeep.copy(alpha = 0.98f)),
                ),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = (20 * scale).dp, vertical = (14 * scale).coerceAtLeast(10f).dp),
                ) {
                    AuthPanel(vm, scale)
                }
            }
        }
    }
}

@Composable
private fun AuthPanel(vm: MalinesViewModel, scale: Float) {
    val step = vm.authStep
    val copy = when (step) {
        AuthStep.Login -> AuthCopy(
            kicker = "Returning Player",
            title = "Log In",
            subtitle = "Sign in with your Hostaka account to return to your servers and saved campaign.",
        )
        AuthStep.Register -> AuthCopy(
            kicker = "New Enrollment",
            title = "Create Account",
            subtitle = "Open a Hostaka account. We will email a verification code to finish enrollment.",
        )
        AuthStep.TwoFactor -> AuthCopy(
            kicker = "Two-Factor Verification",
            title = "Verify Login",
            subtitle = "Enter the code from your authenticator app or one of your recovery codes.",
        )
        AuthStep.RegisterCode -> AuthCopy(
            kicker = "Email Verification",
            title = "Verify Email",
            subtitle = "We sent a verification code to ${vm.pendingEmailHint.ifBlank { "your email" }}. Enter it below to finish creating your account.",
        )
        AuthStep.Forgot -> AuthCopy(
            kicker = "Account Recovery",
            title = "Recover Account",
            subtitle = "Enter your account email and we will send a password reset code.",
        )
        AuthStep.Reset -> AuthCopy(
            kicker = "New Password",
            title = "Reset Password",
            subtitle = "Enter the reset code sent to ${vm.pendingEmailHint.ifBlank { "your email" }} and choose a new password.",
        )
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .clickable(enabled = !vm.authBusy) { vm.showWelcome() }
                .padding(horizontal = 5.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                contentDescription = null,
                tint = MlnColors.InkSoft,
                modifier = Modifier.size(14.dp),
            )
            Spacer(Modifier.width(3.dp))
            Text(
                text = "BACK",
                color = MlnColors.InkSoft,
                fontFamily = CapsFont,
                fontWeight = FontWeight.SemiBold,
                fontSize = 8.5.sp,
                letterSpacing = 1.2.sp,
            )
        }
        Spacer(Modifier.weight(1f))
        Row(
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .background(MlnColors.Panel.copy(alpha = 0.62f))
                .padding(2.dp),
        ) {
            AuthTab(
                text = "Create Account",
                active = step == AuthStep.Register || step == AuthStep.RegisterCode,
                enabled = !vm.authBusy,
                onClick = { vm.switchAuthStep(AuthStep.Register) },
            )
            AuthTab(
                text = "Log In",
                active = step == AuthStep.Login || step == AuthStep.TwoFactor ||
                    step == AuthStep.Forgot || step == AuthStep.Reset,
                enabled = !vm.authBusy,
                onClick = { vm.switchAuthStep(AuthStep.Login) },
            )
        }
    }

    Spacer(Modifier.height((7 * scale).dp))
    Kicker("Royal Account  ·  ${copy.kicker}", fontSize = (8.5f * scale).coerceAtLeast(7.5f).sp)
    Spacer(Modifier.height(2.dp))
    Text(
        text = copy.title.uppercase(),
        color = MlnColors.GoldHi,
        fontFamily = CapsFont,
        fontWeight = FontWeight.Bold,
        fontSize = (23 * scale).coerceAtLeast(18f).sp,
        letterSpacing = 1.1.sp,
        lineHeight = (26 * scale).sp,
        maxLines = 1,
    )
    Spacer(Modifier.height(3.dp))
    QuoteText(
        text = copy.subtitle,
        color = MlnColors.InkSoft,
        fontSize = (13 * scale).coerceAtLeast(11f).sp,
        maxLines = 3,
    )
    Spacer(Modifier.height((9 * scale).dp))

    when (step) {
        AuthStep.Login -> LoginForm(vm, scale)
        AuthStep.Register -> RegisterForm(vm, scale)
        AuthStep.TwoFactor -> CodeForm(
            vm = vm,
            scale = scale,
            label = "Verification code",
            placeholder = "6-digit or recovery code",
            submitLabel = "Verify & Enter",
            onSubmit = { code -> vm.submitTwoFactor(code) },
            secondaryLabel = "Back to login",
            onSecondary = { vm.switchAuthStep(AuthStep.Login) },
        )
        AuthStep.RegisterCode -> CodeForm(
            vm = vm,
            scale = scale,
            label = "Email verification code",
            placeholder = "Code from your email",
            submitLabel = "Verify Email",
            onSubmit = { code -> vm.submitRegisterCode(code) },
            secondaryLabel = "Resend code",
            onSecondary = { vm.resendRegisterCode() },
            tertiaryLabel = "Edit details",
            onTertiary = { vm.switchAuthStep(AuthStep.Register) },
        )
        AuthStep.Forgot -> ForgotForm(vm, scale)
        AuthStep.Reset -> ResetForm(vm, scale)
    }

    Spacer(Modifier.height((9 * scale).dp))
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val (prompt, link, target) = when (step) {
            AuthStep.Register, AuthStep.RegisterCode ->
                Triple("Already have an account?", "Log In", AuthStep.Login)
            else -> Triple("New to Malines?", "Create Account", AuthStep.Register)
        }
        BodyText(prompt, color = MlnColors.InkDim, fontSize = (12.5f * scale).coerceAtLeast(11f).sp)
        Spacer(Modifier.width(6.dp))
        LinkText(link, enabled = !vm.authBusy) { vm.switchAuthStep(target) }
        Spacer(Modifier.weight(1f))
        Text(
            text = "Secured by Hostaka",
            color = MlnColors.InkDim.copy(alpha = 0.72f),
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = (8 * scale).coerceAtLeast(7f).sp,
            letterSpacing = 1.sp,
        )
    }
}

private data class AuthCopy(val kicker: String, val title: String, val subtitle: String)

@Composable
private fun AuthTab(text: String, active: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val shape = RoundedCornerShape(50)
    Box(
        modifier = Modifier
            .clip(shape)
            .background(if (active) MlnColors.PanelSoft else Color.Transparent, shape)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 11.dp, vertical = 5.dp),
    ) {
        Text(
            text = text.uppercase(),
            color = if (active) MlnColors.GoldHi else MlnColors.InkDim,
            fontFamily = CapsFont,
            fontWeight = FontWeight.SemiBold,
            fontSize = 8.sp,
            letterSpacing = 1.sp,
            maxLines = 1,
        )
    }
}

@Composable
private fun LinkText(
    text: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    Text(
        text = text.uppercase(),
        modifier = modifier
            .clip(RoundedCornerShape(4.dp))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 2.dp, vertical = 2.dp),
        color = if (enabled) MlnColors.Gold else MlnColors.InkDim,
        fontFamily = CapsFont,
        fontWeight = FontWeight.SemiBold,
        fontSize = 9.sp,
        letterSpacing = 1.sp,
        maxLines = 1,
    )
}

@Composable
private fun PasswordEye(visible: Boolean, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(26.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = if (visible) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
            contentDescription = if (visible) "Hide password" else "Show password",
            tint = MlnColors.InkDim,
            modifier = Modifier.size(17.dp),
        )
    }
}

@Composable
private fun AuthFeedback(vm: MalinesViewModel, scale: Float) {
    val error = vm.authError
    val notice = vm.authNotice
    if (!error.isNullOrBlank()) {
        Spacer(Modifier.height((7 * scale).dp))
        ErrorBanner(message = error)
    }
    if (!notice.isNullOrBlank()) {
        Spacer(Modifier.height((7 * scale).dp))
        NoticeBanner(message = notice)
    }
}

@Composable
private fun LoginForm(vm: MalinesViewModel, scale: Float) {
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    Row(horizontalArrangement = Arrangement.spacedBy((10 * scale).dp)) {
        MlnTextField(
            value = vm.authEmail,
            onValueChange = { vm.updateAuthEmail(it) },
            label = "Email",
            placeholder = "name@example.com",
            modifier = Modifier.weight(1.12f),
            enabled = !vm.authBusy,
            singleLine = true,
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Email,
                capitalization = KeyboardCapitalization.None,
                autoCorrectEnabled = false,
                imeAction = ImeAction.Next,
            ),
        )
        MlnTextField(
            value = password,
            onValueChange = { password = it },
            label = "Password",
            placeholder = "Your password",
            modifier = Modifier.weight(1f),
            enabled = !vm.authBusy,
            singleLine = true,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Password,
                capitalization = KeyboardCapitalization.None,
                autoCorrectEnabled = false,
                imeAction = ImeAction.Done,
            ),
            trailingIcon = { PasswordEye(showPassword) { showPassword = !showPassword } },
        )
    }
    AuthFeedback(vm, scale)
    Spacer(Modifier.height((10 * scale).dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        LinkText("Forgot password?", enabled = !vm.authBusy) { vm.switchAuthStep(AuthStep.Forgot) }
        Spacer(Modifier.weight(1f))
        PrimaryButton(
            text = "Log In",
            onClick = { vm.submitLogin(vm.authEmail, password) },
            enabled = !vm.authBusy,
            busy = vm.authBusy,
            modifier = Modifier.width((190 * scale).coerceAtLeast(160f).dp),
            height = (42 * scale).coerceAtLeast(38f).dp,
        )
    }
}

@Composable
private fun RegisterForm(vm: MalinesViewModel, scale: Float) {
    var username by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    Row(horizontalArrangement = Arrangement.spacedBy((10 * scale).dp)) {
        MlnTextField(
            value = username,
            onValueChange = { username = it },
            label = "Username",
            placeholder = "3–32 letters, numbers, _",
            modifier = Modifier.weight(1f),
            enabled = !vm.authBusy,
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
        )
        MlnTextField(
            value = email,
            onValueChange = { email = it },
            label = "Email",
            placeholder = "name@example.com",
            modifier = Modifier.weight(1f),
            enabled = !vm.authBusy,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
        )
    }
    Spacer(Modifier.height((7 * scale).dp))
    Row(horizontalArrangement = Arrangement.spacedBy((10 * scale).dp)) {
        MlnTextField(
            value = password,
            onValueChange = { password = it },
            label = "Password",
            placeholder = "At least 6 characters",
            modifier = Modifier.weight(1f),
            enabled = !vm.authBusy,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Password,
                capitalization = KeyboardCapitalization.None,
                autoCorrectEnabled = false,
                imeAction = ImeAction.Next,
            ),
            trailingIcon = { PasswordEye(showPassword) { showPassword = !showPassword } },
        )
        MlnTextField(
            value = confirm,
            onValueChange = { confirm = it },
            label = "Confirm password",
            placeholder = "Repeat your password",
            modifier = Modifier.weight(1f),
            enabled = !vm.authBusy,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Password,
                capitalization = KeyboardCapitalization.None,
                autoCorrectEnabled = false,
                imeAction = ImeAction.Done,
            ),
        )
    }
    AuthFeedback(vm, scale)
    Spacer(Modifier.height((10 * scale).dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        BodyText(
            "Your password is sent directly to Hostaka over HTTPS and is never stored by Malines.",
            color = MlnColors.InkDim,
            fontSize = (11.5f * scale).coerceAtLeast(10f).sp,
            modifier = Modifier.weight(1f),
            maxLines = 2,
        )
        Spacer(Modifier.width(12.dp))
        PrimaryButton(
            text = "Create Account",
            onClick = { vm.submitRegister(username, email, password, confirm) },
            enabled = !vm.authBusy,
            busy = vm.authBusy,
            modifier = Modifier.width((190 * scale).coerceAtLeast(160f).dp),
            height = (42 * scale).coerceAtLeast(38f).dp,
        )
    }
}

@Composable
private fun CodeForm(
    vm: MalinesViewModel,
    scale: Float,
    label: String,
    placeholder: String,
    submitLabel: String,
    onSubmit: (String) -> Unit,
    secondaryLabel: String,
    onSecondary: () -> Unit,
    tertiaryLabel: String? = null,
    onTertiary: (() -> Unit)? = null,
) {
    var code by remember { mutableStateOf("") }
    AuthFeedback(vm, scale)
    Spacer(Modifier.height((7 * scale).dp))
    MlnTextField(
        value = code,
        onValueChange = { code = it },
        label = label,
        placeholder = placeholder,
        modifier = Modifier.fillMaxWidth(0.72f),
        enabled = !vm.authBusy,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Text, imeAction = ImeAction.Done),
    )
    Spacer(Modifier.height((10 * scale).dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        LinkText(secondaryLabel, enabled = !vm.authBusy, onClick = onSecondary)
        if (tertiaryLabel != null && onTertiary != null) {
            Spacer(Modifier.width(12.dp))
            LinkText(tertiaryLabel, enabled = !vm.authBusy, onClick = onTertiary)
        }
        Spacer(Modifier.weight(1f))
        PrimaryButton(
            text = submitLabel,
            onClick = { onSubmit(code) },
            enabled = !vm.authBusy,
            busy = vm.authBusy,
            modifier = Modifier.width((200 * scale).coerceAtLeast(170f).dp),
            height = (42 * scale).coerceAtLeast(38f).dp,
        )
    }
}

@Composable
private fun ForgotForm(vm: MalinesViewModel, scale: Float) {
    AuthFeedback(vm, scale)
    Spacer(Modifier.height((7 * scale).dp))
    MlnTextField(
        value = vm.authEmail,
        onValueChange = { vm.updateAuthEmail(it) },
        label = "Email",
        placeholder = "name@example.com",
        modifier = Modifier.fillMaxWidth(0.72f),
        enabled = !vm.authBusy,
        keyboardOptions = KeyboardOptions(
            keyboardType = KeyboardType.Email,
            capitalization = KeyboardCapitalization.None,
            autoCorrectEnabled = false,
            imeAction = ImeAction.Done,
        ),
    )
    Spacer(Modifier.height((10 * scale).dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        LinkText("Back to login", enabled = !vm.authBusy) { vm.switchAuthStep(AuthStep.Login) }
        Spacer(Modifier.weight(1f))
        PrimaryButton(
            text = "Send Reset Code",
            onClick = { vm.submitForgot(vm.authEmail) },
            enabled = !vm.authBusy,
            busy = vm.authBusy,
            modifier = Modifier.width((200 * scale).coerceAtLeast(170f).dp),
            height = (42 * scale).coerceAtLeast(38f).dp,
        )
    }
}

@Composable
private fun ResetForm(vm: MalinesViewModel, scale: Float) {
    var code by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    AuthFeedback(vm, scale)
    Spacer(Modifier.height((7 * scale).dp))
    Row(horizontalArrangement = Arrangement.spacedBy((9 * scale).dp)) {
        MlnTextField(
            value = code,
            onValueChange = { code = it },
            label = "Reset code",
            placeholder = "Code from email",
            modifier = Modifier.weight(0.85f),
            enabled = !vm.authBusy,
        )
        MlnTextField(
            value = newPassword,
            onValueChange = { newPassword = it },
            label = "New password",
            placeholder = "At least 6 characters",
            modifier = Modifier.weight(1f),
            enabled = !vm.authBusy,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
            trailingIcon = { PasswordEye(showPassword) { showPassword = !showPassword } },
        )
        MlnTextField(
            value = confirm,
            onValueChange = { confirm = it },
            label = "Confirm",
            placeholder = "Repeat password",
            modifier = Modifier.weight(1f),
            enabled = !vm.authBusy,
            visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
        )
    }
    Spacer(Modifier.height((10 * scale).dp))
    Row(verticalAlignment = Alignment.CenterVertically) {
        LinkText("Resend code", enabled = !vm.authBusy) { vm.resendResetCode() }
        Spacer(Modifier.width(12.dp))
        LinkText("Back to login", enabled = !vm.authBusy) { vm.switchAuthStep(AuthStep.Login) }
        Spacer(Modifier.weight(1f))
        PrimaryButton(
            text = "Set New Password",
            onClick = { vm.submitReset(code, newPassword, confirm) },
            enabled = !vm.authBusy,
            busy = vm.authBusy,
            modifier = Modifier.width((200 * scale).coerceAtLeast(170f).dp),
            height = (42 * scale).coerceAtLeast(38f).dp,
        )
    }
}
