import { readConfig } from './config.js';
import { makePool, migrate } from './db.js';
import { createApp } from './app.js';
const config=readConfig();
const db=makePool(config.databaseUrl);
await migrate(db);
const server=createApp({db,config}).listen(config.port,'0.0.0.0',()=>console.log(`Sweety API on port ${config.port}`));
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>server.close(async()=>{await db.end();process.exit(0);}));
