// Compile Hextech (Tauri, version finale optimisée) et place l'exécutable unique dans dist\Hextech.exe
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = __dirname;
execSync('cargo build --release', { cwd: path.join(root, 'src-tauri'), stdio: 'inherit' });

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
const out = path.join(dist, 'Hextech.exe');
fs.copyFileSync(path.join(root, 'src-tauri', 'target', 'release', 'hextech.exe'), out);
console.log(`Hextech.exe : ${(fs.statSync(out).size / 1048576).toFixed(1)} Mo -> ${out}`);
