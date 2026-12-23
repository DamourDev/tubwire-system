/**
 * Database Seeder
 *
 * Creates the initial Admin user if none exists. Idempotent: when an Admin
 * already exists nothing is modified.
 *
 * Reads ADMIN_EMAIL, ADMIN_PASSWORD (required for a new Admin), ADMIN_FULL_NAME
 * and ADMIN_PHONE from the environment.
 *
 * Usage: npm run seed
 */

import path from 'path';
import { pathToFileURL } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import connectDB from '../config/db.js';

dotenv.config();

/**
 * Seed the Admin user. Returns 'created' or 'exists'.
 */
async function seedAdmin() {
  const existingAdmin = await User.exists({ role: 'Admin' });

  if (existingAdmin) {
    console.log('ℹ️  An Admin user already exists. Nothing to do.');
    return 'exists';
  }

  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    throw new Error('ADMIN_PASSWORD is required to create the first Admin. Set it in backend/.env.');
  }

  const admin = await User.create({
    email: process.env.ADMIN_EMAIL || 'admin@tubwire.rw',
    password,
    fullName: process.env.ADMIN_FULL_NAME || 'System Administrator',
    phoneNumber: process.env.ADMIN_PHONE || '+250788000000',
    role: 'Admin',
    assignedLocationId: null,
    supervisorId: null
  });

  console.log('✅ Admin user created successfully');
  console.log('📧 Email:', admin.email);
  return 'created';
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

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  }
}

// Windows-safe entrypoint check (process.argv[1] is a drive path there, not a file:// URL)
export const isEntrypoint = (metaUrl, argv1 = process.argv[1]) =>
  Boolean(argv1) && pathToFileURL(path.resolve(argv1)).href === metaUrl;

if (isEntrypoint(import.meta.url)) {
  main();
}

export { seedAdmin };
