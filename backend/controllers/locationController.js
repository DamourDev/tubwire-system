/**
 * Location Controller
 * 
 * Provides API endpoints to query the in-memory geographic hierarchy data.
 */

import {
  getAllLocations,
  getLocationByCode,
  getLocationsByLevel,
  getChildLocations,
  getLocationPath,
  searchLocationsByName
} from '../utils/locationLoader.js';

/**
 * Get all locations
 */
export const getAllLocationsController = (req, res) => {
  try {
    const locations = getAllLocations();

    res.status(200).json({
      status: 'success',
      results: locations.length,
      data: {
        locations
      }
    });
  } catch (error) {
    console.error('Get all locations error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch locations',
      error: error.message
    });
  }
};

/**
 * Get location by code
 */
export const getLocationByCodeController = (req, res) => {
  try {
    const { code } = req.params;
    const location = getLocationByCode(code);

    if (!location) {
      return res.status(404).json({
        status: 'error',
        message: `Location with code '${code}' not found`
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        location
      }
    });
  } catch (error) {
    console.error('Get location by code error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch location',
      error: error.message
    });
  }
};

/**
 * Get locations by administrative level
 */
export const getLocationsByLevelController = (req, res) => {
  try {
    const { level } = req.params;
    
    const validLevels = ['Province', 'District', 'Sector', 'Cell', 'Village'];
    if (!validLevels.includes(level)) {
      return res.status(400).json({
        status: 'error',
        message: `Invalid level. Must be one of: ${validLevels.join(', ')}`
      });
    }

    const locations = getLocationsByLevel(level);

    res.status(200).json({
      status: 'success',
      results: locations.length,
      data: {
        locations
      }
    });
  } catch (error) {
    console.error('Get locations by level error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch locations',
      error: error.message
    });
  }
};

/**
 * Get child locations for a parent code
 */
export const getChildLocationsController = (req, res) => {
  try {
    const { parentCode } = req.params;
    
    const parent = getLocationByCode(parentCode);
    if (!parent) {
      return res.status(404).json({
        status: 'error',
        message: `Parent location with code '${parentCode}' not found`
      });
    }

    const children = getChildLocations(parentCode);

    res.status(200).json({
      status: 'success',
      parent: parent,
      results: children.length,
      data: {
        children
      }
    });
  } catch (error) {
    console.error('Get child locations error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch child locations',
      error: error.message
    });
  }
};

/**
 * Get full location path
 */
export const getLocationPathController = (req, res) => {
  try {
    const { code } = req.params;
    
    const location = getLocationByCode(code);
    if (!location) {
      return res.status(404).json({
        status: 'error',
        message: `Location with code '${code}' not found`
      });
    }

    const pathCodes = getLocationPath(code);
    const pathDetails = pathCodes.map(pathCode => getLocationByCode(pathCode));

    res.status(200).json({
      status: 'success',
      data: {
        targetLocation: location,
        pathCodes: pathCodes,
        pathDetails: pathDetails
      }
    });
  } catch (error) {
    console.error('Get location path error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch location path',
      error: error.message
    });
  }
};

/**
 * Search locations by name
 */
export const searchLocationsController = (req, res) => {
  try {
    const { name, level } = req.query;

    if (!name) {
      return res.status(400).json({
        status: 'error',
        message: 'Search name parameter is required'
      });
    }

    if (level) {
      const validLevels = ['Province', 'District', 'Sector', 'Cell', 'Village'];
      if (!validLevels.includes(level)) {
        return res.status(400).json({
          status: 'error',
          message: `Invalid level. Must be one of: ${validLevels.join(', ')}`
        });
      }
    }

    const results = searchLocationsByName(name, level || null);

    res.status(200).json({
      status: 'success',
      query: {
        name,
        level: level || 'all'
      },
      results: results.length,
      data: {
        locations: results
      }
    });
  } catch (error) {
    console.error('Search locations error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to search locations',
      error: error.message
    });
  }
};

/**
 * Get statistics about the geographic data
 */
export const getLocationStatsController = (req, res) => {
  try {
    const locations = getAllLocations();
    
    const stats = {
      total: locations.length,
      provinces: locations.filter(loc => loc.level === 'Province').length,
      districts: locations.filter(loc => loc.level === 'District').length,
      sectors: locations.filter(loc => loc.level === 'Sector').length,
      cells: locations.filter(loc => loc.level === 'Cell').length,
      villages: locations.filter(loc => loc.level === 'Village').length
    };

    res.status(200).json({
      status: 'success',
      data: {
        stats
      }
    });
  } catch (error) {
    console.error('Get location stats error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch statistics',
      error: error.message
    });
  }
};

/**
 * Get all provinces
 */
export const getProvinces = (req, res) => {
  try {
    const provinces = getLocationsByLevel('Province');

    res.status(200).json({
      status: 'success',
      results: provinces.length,
      data: {
        provinces
      }
    });
  } catch (error) {
    console.error('Get provinces error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch provinces',
      error: error.message
    });
  }
};

/**
 * Get districts within a province
 */
export const getDistrictsByProvince = (req, res) => {
  try {
    const { provinceCode } = req.params;
    
    const province = getLocationByCode(provinceCode);
    if (!province || province.level !== 'Province') {
      return res.status(404).json({
        status: 'error',
        message: `Province with code '${provinceCode}' not found`
      });
    }

    const districts = getChildLocations(provinceCode);

    res.status(200).json({
      status: 'success',
      province,
      results: districts.length,
      data: {
        districts
      }
    });
  } catch (error) {
    console.error('Get districts error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch districts',
      error: error.message
    });
  }
};

/**
 * Get sectors within a district
 */
export const getSectorsByDistrict = (req, res) => {
  try {
    const { districtCode } = req.params;
    
    const district = getLocationByCode(districtCode);
    if (!district || district.level !== 'District') {
      return res.status(404).json({
        status: 'error',
        message: `District with code '${districtCode}' not found`
      });
    }

    const sectors = getChildLocations(districtCode);

    res.status(200).json({
      status: 'success',
      district,
      results: sectors.length,
      data: {
        sectors
      }
    });
  } catch (error) {
    console.error('Get sectors error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch sectors',
      error: error.message
    });
  }
};

/**
 * Get cells within a sector
 */
export const getCellsBySector = (req, res) => {
  try {
    const { sectorCode } = req.params;
    
    const sector = getLocationByCode(sectorCode);
    if (!sector || sector.level !== 'Sector') {
      return res.status(404).json({
        status: 'error',
        message: `Sector with code '${sectorCode}' not found`
      });
    }

    const cells = getChildLocations(sectorCode);

    res.status(200).json({
      status: 'success',
      sector,
      results: cells.length,
      data: {
        cells
      }
    });
  } catch (error) {
    console.error('Get cells error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch cells',
      error: error.message
    });
  }
};

/**
 * Get villages within a cell
 */
export const getVillagesByCell = (req, res) => {
  try {
    const { cellCode } = req.params;
    
    const cell = getLocationByCode(cellCode);
    if (!cell || cell.level !== 'Cell') {
      return res.status(404).json({
        status: 'error',
        message: `Cell with code '${cellCode}' not found`
      });
    }

    const villages = getChildLocations(cellCode);

    res.status(200).json({
      status: 'success',
      cell,
      results: villages.length,
      data: {
        villages
      }
    });
  } catch (error) {
    console.error('Get villages error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch villages',
      error: error.message
    });
  }
};
