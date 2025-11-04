import Flight from "../models/Flight.js";
import Airline from "../models/Airline.js";
import Airport from "../models/Airport.js";
import User from "../models/User.js";
import Class from "../models/Class.js"; 
import Ticket from "../models/Ticket.js"; 
import { Op } from "sequelize";

// Add new flight (Admin only)
export const addFlight = async (req, res) => {
  try {
    const {
      flightNumber,
      origin_code,
      destination_code,
      departureTime,
      arrivalTime,
      price,
      airline_id,
    } = req.body;

    // ... (existing validation code) ...
    if (!origin_code || !destination_code) {
      return res.status(400).json({ message: "Origin and Destination are required." });
    }
    if (origin_code === destination_code) {
      return res.status(400).json({ message: "Origin and Destination cannot be the same." });
    }
    const existing = await Flight.findOne({ where: { flightNumber } });
    if (existing)
      return res.status(400).json({ message: "Flight already exists" });
    const airline = await Airline.findByPk(airline_id);
    if (!airline) return res.status(404).json({ message: "Airline not found" });
    const originAirport = await Airport.findByPk(origin_code);
    const destAirport = await Airport.findByPk(destination_code);
    if (!originAirport || !destAirport) {
      return res.status(404).json({ message: "Invalid Origin or Destination Airport" });
    }

    const flight = await Flight.create({
      flightNumber,
      origin_code,
      destination_code,
      departureTime,
      arrivalTime,
      price,
      airline_id: airline_id,
    });

    res.status(201).json({ message: "Flight added successfully", flight });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

export const deleteFlight = async (req, res) => {
  try {
    const flight = await Flight.findByPk(req.params.id);
    if (!flight) {
        return res.status(404).json({ message: "Flight not found" });
    }
    await flight.destroy();
    res.json({ message: "Flight removed successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get all flights
export const getFlights = async (req, res) => {
  try {
    const flights = await Flight.findAll({
      include: [
        { model: Airline, attributes: ["name", "code", "country"] },
        { model: Airport, as: "Origin" },
        { model: Airport, as: "Destination" },
        {
          model: User,
          as: 'Pilot',
          attributes: ['id', 'name']
        }
      ],
      order: [['departureTime', 'ASC']]
    });
    res.json(flights);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// --- THIS IS THE FIXED FUNCTION ---
// Search flights by origin, destination, and date
export const searchFlights = async (req, res) => {
  try {
    // 1. FIX: Use the correct variable names from the query (origin_code, destination_code, departureDate)
    const { origin_code, destination_code, departureDate } = req.query;

    console.log(`Searching flights with: O=${origin_code}, D=${destination_code}, Dt=${departureDate}`); // Updated log

    // 2. FIX: Use these variables in the 'where' clause
    const flights = await Flight.findAll({
      where: {
        // Use 'origin_code' (database column) with the 'origin_code' variable
        ...(origin_code && { origin_code: origin_code }),
        // Use 'destination_code' (database column) with the 'destination_code' variable
        ...(destination_code && { destination_code: destination_code }),
        // Use 'departureTime' (database column) with the 'departureDate' variable
        ...(departureDate && {
          departureTime: {
            [Op.gte]: new Date(departureDate), // Start of the selected day
            [Op.lt]:
              new Date(new Date(departureDate).getTime() + 24 * 60 * 60 * 1000), // Start of the next day
          },
        }),
      },
      include: [
        { model: Airline, attributes: ["name", "code"] },
        { model: Airport, as: "Origin" },
        { model: Airport, as: "Destination" },
      ],
    });

    console.log(`Found ${flights.length} flights.`); // Added log
    res.json(flights);

  } catch (error) {
    console.error("Search flights error:", error); // Added log
    res.status(500).json({ message: "Server error" });
  }
};
// --- END OF FIX ---

// Assigns a pilot to a flight
export const assignPilotToFlight = async (req, res) => {
  try {
    const { flightId } = req.params;
    const { pilotId } = req.body;

    const flight = await Flight.findByPk(flightId);
    if (!flight) {
      return res.status(404).json({ message: "Flight not found." });
    }

    const pilotUser = await User.findOne({ where: { id: pilotId, role: 'pilot' } });
    if (!pilotUser) {
      return res.status(404).json({ message: "Pilot user not found or user is not a pilot." });
    }

    flight.pilotId = pilotId;
    await flight.save();

    // Re-fetch the flight *with* the Pilot association
    const updatedFlight = await Flight.findByPk(flightId, {
        include: [
            { model: Airline, attributes: ["name", "code", "country"] },
            { model: Airport, as: "Origin" },
            { model: Airport, as: "Destination" },
            {
                model: User,
                as: 'Pilot',
                attributes: ['id', 'name', 'email']
            }
        ]
    });

    res.json({
        message: `Pilot ${pilotUser.name} assigned to flight ${updatedFlight.flightNumber}.`,
        flight: updatedFlight
    });

  } catch (error) {
    console.error("❌ Error assigning pilot:", error);
    res.status(500).json({ message: "Server error assigning pilot.", error: error.message });
  }
};

// Gets available dates for a route
export const getAvailableDates = async (req, res) => {
  try {
    const { origin_code, destination_code } = req.query;

    if (!origin_code || !destination_code) {
      return res.status(400).json({ message: "Origin and Destination codes are required." });
    }

    const flights = await Flight.findAll({
      where: {
        origin_code: origin_code,
        destination_code: destination_code,
        departureTime: {
          [Op.gte]: new Date()
        }
      },
      attributes: ['departureTime'],
      order: [['departureTime', 'ASC']]
    });

    const availableDates = [...new Set(
      flights.map(flight => flight.departureTime.toISOString().split('T')[0])
    )];

    res.json(availableDates);

  } catch (error) {
    console.error("Error fetching available dates:", error);
    res.status(500).json({ message: "Server error fetching dates" });
  }
};

export const getSeatMap = async (req, res) => {
  try {
    const { flightId, classId } = req.query;
    if (!flightId || !classId) {
      return res.status(400).json({ message: "Flight ID and Class ID are required." });
    }

    // 1. Get Class details (for total_seats)
    // We also check flight_id to ensure the class belongs to the flight
    const flightClass = await Class.findOne({
        where: { id: classId, flight_id: flightId }
    });

    if (!flightClass) {
      return res.status(404).json({ message: "Class not found for this flight." });
    }

    // 2. Get all booked seats for this flight AND class
    const bookedTickets = await Ticket.findAll({
      where: {
        flight_id: flightId,
        class_id: classId,
        status: 'Booked' // Only count booked tickets
      },
      attributes: ['seat_no']
    });
    // Create a Set for fast lookup, e.g., ["1A", "3C", "10B"]
    const takenSeats = new Set(bookedTickets.map(t => t.seat_no));

    // 3. Generate a seat layout (e.g., 6 seats per row: A-F)
    const seatsPerRow = 6;
    const totalRows = Math.ceil(flightClass.total_seats / seatsPerRow);
    const seatLayout = [];
    const seatLetters = ['A', 'B', 'C', 'D', 'E', 'F']; // Standard 3-3 config

    let seatCounter = 0;
    for (let row = 1; row <= totalRows; row++) {
        let rowSeats = [];
        for (let i = 0; i < seatsPerRow; i++) {
            seatCounter++;
            if (seatCounter > flightClass.total_seats) {
                break; // Stop if we've exceeded total_seats for this class
            }
            
            const seatNum = `${row}${seatLetters[i]}`;
            rowSeats.push({
                id: seatNum,
                isTaken: takenSeats.has(seatNum)
            });
        }
        seatLayout.push(rowSeats);
        if (seatCounter > flightClass.total_seats) break;
    }

    // Send all data to the frontend
    res.json({
      classType: flightClass.classType,
      totalSeats: flightClass.total_seats,
      layout: seatLayout, // The 2D array for rendering
      takenSeats: [...takenSeats] // Send the simple list as well
    });

  } catch (error) {
    console.error("❌ Error fetching seat map:", error);
    res.status(500).json({ message: "Server error fetching seat map" });
  }
};