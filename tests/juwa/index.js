// Node 22 runs `node --test tests/juwa/` as this one file, so load every unit test from here.
const fs = require('node:fs');
for (const file of fs.readdirSync(__dirname)) {
  if (file.endsWith('.test.cjs')) require(`${__dirname}/${file}`);
}
