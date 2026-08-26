const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Create a single in-app notification
 */
const createNotification = async ({
  recipientId,
  senderId = null,
  type = 'system',
  title,
  message,
  placeId = null,
  cleaningLogId = null,
}) => {
  try {
    if (!recipientId) return null;
    const notification = await Notification.create({
      recipient: recipientId,
      sender: senderId,
      type,
      title,
      message,
      place: placeId,
      cleaningLog: cleaningLogId,
    });
    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    return null;
  }
};

/**
 * Notify all admins and supervisors (e.g. when a task is completed)
 */
const notifyAdminsAndSupervisors = async ({
  senderId = null,
  type = 'completion',
  title,
  message,
  placeId = null,
  cleaningLogId = null,
}) => {
  try {
    const managers = await User.find({
      role: { $in: ['admin', 'supervisor'] },
    }).select('_id email name');

    const notifications = managers.map((m) => ({
      recipient: m._id,
      sender: senderId,
      type,
      title,
      message,
      place: placeId,
      cleaningLog: cleaningLogId,
    }));

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }
  } catch (error) {
    console.error('Error notifying admins and supervisors:', error);
  }
};

module.exports = {
  createNotification,
  notifyAdminsAndSupervisors,
};
