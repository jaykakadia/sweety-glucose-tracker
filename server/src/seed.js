import bcrypt from 'bcrypt';
import { readConfig } from './config.js';
import { makePool,migrate } from './db.js';
import { todayInZone,reportRange } from './validation.js';
const config=readConfig(), db=makePool(config.databaseUrl);
try {
 await migrate(db);
 const email='demo@sweety.example', password=process.env.DEMO_PASSWORD||'SweetyDemo123!';
 const hash=await bcrypt.hash(password,12);
 const {rows:[user]}=await db.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET name=EXCLUDED.name,password_hash=EXCLUDED.password_hash RETURNING id',['Demo Patient',email,hash]);
 const today=todayInZone(config.timeZone), month=today.slice(0,7), previous=reportRange('monthly',today).start;
 const sample=[];
 for(let i=1;i<=Number(today.slice(8,10));i+=3){
   const date=`${month}-${String(i).padStart(2,'0')}`;
   for(const [j,slot] of ['morning','breakfast','lunch','dinner'].entries()) sample.push([date,slot,94+(i*7+j*13)%56]);
 }
 for(const [j,slot] of ['morning','breakfast','lunch','dinner'].entries()) sample.push([today,slot,[104,142,128,136][j]]);
 for(const offset of [0,4,10,17,24]){ const date=new Date(`${previous}T00:00:00Z`);date.setUTCDate(date.getUTCDate()+offset); sample.push([date.toISOString().slice(0,10),'morning',100+offset]);sample.push([date.toISOString().slice(0,10),'lunch',134+offset%12]); }
 for(const [date,slot,value] of sample) await db.query('INSERT INTO readings(user_id,reading_date,slot,value_mg_dl) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,reading_date,slot) DO NOTHING',[user.id,date,slot,value]);
 console.log('Synthetic demo data ready. Login: demo@sweety.example (password: see README or DEMO_PASSWORD).');
}finally{await db.end();}
