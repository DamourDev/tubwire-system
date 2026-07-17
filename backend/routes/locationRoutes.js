/**
 * Location Routes
 * 
 * Defines all location/geographic data endpoints
 */

import express from 'express';
import {
  getAllLocationsController,
  getLocationByCodeController,
  getLocationsByLevelController,
  getChildLocationsController,
  getLocationPathController,
  searchLocationsController,
  getLocationStatsController,
  getProvinces,
  getDistrictsByProvince,
  getSectorsByDistrict,
  getCellsBySector,
  getVillagesByCell
} from '../controllers/locationController.js';

const router = express.Router();

router.get('/', getAllLocationsController);
router.get('/stats', getLocationStatsController);
router.get('/search', searchLocationsController);
router.get('/code/:code', getLocationByCodeController);
router.get('/level/:level', getLocationsByLevelController);
router.get('/children/:parentCode', getChildLocationsController);
router.get('/path/:code', getLocationPathController);

router.get('/provinces', getProvinces);
router.get('/districts/:provinceCode', getDistrictsByProvince);
router.get('/sectors/:districtCode', getSectorsByDistrict);
router.get('/cells/:sectorCode', getCellsBySector);
router.get('/villages/:cellCode', getVillagesByCell);

export default router;
