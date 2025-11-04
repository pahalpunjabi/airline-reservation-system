import bcrypt from 'bcrypt';
import {
  sequelize,
  User,
  Airline,
  Airport,
  Flight,
  Class, // This is the 'ClassModel' from your file
  Booking,
  Passenger,
  Ticket,
  Payment,
} from './models/index.js'; // We import everything from the central index

// How many "salt rounds" to use for hashing. 10 is a good default.
const SALT_ROUNDS = 10;

/**
 * Main seeder function
 */
const seedDatabase = async () => {
  console.log('🌱 Starting database seeder...');

  try {
    // -----------------------------------------------------------------
    // 1. WIPE AND RECREATE ALL TABLES
    // -----------------------------------------------------------------
    // force: true will DROP all existing tables and recreate them.
    await sequelize.sync({ force: true });
    console.log('🔄 Database wiped and tables recreated.');

    // -----------------------------------------------------------------
    // 2. HASH PASSWORDS
    // -----------------------------------------------------------------
    const adminPass = await bcrypt.hash('admin123', SALT_ROUNDS);
    const pilotPass = await bcrypt.hash('pilot123', SALT_ROUNDS);
    const userPass = await bcrypt.hash('user123', SALT_ROUNDS);

    // -----------------------------------------------------------------
    // 3. CREATE USERS
    // -----------------------------------------------------------------
    // We create users first. We hardcode IDs for easy linking.
    const users = await User.bulkCreate([
      {
        id: 1,
        name: 'Admin User',
        username: 'admin',
        email: 'admin@airline.com',
        password: adminPass,
        role: 'admin',
      },
      {
        id: 2,
        name: 'Capt. John Smith',
        username: 'jsmith',
        email: 'pilot1@airline.com',
        password: pilotPass,
        role: 'pilot',
      },
      {
        id: 3,
        name: 'Capt. Maria Garcia',
        username: 'mgarcia',
        email: 'pilot2@airline.com',
        password: pilotPass,
        role: 'pilot',
      },
      {
        id: 4,
        name: 'Alice Johnson',
        username: 'alicej',
        email: 'user1@gmail.com',
        password: userPass,
        role: 'user',
      },
      {
        id: 5,
        name: 'Bob Brown',
        username: 'bobb',
        email: 'user2@gmail.com',
        password: userPass,
        role: 'user',
      },
    ]);
    console.log('👤 Users created (1 Admin, 2 Pilots, 2 Users).');

    // -----------------------------------------------------------------
    // 4. CREATE AIRLINES
    // -----------------------------------------------------------------
    // ✅ FIXED: Added 'code' and 'country' to fix your previous error.
    await Airline.bulkCreate([
      { id: 1, name: 'SkyLink Airways', code: 'SL', country: 'India' },
      { id: 2, name: 'Horizon Air', code: 'HA', country: 'India' },
    ]);
    console.log('✈️ Airlines created.');

    // -----------------------------------------------------------------
    // 5. CREATE AIRPORTS
    // -----------------------------------------------------------------
    // Note: The primary key is 'airport_code', not 'id'.
    await Airport.bulkCreate([
      {
        airport_code: 'DEL',
        name: 'Indira Gandhi International Airport',
        city: 'New Delhi',
        country: 'India',
      },
      {
        airport_code: 'BOM',
        name: 'Chhatrapati Shivaji Maharaj Intl. Airport',
        city: 'Mumbai',
        country: 'India',
      },
      {
        airport_code: 'BLR',
        name: 'Kempegowda International Airport',
        city: 'Bengaluru',
        country: 'India',
      },
    ]);
    console.log('📍 Airports created.');

    // -----------------------------------------------------------------
    // 6. CREATE FLIGHTS
    // -----------------------------------------------------------------
    // Now we link Airlines, Airports, and Pilots.
    const flight1Time = '2025-12-01T09:00:00Z'; // Store for ticket
    const flight2Time = '2025-12-02T14:30:00Z'; // Store for ticket

    await Flight.bulkCreate([
      {
        id: 1,
        flightNumber: 'SL101',
        departureTime: flight1Time,
        arrivalTime: '2025-12-01T11:15:00Z',
        price: 4500.0, // This is the *base* price. The Class fare will be used.
        pilotId: 2, // Capt. John Smith
        airline_id: 1, // SkyLink Airways
        origin_code: 'DEL', // From Delhi
        destination_code: 'BOM', // To Mumbai
      },
      {
        id: 2,
        flightNumber: 'HA202',
        departureTime: flight2Time,
        arrivalTime: '2025-12-02T16:00:00Z',
        price: 3200.0,
        pilotId: 3, // Capt. Maria Garcia
        airline_id: 2, // Horizon Air
        origin_code: 'BOM', // From Mumbai
        destination_code: 'BLR', // To Bengaluru
      },
    ]);
    console.log('🛫 Flights created.');

    // -----------------------------------------------------------------
    // 7. CREATE CLASSES (NEW SCHEMA)
    // -----------------------------------------------------------------
    // Classes are now specific to each flight.
    await Class.bulkCreate([
      // Classes for Flight 1 (SL101)
      { id: 1, classType: 'Economy', total_seats: 120, fare: 4500.0, flight_id: 1 },
      { id: 2, classType: 'Business', total_seats: 30, fare: 9000.0, flight_id: 1 },
      
      // Classes for Flight 2 (HA202)
      { id: 3, classType: 'Economy', total_seats: 100, fare: 3200.0, flight_id: 2 },
      { id: 4, classType: 'Business', total_seats: 20, fare: 6500.0, flight_id: 2 },
    ]);
    console.log('💺 Flight Classes created.');

    // -----------------------------------------------------------------
    // 8. CREATE A BOOKING (The whole flow)
    // -----------------------------------------------------------------
    // Let's make Alice (id: 4) book 2 tickets for Flight 1 (DEL -> BOM)
    // One for herself (Business) and one for Bob (Economy)
    // Total Cost: 9000 (Alice) + 4500 (Bob) = 13500

    // a) Create the Booking
    const booking1 = await Booking.create({
      booking_id: 1,
      pnr_no: 'SL-ABC12', // Fake PNR
      total_amount: 13500.0,
      status: 'Confirmed',
      user_id: 4, // Alice Johnson
    });
    console.log('📒 Booking 1 created for Alice.');

    // b) Create the Passengers for this Booking
    const [passenger1, passenger2] = await Passenger.bulkCreate([
      {
        passenger_id: 1,
        name: 'Alice Johnson', // Name from her user profile
        age: 30,
        gender: 'Female',
        booking_id: 1,
      },
      {
        passenger_id: 2,
        name: 'Bob Brown', // Her companion
        age: 32,
        gender: 'Male',
        booking_id: 1,
      },
    ]);
    console.log('🧍 Passengers for Booking 1 created.');

    // c) Create the Tickets for these Passengers
    await Ticket.bulkCreate([
      // Alice's Ticket (Business Class)
      {
        ticket_id: 1,
        seat_no: '2A',
        travel_date: flight1Time, // Must match the flight's departure
        status: 'Booked',
        flight_id: 1, // Flight SL101
        class_id: 2, // Business Class (id: 2, fare: 9000)
        passenger_id: 1, // Alice (id: 1)
      },
      // Bob's Ticket (Economy Class)
      {
        ticket_id: 2,
        seat_no: '14B',
        travel_date: flight1Time, // Must match the flight's departure
        status: 'Booked',
        flight_id: 1, // Flight SL101
        class_id: 1, // Economy Class (id: 1, fare: 4500)
        passenger_id: 2, // Bob (id: 2)
      },
    ]);
    console.log('🎟️ Tickets for Booking 1 created.');

    // d) Create the Payment for this Booking
    await Payment.create({
      payment_id: 1,
      booking_id: 1,
      transaction_id: 'txn_123abc456def', // Fake transaction ID
      payment_mode: 'Credit Card',
      amount: 13500.0, // Must match booking total
      status: 'Success',
    });
    console.log('💳 Payment for Booking 1 created.');

    // -----------------------------------------------------------------
    // 9. FINISH
    // -----------------------------------------------------------------
    console.log('✅ Database successfully seeded!');
  } catch (err) {
    console.error('❌ Error seeding database:', err);
  } finally {
    // Always close the connection
    await sequelize.close();
    console.log('Seeder finished and connection closed.');
  }
};

// Run the seeder function
seedDatabase();