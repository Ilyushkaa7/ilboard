import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname,'..');
const lock = JSON.parse(fs.readFileSync(path.join(root,'package-lock.json'),'utf8'));
const notices = [];
for (const [location,info] of Object.entries(lock.packages)) {
  if (!location.startsWith('node_modules/') || info.dev) continue;
  const dir = path.join(root,location), data = JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
  const name = fs.readdirSync(dir).find(file => /^licen[cs]e(?:\..*)?$/i.test(file));
  if (!name) throw Error(`Missing license: ${data.name}`);
  notices.push(`${data.name} ${data.version}\n${'='.repeat(64)}\n${fs.readFileSync(path.join(dir,name),'utf8')}`);
}
fs.writeFileSync(path.join(root,'dist/vendor/editor-licenses.txt'),notices.join('\n\n'));
console.log(`Bundled editor licenses: ${notices.length}`);
