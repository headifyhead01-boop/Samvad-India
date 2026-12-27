// Makes the online version in dist/: the page plus one news file per day. Run by GitHub on a schedule.
const fs = require('fs');
const path = require('path');
const store = require('./store');

const DIST = path.join(__dirname, 'dist');
(async () => {
  await store.refresh();
  // If no newsroom could be reached, stop: the version already online stays up.
  if (!store.lastUpdate()) throw new Error('No feed could be read');
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.cpSync(path.join(__dirname, 'public'), DIST, { recursive: true });
  fs.mkdirSync(path.join(DIST, 'api'));
  fs.writeFileSync(path.join(DIST, 'api', 'latest.json'), store.edition());
  for (const d of store.dayList()) fs.writeFileSync(path.join(DIST, 'api', d + '.json'), store.edition(d));
  console.log(`Built ${store.dayList().length} days`);
})().catch(e => { console.error(e.message); process.exit(1); });
