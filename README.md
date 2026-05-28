# Beauty Studio - Premium Salon Website

A full-stack, responsive salon business website built with modern technologies.

## Tech Stack
- **Frontend**: HTML5, CSS3 (Tailwind CSS), Vanilla JavaScript
- **Backend**: Node.js, Express.js
- **Database**: MongoDB (Mongoose)
- **Icons**: Lucide Icons
- **Fonts**: Google Fonts (Outfit, Playfair Display)

## Features
- **Premium Design**: Sleek dark/gold theme with modern typography and animations.
- **Service Management**: Categorized services with pricing and duration.
- **Booking System**: Online appointment booking with business hours validation (7:30 AM - 1:00 PM & 4:00 PM - 9:00 PM).
- **Duplicate Prevention**: Prevents double bookings for the same time slot.
- **Admin Dashboard**: Real-time management of bookings (View, Update Status, Delete, Filter).
- **Responsive**: Fully optimized for mobile and desktop.
- **WhatsApp Integration**: Floating button for quick customer support.

## Project Structure
```
beauty-studio/
├── backend/
│   ├── config/         # DB Connection
│   ├── controllers/    # Business Logic
│   ├── models/         # Mongoose Schemas
│   ├── routes/         # API Endpoints
│   ├── .env            # Environment Variables
│   └── server.js       # Entry Point
└── frontend/
    ├── css/            # Custom Styles
    ├── public/         # Images & Assets
    ├── index.html      # Landing Page
    ├── booking.html    # Appointment Form
    └── admin.html      # Dashboard
```

## Setup Instructions

### 1. Prerequisites
- Node.js installed
- MongoDB installed and running locally (or a MongoDB Atlas URI)

### 2. Backend Setup
1. Open terminal in the `backend` folder:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `.env` file (already created with defaults):
   - `MONGO_URI`: Your MongoDB connection string.
   - `PORT`: Server port (default 5000).

4. Start the server:
   ```bash
   npm start
   ```

### 3. Frontend Setup
1. Since it's a static frontend, you can simply open `frontend/index.html` in any browser.
2. Alternatively, use a local server like `Live Server` in VS Code for better performance.

### 4. Admin Access
- Navigate to `admin.html` (linked in the footer of the main page) to manage bookings.

## Business Rules
- **Working Hours**: Bookings are only accepted between 7:30 AM – 1:00 PM and 4:00 PM – 9:00 PM.
- **Validation**: Mobile number must be 10 digits.
- **Slot Collision**: The system checks if a date and time slot is already taken before confirming a new booking.
