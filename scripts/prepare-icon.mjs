import fs from 'node:fs';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const ico = fs.readFileSync('build/icon.ico');
const imageOffset = ico.readUInt32LE(18);
const png = ico.subarray(imageOffset);
const resized = await sharp(png).resize(256, 256, { fit: 'cover' }).png().toBuffer();
fs.writeFileSync('build/icon-256.png', resized);
fs.writeFileSync('build/icon.ico', await pngToIco([resized]));
