const sharp = require('sharp');
const path = require('path');

const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    // Create a pure white image of the same size
    return sharp({
      create: {
        width: width,
        height: height,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    }).toFile(imgPath);
  })
  .then(() => console.log('brand-placeholder.png replaced with blank white image'))
  .catch(err => console.error('Error processing image:', err));
