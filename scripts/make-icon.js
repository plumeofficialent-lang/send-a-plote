// Génère build/icon.png (512x512) depuis src/icon.svg et copie supabase-js dans src/
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
fs.mkdirSync(path.join(root, 'build'), { recursive: true });
fs.copyFileSync(
  path.join(root, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd', 'supabase.js'),
  path.join(root, 'src', 'supabase.js')
);
sharp(path.join(root, 'src', 'icon.svg'), { density: 384 })
  .resize(512, 512)
  .png()
  .toFile(path.join(root, 'build', 'icon.png'))
  .then(() => console.log('icon.png + supabase.js OK'));
