const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    // Cover bottom 60% of the image to ensure all residual graphics are removed
    const coverHeight = Math.floor(height * 0.60);
    const rect = {
      input: {
        create: {
          width: width,
          height: coverHeight,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: height - coverHeight,
      left: 0
    };
    const tmpPath = imgPath + '.tmp';
    return sharp(imgPath)
      .composite([rect])
      .toFile(tmpPath)
      .then(() => {
        fs.renameSync(tmpPath, imgPath);
        console.log('Residual graphics removed from brand-placeholder.png');
      });
  })
  .catch(err => console.error('Error processing image:', err));
