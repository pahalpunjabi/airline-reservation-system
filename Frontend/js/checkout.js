import { API_BASE, getToken, isLoggedIn, redirectToLogin, getUser } from "/js/main.js";

// Helper to get URL query parameters
function qs(name) {
  return new URLSearchParams(window.location.search).get(name);
}
// Helper function to escape HTML
function escapeHtml(str){ return String(str ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;'); }

// Global variables for seat map
let G_seatLayout = [];
let G_takenSeats = new Set();
let G_selectedSeats = new Map(); // Stores { passengerIndex: "seatId" }
let G_currentPassengerIndex = null; // Which passenger is currently choosing a seat

// Helper for displaying messages
function setMessage(msg, isError = false) {
    const el = document.getElementById('checkout-message');
    if (el) {
        el.textContent = msg;
        el.className = isError ? 'message-box error' : 'message-box success';
        el.classList.remove('hidden');
        setTimeout(() => { if (el) el.className = 'message-box hidden'; }, 4000);
    }
}

// --- Input Formatting Functions ---
function formatCardNumber(input) {
    let value = input.value.replace(/\D/g, '').substring(0, 12);
    let formattedValue = '';
    for (let i = 0; i < value.length; i += 4) {
        formattedValue += value.substring(i, i + 4) + ' ';
    }
    input.value = formattedValue.trim();
}
function formatExpiryDate(input) {
    let value = input.value.replace(/\D/g, '').substring(0, 4);
    if (value.length > 2) value = value.substring(0, 2) + '/' + value.substring(2);
    input.value = value;
}
function formatCvc(input) {
    input.value = input.value.replace(/\D/g, '').substring(0, 3);
}

// 1. Load flight summary
function loadFlightSummary(flight, passengerCount, classType) {
  const summary = document.getElementById("flight-summary");
  if (!summary) return;
  const flightNo = flight.flightNumber ?? "—";
  const airline = flight.Airline?.name ?? "—";
  const origin = flight.Origin?.city ?? "?";
  const dest = flight.Destination?.city ?? "?";
  const dep = flight.departureTime ? new Date(flight.departureTime).toLocaleString() : "—";
  const arr = flight.arrivalTime ? new Date(flight.arrivalTime).toLocaleString() : "—";
  const price = flight.price ?? 0;

  summary.innerHTML = `<div class="flight-card">
    <div class="flight-meta">
      <div>
        <div class="flight-title">${escapeHtml(airline)} • ${escapeHtml(flightNo)}</div>
        <div class="flight-sub">${escapeHtml(origin)} → ${escapeHtml(dest)}</div>
        <div class="flight-sub" style="font-size: 0.9em; margin-top: 5px;">${escapeHtml(dep)} → ${escapeHtml(arr)}</div>
      </div>
      <div style="text-align:right">
        <div class="price">${new Intl.NumberFormat(undefined, {
          style: "currency", currency: "INR", minimumFractionDigits: 0,
        }).format(price)}</div>
        <div class="flight-sub">${escapeHtml(passengerCount)} passenger(s) • ${escapeHtml(classType)}</div>
      </div>
    </div>
  </div>`;
}

// 2. Dynamically generate passenger forms
function generatePassengerForms(passengerCount) {
  const container = document.getElementById("passenger-forms-container");
  if (!container) return;
  let formsHtml = "";
  for (let i = 1; i <= passengerCount; i++) {
    formsHtml += `
      <div class="passenger-form-group">
        <h4>Passenger ${i}</h4>
        <div class="passenger-grid">
          <label>
            Full Name
            <input type="text" class="passenger-name" placeholder="Full Name" required>
          </label>
          <label>
            Age
            <input type="number" class="passenger-age" placeholder="Age" min="1" required>
          </label>
          <label>
            Gender
            <select class="passenger-gender" required>
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </label>
        </div>
        <!-- UPDATED: Seat Input (Readonly) + Select Button -->
        <label style="margin-top: 12px;">
          Seat Number
          <div style="display: flex; gap: 8px;">
            <input type="text" id="passenger-seat-${i}" class="passenger-seat" placeholder="Click 'Select' to choose" required readonly style="background: #f4f4f4; cursor: default;">
            <button type="button" class="btn select-seat-btn" data-passenger-index="${i}">Select Seat</button>
          </div>
        </label>
      </div>
    `;
  }
  container.innerHTML = formsHtml;
}

// 3. Helper: Fetch Class ID
async function getClassId(flightId, classType) {
    if (!flightId || !classType) return null;
    try {
        const res = await fetch(`${API_BASE}/classes`);
        if (!res.ok) throw new Error("Could not fetch classes");
        const classes = await res.json();
        const matchingClass = classes.find(c => c.flight_id === flightId && c.classType === classType);
        return matchingClass ? matchingClass.id : null;
    } catch (err) {
        console.error("Error fetching class ID:", err);
        return null;
    }
}

// 4. --- NEW: Seat Map Functions ---
async function loadSeatMapData(flightId, classId) {
    try {
        const data = await fetch(`${API_BASE}/flights/seat-map?flightId=${flightId}&classId=${classId}`);
        if (!data.ok) throw new Error('Failed to load seat map');
        const mapData = await data.json();
        G_seatLayout = mapData.layout;
        G_takenSeats = new Set(mapData.takenSeats);
        console.log("Seat map loaded:", mapData);
    } catch (err) {
        console.error("Error loading seat map:", err);
        setMessage(err.message, true);
        const container = document.getElementById("seat-map-container");
        if (container) container.innerHTML = `<div class="error-box">Could not load seat map.</div>`;
    }
}

function renderSeatMap() {
    const container = document.getElementById("seat-map-container");
    if (!container || G_seatLayout.length === 0) {
        container.innerHTML = "Seat map unavailable.";
        return;
    }

    let html = '<div class="seat-map-grid">';
    G_seatLayout.forEach(row => {
        html += '<div class="seat-row">';
        row.forEach((seat, index) => {
            let seatClass = 'seat';
            let isTaken = G_takenSeats.has(seat.id);
            let isSelectedByOther = false;

            // Check if another passenger in *this* booking has selected this seat
            for (const [pIndex, seatId] of G_selectedSeats.entries()) {
                if (pIndex !== G_currentPassengerIndex && seatId === seat.id) {
                    isSelectedByOther = true;
                    break;
                }
            }

            if (isTaken || isSelectedByOther) {
                seatClass += ' taken'; // Show as "taken" if booked or selected by another passenger
            } else if (G_selectedSeats.get(G_currentPassengerIndex) === seat.id) {
                seatClass += ' selected'; // Highlight if it's this passenger's current selection
            }

            // Add aisle spacing (after seat C)
            if (index === 2) {
                 html += `<div class="${seatClass} seat-cell" data-seat-id="${seat.id}">${seat.id}</div>`;
                 html += `<div class="seat-aisle"></div>`; // Aisle
            } else {
                 html += `<div class="${seatClass} seat-cell" data-seat-id="${seat.id}">${seat.id}</div>`;
            }
        });
        html += '</div>';
    });
    html += '</div>';
    container.innerHTML = html;
}

function openSeatModal(passengerIndex) {
    G_currentPassengerIndex = passengerIndex;
    const passengerName = document.querySelector(`.passenger-form-group:nth-child(${passengerIndex}) .passenger-name`).value || `Passenger ${passengerIndex}`;
    document.getElementById('seat-map-passenger-name').textContent = escapeHtml(passengerName);
    
    renderSeatMap(); // Re-render the map to show current selections
    document.getElementById('seat-map-modal').style.display = 'block';
}

function closeSeatModal() {
    document.getElementById('seat-map-modal').style.display = 'none';
    G_currentPassengerIndex = null;
}

function handleSeatSelection(e) {
    if (!e.target.classList.contains('seat-cell') || G_currentPassengerIndex === null) return;
    
    const seat = e.target;
    const seatId = seat.dataset.seatId;

    // Check if seat is already taken by database or another passenger
    if (seat.classList.contains('taken')) {
        setMessage("This seat is already taken.", true);
        return;
    }

    // Un-select old seat if one was selected
    const oldSeatId = G_selectedSeats.get(G_currentPassengerIndex);
    if (oldSeatId) {
        G_selectedSeats.delete(G_currentPassengerIndex);
        const oldSeatEl = document.querySelector(`.seat-cell[data-seat-id="${oldSeatId}"]`);
        if (oldSeatEl) oldSeatEl.classList.remove('selected');
    }

    // Select the new seat
    G_selectedSeats.set(G_currentPassengerIndex, seatId);
    document.getElementById(`passenger-seat-${G_currentPassengerIndex}`).value = seatId;
    seat.classList.add('selected');

    // Close modal after selection
    setTimeout(closeSeatModal, 300); // Short delay to show selection
}
// --- END Seat Map Functions ---


// 5. Handle the final booking submit
async function handleBookingSubmit(event, flight, actualClassId) { // Now accepts actualClassId
    event.preventDefault();
    if (!isLoggedIn()) return redirectToLogin();

    const btn = document.getElementById("confirm-btn");
    btn.disabled = true;
    btn.textContent = "Processing…";
    setMessage("Processing your booking...");

    try {
      // Class ID is now already fetched
      if (!actualClassId) {
        throw new Error(`Could not find class details. Please go back and retry.`);
      }

      const passengers = [];
      const passengerForms = document.querySelectorAll(".passenger-form-group");

      // Check if number of selected seats matches number of passengers
      if (G_selectedSeats.size !== passengerForms.length) {
          throw new Error(`You must select a unique seat for all ${passengerForms.length} passengers.`);
      }

      for (let i = 0; i < passengerForms.length; i++) {
        const pForm = passengerForms[i];
        const passengerIndex = i + 1;
        const name = pForm.querySelector(".passenger-name").value.trim();
        const age = pForm.querySelector(".passenger-age").value;
        const gender = pForm.querySelector(".passenger-gender").value;
        const seat_no = pForm.querySelector(".passenger-seat").value.trim().toUpperCase(); // This is now set by the map

        if (!name || !age || !gender || !seat_no) {
          throw new Error(`Please fill in all details (including seat) for Passenger ${passengerIndex}.`);
        }
        // Seat format validation is inherently handled by the map
        
        passengers.push({ name, age: Number(age), gender, seat_no });
      }

      const payment_details = {
        transaction_id: document.getElementById("card-number").value.replace(/\s/g, ''),
        payment_mode: document.getElementById("payment-mode").value,
      };
       if (!payment_details.transaction_id || !payment_details.payment_mode) {
           throw new Error("Please enter payment details.");
       }
       if (payment_details.payment_mode === "Credit Card" || payment_details.payment_mode === "Debit Card") {
           const expiry = document.getElementById("card-expiry").value;
           const cvc = document.getElementById("card-cvc").value;
           if (!/^\d{12}$/.test(payment_details.transaction_id)) throw new Error("Invalid card number format (must be 12 digits).");
           if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) throw new Error("Invalid expiry date format (MM/YY).");
           if (!/^\d{3}$/.test(cvc)) throw new Error("Invalid CVC format (must be 3 digits).");
       }

      const bookingPayload = {
        flight_id: flight.id,
        class_id: actualClassId,
        passengers: passengers,
        payment_details: payment_details,
      };

      console.log("Sending booking payload:", JSON.stringify(bookingPayload, null, 2));

      setMessage("Confirming booking...");
      const res = await fetch(`${API_BASE}/tickets/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + getToken() },
        body: JSON.stringify(bookingPayload),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error("Booking API Error:", data);
        throw new Error(data.message || "Booking failed");
      }

      setMessage("Booking successful! Redirecting...");
      localStorage.removeItem("selectedFlightForCheckout");
      location.href = `confirmation.html?pnr=${data.booking.pnr_no}`;

    } catch (err) {
      console.error("Booking Error:", err);
      setMessage(err.message, true);
      btn.disabled = false;
      btn.textContent = "Confirm and Pay";
    }
}

// 6. Initialize the page
document.addEventListener("DOMContentLoaded", async () => {
  if (!isLoggedIn()) {
    redirectToLogin();
    return;
  }

  // Get data from URL and localStorage
  const passengerCount = Number(qs("passengers") || 1);
  const classType = qs("classType");
  const flightId = qs("flightId"); // Get flightId from URL
  const flightJson = localStorage.getItem("selectedFlightForCheckout");
  const mainContainer = document.querySelector("main.container");

  // --- VALIDATION ---
  if (!flightJson || !classType || !flightId) {
    if (mainContainer) {
        mainContainer.innerHTML =
        '<div class="card error-box"><h2>Booking Error</h2><p>Required flight details or class selection is missing. Please return to the search page and select a flight again.</p><a href="search.html" class="btn primary">Return to Search</a></div>';
    }
    return;
  }

  let flight;
  try {
      flight = JSON.parse(flightJson);
      // Verify flight ID from localStorage matches URL
      if (!flight || flight.id.toString() !== flightId) {
          throw new Error("Mismatched flight data. Please start over.");
      }
  } catch (e) {
      console.error("Error parsing flight data:", e);
       if (mainContainer) {
            mainContainer.innerHTML =
            '<div class="card error-box"><h2>Booking Error</h2><p>Could not load flight details. The stored data might be corrupted. Please return to the search page.</p><a href="search.html" class="btn primary">Return to Search</a></div>';
       }
       return;
  }
  // --- END VALIDATION ---

  // --- INITIALIZE PAGE ---
  // Run static setup functions
  loadFlightSummary(flight, passengerCount, classType);
  generatePassengerForms(passengerCount);

  // Run async setup functions
  setMessage("Loading seat map...", false);
  const actualClassId = await getClassId(flight.id, classType);
  if (!actualClassId) {
      setMessage("Error: Could not find class details for this flight.", true);
      return;
  }
  await loadSeatMapData(flight.id, actualClassId);
  setMessage("Please select seats for all passengers.", false); // Clear loading message

  // --- Attach Event Listeners ---
  const form = document.getElementById("checkout-form");
  if (form) {
      form.addEventListener("submit", (event) => handleBookingSubmit(event, flight, actualClassId));
  } else {
      console.error("Could not find checkout form to attach listener.");
  }

  // Attach formatters
  const cardNumberInput = document.getElementById('card-number');
  const expiryInput = document.getElementById('card-expiry');
  const cvcInput = document.getElementById('card-cvc');
  if (cardNumberInput) cardNumberInput.addEventListener('input', () => formatCardNumber(cardNumberInput));
  if (expiryInput) expiryInput.addEventListener('input', () => formatExpiryDate(expiryInput));
  if (cvcInput) cvcInput.addEventListener('input', () => formatCvc(cvcInput));

  // Attach modal listeners
  document.getElementById('passenger-forms-container').addEventListener('click', (e) => {
      if (e.target.classList.contains('select-seat-btn')) {
          const index = e.target.dataset.passengerIndex;
          openSeatModal(index);
      }
  });
  document.getElementById('modal-close-btn').addEventListener('click', closeSeatModal);
  document.getElementById('seat-map-container').addEventListener('click', handleSeatSelection);

});
