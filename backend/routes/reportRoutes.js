import express from 'express';
import { Op } from 'sequelize';
import { protect, adminOnly } from '../middlewares/authMiddleware.js';

// Import all necessary models
import {
  User,
  Ticket,
  Flight,
  Airline,
  Airport,
  Class,
  Passenger,
  Booking
} from '../models/index.js';

const router = express.Router();

/**
 * @route   GET /api/reports
 * @desc    Get an activity report for a specific user ID
 * @access  Private (Admin)
 * @query   userId (integer) - The ID of the user to search for
 */
router.get('/', protect, adminOnly, async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.status(400).json({ message: 'User ID query parameter is required.' });
  }

  console.log(`🔍 Generating report for user ID: ${userId}`);

  try {
    const user = await User.findByPk(userId);

    if (!user) {
      console.log(`❓ User not found with ID '${userId}'`);
      return res.status(404).json({ message: `User not found with ID '${userId}'` });
    }

    console.log(`👤 User found: ${user.name} (ID: ${user.id})`);

    // --- FIND USER'S TICKETS ---
    console.log(`🎫 Fetching tickets for user ID: ${user.id}`);
    const tickets = await Ticket.findAll({
      include: [
        {
          model: Passenger,
          required: true,
          include: [
            {
              model: Booking,
              required: true,
              where: { user_id: user.id } // Correct column name
            }
          ]
        },
        {
          model: Flight,
          include: [
            { model: Airline },
            { model: Airport, as: 'Origin' },
            { model: Airport, as: 'Destination' }
          ]
        },
        { model: Class }
      ]
    });
    console.log(`✅ Found ${tickets.length} tickets for user ${user.name}`);

    // --- (THIS IS THE FIX) ---
    // Report 2: Pilot's Assigned Flights
    let assignedFlights = []; // Initialize as empty array
    if (user.role === 'pilot') {
      console.log(`👨‍✈️ Fetching assigned flights for pilot ID: ${user.id}`);
      
      // --- UNCOMMENTED AND CORRECTED THIS QUERY ---
      assignedFlights = await Flight.findAll({
        where: { pilotId: user.id }, // Find flights matching the pilot's ID
        include: [
          { model: Airline },
          { model: Airport, as: 'Origin', attributes: ['city', 'airport_code'] },
          { model: Airport, as: 'Destination', attributes: ['city', 'airport_code'] }
        ],
        order: [['departureTime', 'ASC']]
      });
      // --- END FIX ---
      
       console.log(`✅ Found ${assignedFlights.length} assigned flights`);
    }

    // Send the complete report as JSON
    const reportData = {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      totalBookings: tickets.length, // This is the ticket count
      bookings: tickets, // List of tickets associated with the user
      assignedFlights: assignedFlights // This now contains the pilot's flights
    };

    console.log("✅ Report generated successfully.");
    res.json(reportData);

  } catch (err) {
    console.error('💥 Report generation error:', err);
    res.status(500).json({ message: 'Server error generating report.' });
  }
});

export default router;

