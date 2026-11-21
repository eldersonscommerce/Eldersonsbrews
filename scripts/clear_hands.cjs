const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    // Bottom region where pointing hands are located (approx 35% of height)
    const handHeight = Math.floor(height * 0.35);
    const bottomRect = {
      input: {
        create: {
          width: width,
          height: handHeight,
          channels: 4,
          background: { r: 255, g: 255, b: 255, alpha: 1 }
        }
      },
      top: height - handHeight,
      left: 0
    };
    const tmpPath = imgPath + '.tmp';
    return sharp(imgPath)
      .composite([bottomRect])
      .toFile(tmpPath)
      .then(() => {
        fs.renameSync(tmpPath, imgPath);
        console.log('Pointing hands removed from brand-placeholder.png');
      });
  })
  .catch(err => console.error('Error processing image:', err));
