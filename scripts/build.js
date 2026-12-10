'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const pkg = require('../package.json');

const rootDir = path.join(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

function copyRecursive(src, dest) {
  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

function verifyJsSyntax(dir) {
  for (const entry of fs.readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    if (fs.statSync(fullPath).isDirectory()) {
      verifyJsSyntax(fullPath);
    } else if (entry.endsWith('.js')) {
      execFileSync(process.execPath, ['--check', fullPath], { stdio: 'inherit' });
    }
  }
}

console.log(`Building ${pkg.name} v${pkg.version}...`);

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

verifyJsSyntax(path.join(rootDir, 'src'));
verifyJsSyntax(path.join(rootDir, 'public'));

copyRecursive(path.join(rootDir, 'src'), path.join(distDir, 'src'));
copyRecursive(path.join(rootDir, 'public'), path.join(distDir, 'public'));

const buildInfo = {
  name: pkg.name,
  version: pkg.version,
  nodeVersion: process.version,
  builtAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(distDir, 'build-info.json'), JSON.stringify(buildInfo, null, 2), 'utf8');

console.log('Build succeeded. Artifacts written to dist/build-info.json');
