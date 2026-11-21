const sharp = require('sharp');
const path = require('path');

// Path to the original brand-placeholder image
const imgPath = path.join(__dirname, '..', 'public', 'brand-placeholder.png');

sharp(imgPath)
  .metadata()
  .then(meta => {
    const { width, height } = meta;
    // Define the size of the rectangles that will cover the characters.
    // Adjust these percentages if the characters occupy a different area.
    const rectWidth = Math.floor(width * 0.25); // 25% of image width
    const rectHeight = Math.floor(height * 0.25); // 25% of image height

    // Create a white rectangle for the bottom‑left corner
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

    // Create a white rectangle for the bottom‑right corner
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

    // Overlay the rectangles onto the original image and overwrite it.
    return sharp(imgPath)
      .composite([leftRect, rightRect])
      .toFile(imgPath);
  })
  .then(() => console.log('Characters removed from brand-placeholder.png'))
  .catch(err => console.error('Error processing image:', err));
