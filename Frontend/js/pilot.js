import { API_BASE, getToken, isLoggedIn, redirectToLogin, getUser, escapeHtml } from '/js/main.js'; // <-- IMPORT escapeHtml

// Helper for displaying messages
function setMessage(msg, isError = false) {
    const el = document.getElementById('pilot-flights-message');
    if (el) {
        el.textContent = msg;
        el.className = isError ? 'message-box error' : 'message-box info';
        el.classList.toggle('hidden', !msg);
    }
}

// Re-usable authFetch (often needed in pilot.js/bookings.js if main.js doesn't export one)
async function authFetch(path, opts = {}){
    opts.headers = opts.headers || {};
    const token = getToken();
    if (token) opts.headers['Authorization'] = 'Bearer ' + token;
    return fetch(`${API_BASE}${path}`, opts)
        .then(async res => {
            if (!res.ok) {
                const errData = await res.json().catch(() => ({ message: `HTTP error! status: ${res.status}` }));
                throw new Error(errData.message || `HTTP error! status: ${res.status}`);
            }
            return res.json();
        })
        .catch(networkError => {
            console.error(`authFetch Network error for ${path}:`, networkError);
            throw new Error(`Network error: Could not connect to the API.`);
        });
}


// Function to fetch and display assigned flights
async function loadAssignedFlights() {
    if (!isLoggedIn()) {
        return redirectToLogin();
    }

    const user = getUser();
    if (!user || user.role !== 'pilot') {
        setMessage('Access Denied: This page is for pilots only.', true);
        document.getElementById('pilot-flights-list').innerHTML = '';
        return;
    }

    const container = document.getElementById('pilot-flights-list');
    if (!container) return;
    container.innerHTML = '';
    setMessage('Loading assigned flights...', false);

    try {
        // This is the route that was crashing on the backend:
        const flights = await authFetch('/users/my-assigned-flights'); // <-- Uses the fixed backend route

        if (!flights || flights.length === 0) {
            setMessage('You have no flights assigned currently.', false);
            return;
        }

        setMessage(`Displaying ${flights.length} assigned flight(s).`, false);

        // Generate HTML for each flight (NOW USES escapeHtml)
        container.innerHTML = flights.map(flight => {
            const airline = flight.Airline?.name ?? 'N/A';
            const flightNum = flight.flightNumber;
            const originCity = flight.Origin?.city ?? '?';
            const originCode = flight.Origin?.airport_code ?? '?';
            const destCity = flight.Destination?.city ?? '?';
            const destCode = flight.Destination?.airport_code ?? '?';
            const depTime = new Date(flight.departureTime).toLocaleString();
            const arrTime = new Date(flight.arrivalTime).toLocaleString();

            return `
                <div class="list-item-card card">
                    <h4>${escapeHtml(airline)} ${escapeHtml(flightNum)}</h4>
                    <div class="flight-details">
                        <p><strong>Route:</strong> ${escapeHtml(originCity)} (${escapeHtml(originCode)}) → ${escapeHtml(destCity)} (${escapeHtml(destCode)})</p>
                        <p><strong>Departure:</strong> ${escapeHtml(depTime)}</p>
                        <p><strong>Arrival:</strong> ${escapeHtml(arrTime)}</p>
                    </div>
                </div>
            `;
        }).join('');

    } catch (err) {
        console.error("Error loading assigned flights:", err);
        setMessage(`Error loading flights: ${escapeHtml(err.message)}`, true);
        document.getElementById('pilot-flights-list').innerHTML = `<div class="card error-box">Error: ${escapeHtml(err.message)}</div>`;
    }
}

// Initial load when the page is ready
document.addEventListener('DOMContentLoaded', loadAssignedFlights);
