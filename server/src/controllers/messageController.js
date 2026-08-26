const Message = require('../models/Message');
const User = require('../models/User');
const { createNotification } = require('../services/notificationService');

/**
 * @desc  Get list of conversation contacts for current user (Supervisors/Admins for cleaners, Cleaners for supervisors/admins)
 * @route GET /api/messages/contacts
 * @access Private
 */
const getContacts = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const currentUserRole = req.user.role;

    let filter = {};
    if (currentUserRole === 'cleaner') {
      // Cleaners can message Supervisors and Admins
      filter = { role: { $in: ['supervisor', 'admin'] } };
    } else {
      // Supervisors and Admins can message Cleaners (and other Supervisors/Admins)
      filter = { _id: { $ne: currentUserId } };
    }

    const contacts = await User.find(filter)
      .select('name email role')
      .sort({ role: 1, name: 1 });

    // Fetch unread message counts per contact
    const unreadCounts = await Message.aggregate([
      {
        $match: {
          recipient: currentUserId,
          read: false,
        },
      },
      {
        $group: {
          _id: '$sender',
          count: { $sum: 1 },
        },
      },
    ]);

    const unreadMap = {};
    unreadCounts.forEach((u) => {
      unreadMap[u._id.toString()] = u.count;
    });

    const enrichedContacts = contacts.map((c) => ({
      ...c.toObject(),
      unreadCount: unreadMap[c._id.toString()] || 0,
    }));

    res.json(enrichedContacts);
  } catch (error) {
    console.error('Error fetching contacts:', error);
    res.status(500).json({ message: 'Failed to fetch message contacts' });
  }
};

/**
 * @desc  Get messages between logged in user and another user
 * @route GET /api/messages/:otherUserId
 * @access Private
 */
const getMessages = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const { otherUserId } = req.params;

    const messages = await Message.find({
      $or: [
        { sender: currentUserId, recipient: otherUserId },
        { sender: otherUserId, recipient: currentUserId },
      ],
    })
      .sort({ createdAt: 1 })
      .populate('sender', 'name email role')
      .populate('recipient', 'name email role');

    // Mark unread messages sent by otherUser to currentUser as read
    await Message.updateMany(
      {
        sender: otherUserId,
        recipient: currentUserId,
        read: false,
      },
      { read: true }
    );

    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ message: 'Failed to fetch messages' });
  }
};

/**
 * @desc  Send a new chat message
 * @route POST /api/messages
 * @access Private
 */
const sendMessage = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { recipientId, text, placeId } = req.body;

    if (!recipientId || !text || !text.trim()) {
      return res.status(400).json({ message: 'Recipient and message text are required' });
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient user not found' });
    }

    const message = await Message.create({
      sender: senderId,
      recipient: recipientId,
      text: text.trim(),
      place: placeId || null,
    });

    const populated = await message.populate([
      { path: 'sender', select: 'name email role' },
      { path: 'recipient', select: 'name email role' },
    ]);

    // Send an in-app notification alert to the recipient
    createNotification({
      recipientId,
      senderId,
      type: 'system',
      title: `💬 Message from ${req.user.name}`,
      message: text.length > 80 ? `${text.substring(0, 80)}...` : text,
      placeId: placeId || null,
    }).catch((err) => console.error('Error dispatching message notification:', err));

    res.status(201).json(populated);
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({ message: 'Failed to send message' });
  }
};

/**
 * @desc  Get global unread messages count for current user
 * @route GET /api/messages/unread/count
 * @access Private
 */
const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await Message.countDocuments({
      recipient: req.user._id,
      read: false,
    });
    res.json({ unreadCount });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({ message: 'Failed to count unread messages' });
  }
};

module.exports = {
  getContacts,
  getMessages,
  sendMessage,
  getUnreadCount,
};
