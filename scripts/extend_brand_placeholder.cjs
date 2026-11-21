const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    // Add padding: 15% on left/right, 20% on bottom, none on top.
    const padX = Math.floor(width * 0.15);
    const padBottom = Math.floor(height * 0.20);
    return sharp(imgPath)
      .extend({
        top: 0,
        bottom: padBottom,
        left: padX,
        right: padX,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .toFile(imgPath + '.tmp')
      .then(() => {
        fs.renameSync(imgPath + '.tmp', imgPath);
        console.log('Extended canvas to show full wordmarks');
      });
  })
  .catch(err => console.error('Error processing image:', err));
