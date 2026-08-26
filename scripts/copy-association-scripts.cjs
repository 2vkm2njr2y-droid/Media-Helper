const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const output = path.join(root, 'release');
for (const name of ['关联媒体文件.bat', '取消关联媒体文件.bat', 'register-media.ps1', 'unregister-media.ps1']) {
  fs.copyFileSync(path.join(root, name), path.join(output, name));
}
