const cron = require('node-cron');
const Place = require('../models/Place');
const { sendAssignmentEmail } = require('../services/emailService');

/**
 * Check for pending/in-progress assigned places and send reminder emails every 6 hours.
 */
const runReminderJob = async () => {
  console.log('⏰ Running 6-hour cleaner reminder check...');
  try {
    const pendingPlaces = await Place.find({
      cleaningStatus: { $ne: 'completed' },
      status: 'active',
    })
      .populate('assignedCleaners', 'name email role')
      .populate('floors.areas.assignedCleaners', 'name email role');

    for (const place of pendingPlaces) {
      // Gather all unique cleaners assigned to this place (place-level + area-level)
      const cleanerMap = new Map();

      if (Array.isArray(place.assignedCleaners)) {
        for (const cleaner of place.assignedCleaners) {
          if (cleaner && cleaner.email) {
            cleanerMap.set(cleaner._id.toString(), {
              cleaner,
              areas: [],
            });
          }
        }
      }

      if (Array.isArray(place.floors)) {
        for (const floor of place.floors) {
          if (Array.isArray(floor.areas)) {
            for (const area of floor.areas) {
              if (Array.isArray(area.assignedCleaners)) {
                for (const cleaner of area.assignedCleaners) {
                  if (cleaner && cleaner.email) {
                    const cId = cleaner._id.toString();
                    if (!cleanerMap.has(cId)) {
                      cleanerMap.set(cId, { cleaner, areas: [] });
                    }
                    cleanerMap.get(cId).areas.push({
                      floorName: floor.floorName,
                      areaName: area.name,
                      estimatedMinutes: area.estimatedMinutes,
                    });
                  }
                }
              }
            }
          }
        }
      }

      // Send reminder email & in-app notification to each cleaner who still has pending work on this place
      const { createNotification } = require('../services/notificationService');
      for (const { cleaner, areas } of cleanerMap.values()) {
        await sendAssignmentEmail({
          cleaner,
          place,
          areas,
          isReminder: true,
        });

        await createNotification({
          recipientId: cleaner._id,
          type: 'reminder',
          title: `⏰ Task Reminder: ${place.name}`,
          message: `Your cleaning assignment at ${place.name} is still pending. Tap to open and start cleaning.`,
          placeId: place._id,
        });
      }
    }
  } catch (error) {
    console.error('❌ Error during reminder job:', error);
  }
};

const initReminderCron = () => {
  // Run every 6 hours (at minute 0 of hour 0, 6, 12, 18)
  cron.schedule('0 */6 * * *', runReminderJob);
  console.log('⏳ Automated 6-hour cleaner reminder cron job initialized (runs every 6 hours)');
};

module.exports = {
  initReminderCron,
  runReminderJob,
};
