/**
 * Database Seeder
 * 
 * Seeds the database with the initial Admin user if it doesn't exist.
 * 
 * Usage: node utils/seeder.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import connectDB from '../config/db.js';

dotenv.config();

/**
 * Seed the Admin user
 */
async function seedAdmin() {
  try {
    const existingAdmin = await User.findOne({ role: 'Admin' });

    if (existingAdmin) {
      console.log('ℹ️  Admin user already exists. Skipping seed.');
      return;
    }

    const adminData = {
      email: 'admin@tubwire.rw',
      password: 'Admin@2024',
      fullName: 'System Administrator',
      phoneNumber: '+250788000000',
      role: 'Admin',
      assignedLocationId: null,
      supervisorId: null
    };

    const admin = await User.create(adminData);

    console.log('✅ Admin user created successfully');
    console.log('📧 Email:', admin.email);
    console.log('🔑 Default Password: Admin@2024');
    console.log('⚠️  IMPORTANT: Please change the default password after first login!\n');

  } catch (error) {
    console.error('❌ Error seeding Admin user:', error.message);
    throw error;
  }
}

/**
 * Main execution function
 */
async function main() {
  try {
    console.log('🌱 Starting database seeding...\n');

    await connectDB();
    console.log('');

    await seedAdmin();

    console.log('✨ Seeding completed successfully!\n');
    process.exit(0);

  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { seedAdmin };
