/**
 * Code Generator Utility
 * 
 * This script reads the raw geographic data file containing Rwanda's 
 * hierarchical location structure and assigns unique hierarchical codes.
 * 
 * Usage: node utils/codeGenerator.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INPUT_FILE = path.join(__dirname, '../data/data.json');
const OUTPUT_FILE = path.join(__dirname, '../data/rwanda_hierarchy.json');

/**
 * Pads a number with leading zeros to ensure 2-digit format
 */
function padNumber(num) {
  return num.toString().padStart(2, '0');
}

/**
 * Processes the raw geographic data and assigns hierarchical codes
 */
function processGeographicData(rawData) {
  const result = [];
  let provinceIndex = 1;

  for (const [provinceName, districts] of Object.entries(rawData)) {
    const provinceCode = padNumber(provinceIndex);
    
    result.push({
      level: 'Province',
      name: provinceName,
      code: provinceCode,
      parentCode: null
    });

    let districtIndex = 1;

    for (const [districtName, sectors] of Object.entries(districts)) {
      const districtCode = `${provinceCode}-${padNumber(districtIndex)}`;
      
      result.push({
        level: 'District',
        name: districtName,
        code: districtCode,
        parentCode: provinceCode
      });

      let sectorIndex = 1;

      for (const [sectorName, cells] of Object.entries(sectors)) {
        const sectorCode = `${districtCode}-${padNumber(sectorIndex)}`;
        
        result.push({
          level: 'Sector',
          name: sectorName,
          code: sectorCode,
          parentCode: districtCode
        });

        let cellIndex = 1;

        for (const [cellName, villages] of Object.entries(cells)) {
          const cellCode = `${sectorCode}-${padNumber(cellIndex)}`;
          
          result.push({
            level: 'Cell',
            name: cellName,
            code: cellCode,
            parentCode: sectorCode
          });

          let villageIndex = 1;

          for (const villageName of villages) {
            const villageCode = `${cellCode}-${padNumber(villageIndex)}`;
            
            result.push({
              level: 'Village',
              name: villageName,
              code: villageCode,
              parentCode: cellCode
            });

            villageIndex++;
          }

          cellIndex++;
        }

        sectorIndex++;
      }

      districtIndex++;
    }

    provinceIndex++;
  }

  return result;
}

/**
 * Main execution function
 */
function main() {
  try {
    console.log('🚀 Starting geographic code generation...\n');

    if (!fs.existsSync(INPUT_FILE)) {
      console.error(`❌ Error: Input file not found at ${INPUT_FILE}`);
      console.log('📝 Please ensure your raw data file is located at: backend/data/data.json');
      process.exit(1);
    }

    console.log('📖 Reading raw geographic data...');
    const rawData = JSON.parse(fs.readFileSync(INPUT_FILE, 'utf-8'));
    console.log('✅ Raw data loaded successfully\n');

    console.log('🔄 Processing geographic hierarchy and assigning codes...');
    const processedData = processGeographicData(rawData);
    console.log(`✅ Processed ${processedData.length} location entries\n`);

    const outputDir = path.dirname(OUTPUT_FILE);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    console.log('💾 Writing processed data to output file...');
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(processedData, null, 2), 'utf-8');
    console.log(`✅ Output file created successfully at: ${OUTPUT_FILE}\n`);

    const stats = {
      provinces: processedData.filter(loc => loc.level === 'Province').length,
      districts: processedData.filter(loc => loc.level === 'District').length,
      sectors: processedData.filter(loc => loc.level === 'Sector').length,
      cells: processedData.filter(loc => loc.level === 'Cell').length,
      villages: processedData.filter(loc => loc.level === 'Village').length
    };

    console.log('📊 Statistics:');
    console.log(`   - Provinces: ${stats.provinces}`);
    console.log(`   - Districts: ${stats.districts}`);
    console.log(`   - Sectors:   ${stats.sectors}`);
    console.log(`   - Cells:     ${stats.cells}`);
    console.log(`   - Villages:  ${stats.villages}`);
    console.log(`   - Total:     ${processedData.length}\n`);

    console.log('✨ Geographic code generation completed successfully!');
    console.log('📂 You can now use the generated file in your application.\n');

  } catch (error) {
    console.error('❌ Error during code generation:', error.message);
    console.error(error);
    process.exit(1);
  }
}

main();
