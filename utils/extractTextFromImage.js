const Tesseract = require('tesseract.js');
const fs = require('fs');
const axios = require('axios');
const path = require('path');
 
const extractTextFromImage = async (inputPath) => {
  let imagePath;
 
  if (inputPath.startsWith('http')) {
    // Download image from URL to temp folder
    const { data } = await axios.get(inputPath, { responseType: 'arraybuffer' });
    const tempPath = path.join(__dirname, 'temp_image.jpg');
    fs.writeFileSync(tempPath, data);
    imagePath = tempPath;
  } else {
    // Local path
    imagePath = path.resolve(inputPath);
  }
 
  if (!fs.existsSync(imagePath)) throw new Error("Image not found");
 
  const { data: { text } } = await Tesseract.recognize(imagePath, 'eng', {
    logger: m => console.log(m),
  });
 
  // Optional: delete temp file if downloaded
  if (inputPath.startsWith('http')) fs.unlinkSync(imagePath);
 
  return text;
};
 
const extractAadharNumber = (text) => {
  const match = text.match(/\d{4}\s?\d{4}\s?\d{4}/);
  return match ? match[0].replace(/\s+/g, '') : null;
};
 
module.exports = { extractTextFromImage, extractAadharNumber };
 