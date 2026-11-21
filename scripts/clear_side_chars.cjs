const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    const sideWidth = Math.floor(width * 0.20); // 20% width on each side
    const leftRect = {
      input: {
        create: {
          width: sideWidth,
          height: height,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: 0,
      left: 0
    };
    const rightRect = {
      input: {
        create: {
          width: sideWidth,
          height: height,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: 0,
      left: width - sideWidth
    };
    const tmpPath = imgPath + '.tmp';
    return sharp(imgPath)
      .composite([leftRect, rightRect])
      .toFile(tmpPath)
      .then(() => {
        fs.renameSync(tmpPath, imgPath);
        console.log('Side characters removed from brand-placeholder.png');
      });
  })
  .catch(err => console.error('Error processing image:', err));
