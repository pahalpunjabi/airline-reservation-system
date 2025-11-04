✈️ Airline Reservation System (DBMS Project)

This is a complete, full-stack Airline Reservation System built with a Node.js backend and a pure HTML/CSS/JavaScript frontend.

The backend uses Express, Sequelize ORM, and MySQL. The frontend is built with vanilla JavaScript and demonstrates dynamic content, user authentication, and API communication.

Features

User Management: Secure user registration and login with JWT (JSON Web Tokens).

Profile Management: Logged-in users can update their name, email, and password.

Flight Search: Dynamic flight search based on origin, destination, and date.

Visual Seat Map: Interactive seat map for selection during checkout.

Booking Flow: Full booking process from search -> select -> passenger details -> payment -> confirmation.

Admin Dashboard: A separate, protected admin panel (/admin.html) to manage the entire system.

Full CRUD: Admins can Create, Read, Update, and Delete:

Users

Airlines

Airports

Flights

Flight Classes

Tickets

Pilot Panel: A separate dashboard (/pilot.html) for users with the "pilot" role to view their assigned flights.

Reporting: An admin report generation tool to view activity by user or pilot.

Tech Stack

Backend: Node.js, Express.js

Database: MySQL

ORM: Sequelize

Authentication: JWT (JSON Web Tokens), bcrypt.js

Frontend: HTML5, CSS3, Vanilla JavaScript (ESM)

Security: helmet for CSP, cors

Tooling: morgan for logging, dotenv for environment variables

🚀 How to Run This Project Locally

Follow these instructions to get the project running on your local machine.

Prerequisites

You must have the following software installed:

Node.js (LTS version recommended)

A local MySQL server (e.g., MySQL Workbench or XAMPP)

Git

Installation & Setup

Clone the Repository:
Open your terminal and clone the repository. (You'll need to provide your friends with your repo link).

git clone [https://github.com/NevilTenson/airline-reservation-system.git](https://github.com/NevilTenson/airline-reservation-system.git)


Navigate to Project:

cd airline-reservation-system


Checkout the Correct Branch:
All the latest features are on the feature/pilot-admin-complete branch.

git checkout feature/pilot-admin-complete


Set Up the Database:

Start your local MySQL server.

Open your MySQL tool (like MySQL Workbench) and run the following command to create the database:

CREATE DATABASE airlineDB;


Configure the Backend:

Navigate into the backend folder:

cd backend


Install Dependencies:

npm install


Set Up Environment: Copy the example .env file.

# On Windows
copy .env.example .env

# On Mac/Linux
cp .env.example .env


Edit the .env file: Open the new .env file in a text editor. Fill in the DB_USER and DB_PASSWORD for your local MySQL server.

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=airlineDB
JWT_SECRET=this_is_a_secret_key_change_it_if_you_want


(Optional but Recommended) Seed the Database:
Run the seed script to populate your database with sample airlines, airports, flights, and test users.

node seed.js


Run the Server:

node server.js


You should see a message: 🚀 Server running on port 5000

Access the Application

You're all set!

Open your browser and go to: http://localhost:5000/