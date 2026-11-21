const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    // Bottom rectangle covering most of the bottom area where characters appear
    const bottomRectHeight = Math.floor(height * 0.55); // 55% of height
    const bottomRect = {
      input: {
        create: {
          width: width,
          height: bottomRectHeight,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: height - bottomRectHeight,
      left: 0
    };
    // Left side rectangle covering full height (20% width)
    const sideWidth = Math.floor(width * 0.20);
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
    // Right side rectangle covering full height (20% width)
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
      .composite([leftRect, rightRect, bottomRect])
      .toFile(tmpPath)
      .then(() => {
        fs.renameSync(tmpPath, imgPath);
        console.log('Characters removed from brand-placeholder.png');
      });
  })
  .catch(err => console.error('Error processing image:', err));
