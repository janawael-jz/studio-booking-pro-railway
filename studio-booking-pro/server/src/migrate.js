// Tiny migration runner. Each file in migrations/ runs once, in order; applied names are stored in the "migrations" collection.
const fs = require('fs');
const path = require('path');
const { mongoose, connect } = require('./db');

async function migrate() {
  const col = mongoose.connection.collection('migrations');
  const dir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
  const ran = [];
  for (const file of files) {
    if (await col.findOne({ name: file })) continue;
    await require(path.join(dir, file)).up(mongoose.connection);
    await col.insertOne({ name: file, appliedAt: new Date() });
    ran.push(file); console.log(`migration applied: ${file}`);
  }
  return ran;
}
module.exports = { migrate };

if (require.main === module) {
  connect().then(migrate).then(r => { console.log(r.length ? 'Done.' : 'Nothing to migrate.'); return mongoose.disconnect(); })
    .catch(e => { console.error(e); process.exit(1); });
}
