/**
 * Seed & Auto-bootstrap script for the single facility with the 13 designated areas
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Place = require('./models/Place');
const User = require('./models/User');

const DEFAULT_AREAS = [
  { name: 'Main Lobby', type: 'lobby', estimatedMinutes: 20 },
  { name: 'Resturant', type: 'kitchen', estimatedMinutes: 30 },
  { name: 'Public area wash rooms', type: 'restroom', estimatedMinutes: 25 },
  { name: 'Staff break room', type: 'room', estimatedMinutes: 15 },
  { name: 'Sauna', type: 'sauna', estimatedMinutes: 20 },
  { name: 'Meeting room 1', type: 'room', estimatedMinutes: 15 },
  { name: 'Meeting room 2', type: 'room', estimatedMinutes: 15 },
  { name: 'Meeting Room 3', type: 'room', estimatedMinutes: 15 },
  { name: 'Stair -A', type: 'corridor', estimatedMinutes: 10 },
  { name: 'Stair -B', type: 'corridor', estimatedMinutes: 10 },
  { name: 'Stair -C', type: 'corridor', estimatedMinutes: 10 },
  { name: 'staff Changing room -Ladies', type: 'restroom', estimatedMinutes: 15 },
  { name: 'Staff changing room -Gents', type: 'restroom', estimatedMinutes: 15 },
];

const seedDefaultFacility = async () => {
  try {
    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      admin = await User.findOne();
    }
    if (!admin) {
      console.log('⚠️ No user found yet to attach place creator.');
      return;
    }

    const NORLANDIA_IMAGE = '/norlandia-hotel.jpg';

    const allPlaces = await Place.find();
    if (allPlaces.length === 0) {
      const place = await Place.create({
        name: 'Norlandia Hotel',
        address: 'Main Facility Location',
        images: [NORLANDIA_IMAGE],
        location: {
          type: 'Point',
          coordinates: [79.8612, 6.9271],
        },
        estimatedTimeMinutes: 60,
        frequency: 'daily',
        description: 'Facility daily cleaning schedule with 13 standard zones.',
        workersNeeded: 2,
        timeOfDay: 'anytime',
        geofenceEnabled: false,
        createdBy: admin._id,
        floors: [
          {
            floorName: 'Main Facility Areas',
            floorNumber: 1,
            areas: DEFAULT_AREAS,
          },
        ],
      });
      console.log(`✅ Seeded default facility with 13 areas: ${place.name}`);
    } else {
      for (const p of allPlaces) {
        if (p.status === 'pending') {
          p.status = 'active';
        }
        // Update name/images if norlandia or main facility
        if (p.name.toLowerCase().includes('norlandia') || allPlaces.length === 1 || p.name === 'Main Facility') {
          p.name = 'Norlandia Hotel';
          p.images = [NORLANDIA_IMAGE];
        }
        if (!p.images || p.images.length === 0) {
          p.images = [NORLANDIA_IMAGE];
        }
        if (!p.floors || p.floors.length === 0 || !p.floors[0].areas || p.floors[0].areas.length < 13) {
          p.floors = [
            {
              floorName: 'Main Facility Areas',
              floorNumber: 1,
              areas: DEFAULT_AREAS,
            },
          ];
          p.markModified('floors');
        }
        await p.save();
        console.log(`✅ Updated ${p.name} with Norlandia Hotel image & 13 standard areas`);
      }
    }
  } catch (err) {
    console.error('Error seeding default facility:', err.message);
  }
};

module.exports = seedDefaultFacility;

// Run directly if invoked from CLI
if (require.main === module) {
  mongoose
    .connect(process.env.MONGO_URI)
    .then(async () => {
      await seedDefaultFacility();
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
