const sharp = require('sharp');
const path = require('path');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    const rectWidth = Math.floor(width * 0.3);  // 30% width
    const rectHeight = Math.floor(height * 0.5); // 50% height

    const leftRect = {
      input: {
        create: {
          width: rectWidth,
          height: rectHeight,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: height - rectHeight,
      left: 0
    };

    const rightRect = {
      input: {
        create: {
          width: rectWidth,
          height: rectHeight,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: height - rectHeight,
      left: width - rectWidth
    };

    const tempPath = imgPath + '.tmp';
    return sharp(imgPath)
      .composite([leftRect, rightRect])
      .toFile(tempPath)
      .then(() => {
        const fs = require('fs');
        fs.renameSync(tempPath, imgPath);
        console.log('Characters removed from brand-placeholder.png');
      });
  })
  .catch(err => console.error('Error processing image:', err));
