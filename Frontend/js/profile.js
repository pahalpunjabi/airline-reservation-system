// Use root-relative import to match the script path in HTML
import { API_BASE, getToken, isLoggedIn, redirectToLogin, getUser, updateNav } from '/js/main.js';

async function loadProfile() {
    if (!isLoggedIn()) return redirectToLogin();

    const user = getUser();
    if (!user) return redirectToLogin();

    const initialEl = document.getElementById('profile-initial');
    if (initialEl) initialEl.textContent = user.name ? user.name.charAt(0).toUpperCase() : '?';

    const form = document.getElementById('profile-form');
    if (form) {
        form.name.value = user.name || '';
        form.email.value = user.email || '';
        const emailEl = document.getElementById('profile-email');
        if (emailEl) emailEl.textContent = user.email || '';
    }
}

async function handleProfileUpdate(e) {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;

    try {
        const data = { name: form.name.value.trim(), email: form.email.value.trim() };
        if (form.newPassword.value) data.password = form.newPassword.value;

        const res = await fetch(`${API_BASE}/users/profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${getToken()}`
            },
            body: JSON.stringify(data)
        });

        const result = await res.json().catch(()=>null);
        if (!res.ok) throw new Error(result?.message || 'Failed to update profile');

        if (result.user) localStorage.setItem('user', JSON.stringify(result.user));
        form.newPassword.value = '';
        updateNav();
        alert('Profile updated successfully');
    } catch (err) {
        console.error('Profile update error:', err);
        alert(err.message || 'Error updating profile');
    } finally {
        if (btn) btn.disabled = false;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadProfile();
    updateNav();

    const form = document.getElementById('profile-form');
    if (form) form.addEventListener('submit', handleProfileUpdate);
});

