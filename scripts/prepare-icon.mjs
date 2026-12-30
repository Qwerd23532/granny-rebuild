import fs from 'node:fs';
import sharp from 'sharp';

// The source ICO contains a small PNG image. Resize it, then wrap the PNG
// directly in a valid ICO container (PNG-compressed ICO entries are supported
// by modern Windows and electron-builder).
const ico = fs.readFileSync('build/icon.ico');
const imageOffset = ico.readUInt32LE(18);
const png = ico.subarray(imageOffset);
const resized = await sharp(png).resize(256, 256, { fit: 'cover' }).png().toBuffer();

const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0);       // reserved
header.writeUInt16LE(1, 2);       // ICO type
header.writeUInt16LE(1, 4);       // image count
header.writeUInt8(0, 6);          // width: 0 means 256
header.writeUInt8(0, 7);          // height: 0 means 256
header.writeUInt8(0, 8);          // palette
header.writeUInt8(0, 9);          // reserved
header.writeUInt16LE(1, 10);      // color planes
header.writeUInt16LE(32, 12);     // bits per pixel
header.writeUInt32LE(resized.length, 14);
header.writeUInt32LE(22, 18);     // image data offset

fs.writeFileSync('build/icon-256.png', resized);
fs.writeFileSync('build/icon.ico', Buffer.concat([header, resized]));
