/**
 * Location Loader Utility
 * 
 * Loads Rwanda's geographic hierarchy data into memory on server startup.
 * This provides instant access to location data without database queries.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HIERARCHY_FILE = path.join(__dirname, '../data/rwanda_hierarchy.json');

let locationData = null;
let codeIndex = new Map();

/**
 * Load geographic hierarchy data into memory
 */
export function loadLocationData() {
  try {
    console.log('📍 Loading geographic hierarchy data...');

    if (!fs.existsSync(HIERARCHY_FILE)) {
      console.error(`❌ Error: Geographic data file not found at ${HIERARCHY_FILE}`);
      console.log('💡 Please run the code generator first: node utils/codeGenerator.js');
      process.exit(1);
    }

    const rawData = fs.readFileSync(HIERARCHY_FILE, 'utf-8');
    locationData = JSON.parse(rawData);
    codeIndex = new Map(locationData.map((loc) => [loc.code, loc]));

    console.log(`✅ Loaded ${locationData.length} location entries into memory`);
    
    const stats = {
      provinces: locationData.filter(loc => loc.level === 'Province').length,
      districts: locationData.filter(loc => loc.level === 'District').length,
      sectors: locationData.filter(loc => loc.level === 'Sector').length,
      cells: locationData.filter(loc => loc.level === 'Cell').length,
      villages: locationData.filter(loc => loc.level === 'Village').length
    };

    console.log('📊 Geographic Data Summary:');
    console.log(`   - Provinces: ${stats.provinces}`);
    console.log(`   - Districts: ${stats.districts}`);
    console.log(`   - Sectors:   ${stats.sectors}`);
    console.log(`   - Cells:     ${stats.cells}`);
    console.log(`   - Villages:  ${stats.villages}`);

    return locationData;

  } catch (error) {
    console.error('❌ Error loading geographic data:', error.message);
    process.exit(1);
  }
}

/**
 * Get all location data from memory
 */
export function getAllLocations() {
  if (!locationData) {
    throw new Error('Location data not loaded. Call loadLocationData() first.');
  }
  return locationData;
}

/**
 * Find location by code
 */
export function getLocationByCode(code) {
  if (!locationData) {
    throw new Error('Location data not loaded. Call loadLocationData() first.');
  }
  return codeIndex.get(code) || null;
}

/**
 * Find locations by level
 */
export function getLocationsByLevel(level) {
  if (!locationData) {
    throw new Error('Location data not loaded. Call loadLocationData() first.');
  }
  return locationData.filter(loc => loc.level === level);
}

/**
 * Find child locations for a given parent code
 */
export function getChildLocations(parentCode) {
  if (!locationData) {
    throw new Error('Location data not loaded. Call loadLocationData() first.');
  }
  return locationData.filter(loc => loc.parentCode === parentCode);
}

/**
 * Get full location path from code
 */
export function getLocationPath(code) {
  if (!locationData) {
    throw new Error('Location data not loaded. Call loadLocationData() first.');
  }

  const path = [];
  const location = getLocationByCode(code);

  if (!location) {
    return path;
  }

  let current = location;
  while (current) {
    path.unshift(current.code);
    if (current.parentCode) {
      current = getLocationByCode(current.parentCode);
    } else {
      break;
    }
  }

  return path;
}

/**
 * Search locations by name (case-insensitive)
 */
export function searchLocationsByName(searchTerm, level = null) {
  if (!locationData) {
    throw new Error('Location data not loaded. Call loadLocationData() first.');
  }

  const lowerSearchTerm = searchTerm.toLowerCase();
  let results = locationData.filter(loc => 
    loc.name.toLowerCase().includes(lowerSearchTerm)
  );

  if (level) {
    results = results.filter(loc => loc.level === level);
  }

  return results;
}
