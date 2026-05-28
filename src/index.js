// CORS Headers Configuration
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

// Response Helpers
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
    },
  });
}

function errorResponse(message, status = 400) {
  return jsonResponse({ message }, status);
}

function logBooking(message, meta = {}) {
  console.log(`[BOOKING] ${message}`, meta);
}

// Telegram Notification Utility
async function sendTelegramMessage(env, message) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    console.error('Telegram Bot Token or Chat ID not found in environment variables.');
    return;
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
      }),
    });
    console.log(res);
    if (!res.ok) {
      console.error('Telegram API error status:', res.status, await res.text());
    }
  } catch (error) {
    console.error('Failed to send Telegram message:', error);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    // Handle CORS preflight options request
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    try {
      // Route mapping
      // GET /api/bookings -> Get all bookings
      if (pathname === '/api/bookings' && request.method === 'GET') {
        logBooking('Fetch all bookings', { method: request.method, pathname });

        const { results } = await env.DB.prepare(
          "SELECT * FROM bookings ORDER BY date ASC, timeSlot ASC"
        ).all();

        // Parse extraServices from JSON string to array for compatibility
        const parsedResults = results.map(row => {
          try {
            return {
              ...row,
              extraServices: JSON.parse(row.extraServices || '[]')
            };
          } catch {
            return {
              ...row,
              extraServices: []
            };
          }
        });

        return jsonResponse(parsedResults);
      }

      // POST /api/bookings -> Create booking
      if (pathname === '/api/bookings' && request.method === 'POST') {
        const body = await request.json();
        const { customerName, mobileNumber, service, date, timeSlot } = body;

        // Basic validations
        if (!customerName) return errorResponse('Please add a customer name');
        if (!mobileNumber) return errorResponse('Please add a mobile number');
        if (!service) return errorResponse('Please select a service');
        if (!date) return errorResponse('Please select a date');
        if (!timeSlot) return errorResponse('Please select a time slot');

        // Phone number validation: 10 digit number
        if (!/\d{10}/.test(mobileNumber)) {
          return errorResponse(`${mobileNumber} is not a valid 10-digit phone number!`);
        }

        // Check for duplicate booking in the same slot
        const existingBooking = await env.DB.prepare(
          "SELECT id FROM bookings WHERE date = ? AND timeSlot = ? AND status != 'Cancelled' LIMIT 1"
        ).bind(date, timeSlot).first();

        logBooking('Create booking request', {
          customerName,
          mobileNumber,
          service,
          date,
          timeSlot,
          duplicateCheck: !!existingBooking,
        });

        if (existingBooking) {
          logBooking('Booking slot already taken', { date, timeSlot, existingBookingId: existingBooking.id });
          return errorResponse('This time slot is already booked. Please choose another.');
        }

        // Insert booking and return the inserted row using SQLite RETURNING clause
        const booking = await env.DB.prepare(
          `INSERT INTO bookings (customerName, mobileNumber, service, date, timeSlot) 
           VALUES (?, ?, ?, ?, ?) 
           RETURNING *`
        ).bind(customerName, mobileNumber, service, date, timeSlot).first();

        // Format date for Telegram message
        let formattedDate = date;
        try {
          formattedDate = new Date(date).toLocaleDateString();
        } catch { }

        // Send Telegram Notification
        const telegramMsg = `
<b>🆕 New Appointment Booked!</b>
---------------------------
<b>👤 Customer:</b> ${customerName}
<b>📞 Mobile:</b> ${mobileNumber}
<b>💇 Service:</b> ${service}
<b>📅 Date:</b> ${formattedDate}
<b>⏰ Time:</b> ${timeSlot}
---------------------------
Check admin panel for details.
        `;
        // Await telegram notification so Cloudflare Worker stays alive to complete the send
        await sendTelegramMessage(env, telegramMsg);

        // Convert extraServices to array for client
        try {
          booking.extraServices = JSON.parse(booking.extraServices || '[]');
        } catch {
          booking.extraServices = [];
        }

        logBooking('Booking created', { bookingId: booking.id, customerName, service, date, timeSlot });
        return jsonResponse(booking, 201);
      }

      // PUT /api/bookings/:id -> Update booking status
      if (pathname.startsWith('/api/bookings/') && request.method === 'PUT') {
        const id = pathname.split('/').pop();
        const body = await request.json();
        const { status } = body;

        logBooking('Update booking request', { id, status });

        if (!status) {
          logBooking('Update booking failed: missing status', { id });
          return errorResponse('Status is required');
        }

        const validStatuses = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
        if (!validStatuses.includes(status)) {
          return errorResponse(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
        }

        // Check if booking exists
        const exists = await env.DB.prepare(
          "SELECT id FROM bookings WHERE id = ? LIMIT 1"
        ).bind(id).first();

        if (!exists) {
          return errorResponse('Booking not found', 404);
        }

        // Update booking and return updated row
        const updatedBooking = await env.DB.prepare(
          `UPDATE bookings 
           SET status = ?, updatedAt = datetime('now') 
           WHERE id = ? 
           RETURNING *`
        ).bind(status, id).first();

        // Convert extraServices to array for client
        try {
          updatedBooking.extraServices = JSON.parse(updatedBooking.extraServices || '[]');
        } catch {
          updatedBooking.extraServices = [];
        }

        logBooking('Booking updated', { bookingId: id, status });
        return jsonResponse(updatedBooking);
      }

      // DELETE /api/bookings/:id -> Delete booking
      if (pathname.startsWith('/api/bookings/') && request.method === 'DELETE') {
        const id = pathname.split('/').pop();

        logBooking('Delete booking request', { bookingId: id });

        // Check if booking exists
        const exists = await env.DB.prepare(
          "SELECT id FROM bookings WHERE id = ? LIMIT 1"
        ).bind(id).first();

        if (!exists) {
          logBooking('Delete booking failed: not found', { bookingId: id });
          return errorResponse('Booking not found', 404);
        }

        // Delete booking
        await env.DB.prepare(
          "DELETE FROM bookings WHERE id = ?"
        ).bind(id).run();

        logBooking('Booking removed', { bookingId: id });
        return jsonResponse({ message: 'Booking removed' });
      }

      // Not Found
      return jsonResponse({ message: 'Not Found' }, 404);

    } catch (err) {
      console.error(err);
      return jsonResponse({ message: err.message || 'Internal Server Error' }, 500);
    }
  },
};
