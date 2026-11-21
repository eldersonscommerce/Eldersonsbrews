const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    // Preserve top 30% (where headline likely resides) and cover the rest with white.
    const preserveRatio = 0.30; // keep top 30%
    const startY = Math.floor(height * preserveRatio);
    const coverHeight = height - startY;
    const rect = {
      input: {
        create: {
          width: width,
          height: coverHeight,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: startY,
      left: 0
    };
    const tempPath = imgPath + '.tmp';
    return sharp(imgPath)
      .composite([rect])
      .toFile(tempPath)
      .then(() => {
        fs.renameSync(tempPath, imgPath);
        console.log('Residual graphics removed, preserving top 30%');
      });
  })
  .catch(err => console.error('Error processing image:', err));
