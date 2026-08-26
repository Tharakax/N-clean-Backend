const nodemailer = require('nodemailer');

// Helper to create transporter based on environment config or fallback test account
let transporter = null;

const createTransporter = async () => {
  if (transporter) return transporter;

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    // Convenient Gmail App Password setup
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });
  } else {
    // Generate an Ethereal test account if no credentials are configured (great for local test / preview)
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log('📧 Created Ethereal test SMTP transporter for cleaner emails:', testAccount.user);
  }

  return transporter;
};

/**
 * Send an assignment email to a cleaner
 */
const sendAssignmentEmail = async ({ cleaner, place, areas = [], isReminder = false }) => {
  if (!cleaner || !cleaner.email) return;

  try {
    const transport = await createTransporter();

    const subject = isReminder
      ? `⏰ Reminder: Pending Cleaning Task at ${place.name}`
      : `🧹 New Cleaning Task Assigned: ${place.name}`;

    const directionsUrl =
      place.googleMapsUrl ||
      (place.location?.coordinates && place.location.coordinates.length === 2
        ? `https://www.google.com/maps/dir/?api=1&destination=${place.location.coordinates[1]},${place.location.coordinates[0]}`
        : 'https://maps.google.com');

    const appUrl = process.env.CLIENT_URL || 'http://localhost:3000';

    const areaListHtml =
      areas.length > 0
        ? `<ul>${areas.map((a) => `<li><strong>${a.floorName}:</strong> ${a.areaName} (${a.estimatedMinutes || 15} mins)</li>`).join('')}</ul>`
        : `<p>Whole location cleaning assignment.</p>`;

    const html = `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 30px 20px; border-radius: 16px; max-width: 600px; margin: 0 auto;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="color: #10b981; font-size: 26px; margin: 0; letter-spacing: -0.5px;">N-CLEAN</h1>
          <p style="color: #94a3b8; font-size: 13px; margin: 4px 0 0;">Automated Staff Task Notification</p>
        </div>

        <div style="background-color: #1e293b; border-radius: 12px; padding: 24px; border: 1px solid rgba(255,255,255,0.08);">
          <h2 style="font-size: 18px; color: #fff; margin-top: 0;">
            ${isReminder ? '⏰ Cleaning Reminder' : '🧹 You have a new cleaning assignment!'}
          </h2>
          <p style="font-size: 14px; color: #cbd5e1; line-height: 1.5;">
            Hi <strong>${cleaner.name}</strong>,<br/>
            ${
              isReminder
                ? `This is a reminder that your assigned cleaning task at <strong>${place.name}</strong> is still pending.`
                : `You have been assigned to clean <strong>${place.name}</strong>.`
            }
          </p>

          <div style="background-color: #0f172a; border-radius: 8px; padding: 14px 16px; margin: 18px 0; border: 1px solid rgba(255,255,255,0.05);">
            <div style="font-size: 13px; color: #94a3b8; margin-bottom: 4px;">📍 <strong>Address:</strong> ${place.address}</div>
            <div style="font-size: 13px; color: #94a3b8; margin-bottom: 4px;">⏱️ <strong>Estimated Duration:</strong> ${place.estimatedTimeMinutes} minutes</div>
            <div style="font-size: 13px; color: #94a3b8; margin-bottom: 4px;">☀️ <strong>Shift / Time of Day:</strong> ${place.timeOfDay || 'anytime'}</div>
            <div style="font-size: 13px; color: #94a3b8;">🔄 <strong>Frequency:</strong> ${place.frequency}</div>
          </div>

          <div style="margin: 18px 0;">
            <strong style="font-size: 13px; color: #60a5fa; text-transform: uppercase; letter-spacing: 0.5px;">Your Assigned Areas:</strong>
            <div style="font-size: 13.5px; color: #e2e8f0; margin-top: 6px;">
              ${areaListHtml}
            </div>
          </div>

          <div style="display: flex; gap: 10px; margin-top: 24px; flex-wrap: wrap;">
            <a href="${appUrl}/dashboard" style="background: linear-gradient(135deg, #10b981, #059669); color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
              🚀 Open Cleaner Dashboard
            </a>
            <a href="${directionsUrl}" target="_blank" style="background: rgba(59, 130, 246, 0.2); border: 1px solid rgba(59, 130, 246, 0.4); color: #93c5fd; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">
              🧭 Google Maps Navigation
            </a>
          </div>
        </div>

        <div style="text-align: center; margin-top: 24px; font-size: 12px; color: #64748b;">
          N-CLEAN Automated Cleaning Tracking System • Reminders repeat every 6 hours until task is completed.
        </div>
      </div>
    `;

    const info = await transport.sendMail({
      from: process.env.EMAIL_FROM || '"N-CLEAN Tracker" <no-reply@nclean.com>',
      to: cleaner.email,
      subject,
      html,
    });

    console.log(`✉️ Email sent to ${cleaner.email} (${subject}) - MessageId: ${info.messageId}`);
    if (nodemailer.getTestMessageUrl(info)) {
      console.log(`🔗 Preview Email: ${nodemailer.getTestMessageUrl(info)}`);
    }

    return info;
  } catch (error) {
    console.error(`❌ Failed to send email to ${cleaner.email}:`, error);
  }
};

module.exports = {
  sendAssignmentEmail,
};
