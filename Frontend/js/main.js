// --- FINAL, CORRECTED main.js CODE ---

// Global constant definition
const API_BASE = 'http://localhost:5000/api'; // <-- Define it here

// --- Core Auth Functions ---
export function getToken(){ return localStorage.getItem('authToken'); }
export function isLoggedIn(){ return !!getToken(); }
export function saveToken(token){ localStorage.setItem('authToken', token); }
export function saveUser(user){
    if (user) {
        localStorage.setItem('user', JSON.stringify({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role
        }));
    } else {
        localStorage.removeItem('user');
    }
}
export function clearToken(){
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
}
export function redirectToLogin(){ window.location.href = '/login.html'; }
export function getUser(){
  try { return JSON.parse(localStorage.getItem('user') || 'null'); }
  catch { return null; }
}

// --- JWT Decoding (Keep as is) ---
export function decodeToken() {
    const token = getToken();
    if (!token) return null;
    try {
        const base64Url = token.split('.')[1];
        if (!base64Url) return null;
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        const decoded = JSON.parse(jsonPayload);
        const localUser = getUser();
        if (localUser && !decoded.name) {
            decoded.name = localUser.name;
        }
        return decoded;
    } catch (e) {
        console.error("Error decoding token:", e);
        clearToken();
        return null;
    }
}

// --- NEW HELPER: Exported Escape HTML ---
export function escapeHtml(str){
    return String(str ?? '')
        .replaceAll('&','&amp;')
        .replaceAll('<','&lt;')
        .replaceAll('>','&gt;')
        .replaceAll('"','&quot;')
        .replaceAll("'",'&#39;');
}

// --- Profile Avatar Helper ---
function getUserInitial(userName) {
    const user = getUser();
    userName = userName || user?.name;
    if (!userName || typeof userName !== 'string' || userName.length === 0) {
        return '?';
    }
    return userName.charAt(0).toUpperCase();
}

// --- Update Navigation Bar ---
export function updateNav(){
    const loggedIn = isLoggedIn();
    const user = getUser();
    const isAdmin = user && user.role === 'admin';

    const showIf = (selector, show) => {
        const el = document.querySelector(selector);
        if(!el) return;
        el.classList.toggle('hidden', !show);
    };

    showIf('#nav-search', true);
    showIf('#nav-bookings', loggedIn);
    showIf('#nav-logout', loggedIn);
    showIf('#nav-login', !loggedIn);
    showIf('#nav-register', !loggedIn);
    showIf('#nav-admin', isAdmin);

    const profileLi = document.getElementById('nav-profile');
    if (profileLi) {
        profileLi.classList.toggle('hidden', !loggedIn);
        if (loggedIn && user) {
            const initialSpan = document.getElementById('nav-profile-initial');
            if (initialSpan) {
                initialSpan.textContent = getUserInitial(user.name);
            }
        }
    }
}


// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
    updateNav();

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn){
        logoutBtn.addEventListener('click', () => {
            clearToken();
            updateNav();
            window.location.href = '/login.html';
        });
    }
});

// --- Export API_BASE ---
export { API_BASE };
