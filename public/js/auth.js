/**
 * Authentication Page Controller (login.html)
 * Handles login, staff registration toggle, demo credential fill, and session check.
 */
document.addEventListener('DOMContentLoaded', async () => {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const toggleAuthModeLink = document.getElementById('toggleAuthModeLink');
    const togglePasswordBtn = document.getElementById('togglePasswordBtn');
    const loginPasswordInput = document.getElementById('loginPassword');
    const authAlert = document.getElementById('authAlert');

    let isRegisterMode = false;

    function showAlert(message, type = 'danger') {
        authAlert.className = `alert alert-${type}`;
        authAlert.textContent = message;
        authAlert.classList.remove('d-none');
    }

    function hideAlert() {
        authAlert.classList.add('d-none');
    }

    // Redirect immediately if user already has an active session
    try {
        const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
        if (res.ok) {
            window.location.href = '/';
            return;
        }
    } catch (_) {
        // Ignore network error during initial session check
    }

    // Toggle password visibility
    togglePasswordBtn.addEventListener('click', () => {
        const isHidden = loginPasswordInput.type === 'password';
        loginPasswordInput.type = isHidden ? 'text' : 'password';
        togglePasswordBtn.innerHTML = isHidden
            ? '<i class="fa-solid fa-eye-slash"></i>'
            : '<i class="fa-solid fa-eye"></i>';
    });

    // Toggle between Login and Register modes
    toggleAuthModeLink.addEventListener('click', (e) => {
        e.preventDefault();
        hideAlert();
        isRegisterMode = !isRegisterMode;
        loginForm.classList.toggle('d-none', isRegisterMode);
        registerForm.classList.toggle('d-none', !isRegisterMode);
        toggleAuthModeLink.textContent = isRegisterMode
            ? 'Already have an account? Sign in'
            : 'New staff member? Create an account';
    });

    // Quick-fill demo credentials
    document.querySelectorAll('.fill-demo-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (isRegisterMode) {
                toggleAuthModeLink.click();
            }
            document.getElementById('loginUsername').value = btn.dataset.user;
            document.getElementById('loginPassword').value = btn.dataset.pass;
            hideAlert();
        });
    });

    // Login submission
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideAlert();

        const submitBtn = document.getElementById('loginSubmitBtn');
        const username = document.getElementById('loginUsername').value.trim();
        const password = loginPasswordInput.value;

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Signing in...';

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || 'Login failed.');
            }

            window.location.href = '/';
        } catch (err) {
            showAlert(err.message, 'danger');
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-right-to-bracket me-2"></i>Sign In';
        }
    });

    // Staff registration submission
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideAlert();

        const submitBtn = document.getElementById('registerSubmitBtn');
        const payload = {
            full_name: document.getElementById('regFullName').value.trim(),
            username: document.getElementById('regUsername').value.trim(),
            email: document.getElementById('regEmail').value.trim(),
            password: document.getElementById('regPassword').value
        };

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Creating account...';

        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify(payload)
            });

            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.message || 'Registration failed.');
            }

            registerForm.reset();
            toggleAuthModeLink.click();
            document.getElementById('loginUsername').value = payload.username;
            showAlert(data.message, 'success');
        } catch (err) {
            showAlert(err.message, 'danger');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-user-plus me-2"></i>Create Staff Account';
        }
    });
});
