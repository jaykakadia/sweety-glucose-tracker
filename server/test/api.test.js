import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcrypt';
import {PGlite} from '@electric-sql/pglite';
import pg from 'pg';
import {createApp} from '../src/app.js';
import {migrate,schema} from '../src/db.js';
import {reportRange,todayInZone} from '../src/validation.js';
import '../src/config.js';
const config={jwtSecret:'test-secret-only-not-for-production-12345',jwtExpiresIn:'1h',clientOrigin:'http://localhost:5173',timeZone:'Asia/Kolkata'};
let db,admin,namespace,pglite,api,token,secondToken,firstId;
const date='2026-10-15';
const withToken=(token)=>({Authorization:`Bearer ${token}`});
function postReading(slot,value=100,d=date,as=token){return api.post('/api/readings').set(withToken(as)).send({date:d,slot,value});}
before(async()=>{
 if(process.env.TEST_DATABASE_URL){
  namespace=`sweety_test_${process.pid}_${Date.now()}`;
  admin=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL});
  await admin.query(`CREATE SCHEMA "${namespace}"`);
  db=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL,options:`-c search_path=${namespace}`});await migrate(db);
 }else{
  pglite=new PGlite();await pglite.exec(schema);
  db={query:async(sql,args)=>{const result=await pglite.query(sql,args);return {...result,rowCount:result.affectedRows??result.rows.length};}};
 }
 api=request(createApp({db,config,now:()=>new Date('2026-10-15T07:00:00Z')}));
});
after(async()=>{if(pglite)await pglite.close();if(admin){if(db)await db.end();await admin.query(`DROP SCHEMA "${namespace}" CASCADE`);await admin.end();}});
test('registration, normalized email, bcrypt hash and duplicate email',async()=>{
 const first=await api.post('/api/auth/register').send({name:'Test Patient',email:' TEST@example.com ',password:'TestPassword123!'}).expect(201);
 token=first.body.token;assert.ok(token);assert.equal(first.body.user.email,'test@example.com');assert.ok(!('password_hash'in first.body.user));
 const {rows:[row]}=await db.query('SELECT password_hash FROM users WHERE email=$1',['test@example.com']);
 assert.notEqual(row.password_hash,'TestPassword123!');assert.equal(await bcrypt.compare('TestPassword123!',row.password_hash),true);
 await api.post('/api/auth/register').send({name:'Repeat',email:'TEST@example.com',password:'TestPassword123!'}).expect(409);
 await api.post('/api/auth/register').send({name:'Bad',email:'bad@example.com',password:'short'}).expect(400);
});
test('login validates credentials and protected routes require a valid token',async()=>{
 const good=await api.post('/api/auth/login').send({email:'test@example.com',password:'TestPassword123!'}).expect(200);
 assert.equal(good.body.user.name,'Test Patient');
 await api.post('/api/auth/login').send({email:'test@example.com',password:'wrong'}).expect(401);
 await api.get('/api/readings').expect(401);
 await api.get('/api/reports/daily').set('Authorization','Bearer forged').expect(401);
 const me=await api.get('/api/auth/me').set(withToken(token)).expect(200);assert.equal(me.body.today,date);
 const second=await api.post('/api/auth/register').send({name:'Other',email:'other@example.com',password:'OtherPassword123!'}).expect(201);secondToken=second.body.token;
});
test('reading validation covers missing, decimal, bounds, invalid/future date, invalid slot',async()=>{
 const missing=await api.post('/api/readings').set(withToken(token)).send({date,slot:'morning'}).expect(400);assert.match(missing.body.error.message,/enter a glucose value/i);
 for(const v of [39,601,100.5,'100',true]){const r=await postReading('morning',v).expect(400);assert.match(r.body.error.message,/whole number/);}
 for(const d of ['2026-10-16','2026-02-30','wrong','2026-1-01'])await postReading('morning',100,d).expect(400);
 const future=await postReading('morning',100,'2026-10-16').expect(400);assert.match(future.body.error.message,/future/);
 await postReading('other',100).expect(400);
});
test('CRUD, database constraints, duplicate and concurrent fourth-slot requests',async()=>{
 const first=await postReading('morning',40).expect(201);firstId=first.body.reading.id;assert.equal(first.body.reading.date,date);
 const duplicate=await postReading('morning',120).expect(409);assert.match(duplicate.body.error.message,/already have/);
 await postReading('breakfast',600).expect(201);await postReading('lunch',120).expect(201);
 const concurrent=await Promise.all([postReading('dinner',140),postReading('dinner',150)]);assert.deepEqual(concurrent.map(r=>r.status).sort(),[201,409]);
 assert.match(concurrent.find(r=>r.status===409).body.error.message,/only 4 readings/);
 const updated=await api.put(`/api/readings/${firstId}`).set(withToken(token)).send({date,slot:'morning',value:101}).expect(200);assert.equal(updated.body.reading.value,101);
 await api.put(`/api/readings/${firstId}`).set(withToken(token)).send({date,slot:'lunch',value:101}).expect(409);
 const all=await api.get('/api/readings?date='+date).set(withToken(token)).expect(200);assert.equal(all.body.total,4);assert.deepEqual(all.body.readings.map(r=>r.slot),['morning','breakfast','lunch','dinner']);
 const paged=await api.get('/api/readings?page=2&limit=2').set(withToken(token)).expect(200);assert.equal(paged.body.readings.length,2);assert.equal(paged.body.totalPages,2);
 await api.get('/api/readings?limit=0').set(withToken(token)).expect(400);
 await assert.rejects(db.query('INSERT INTO readings(user_id,reading_date,slot,value_mg_dl) VALUES((SELECT id FROM users WHERE email=$1),$2,$3,$4)',['test@example.com',date,'morning',200]),e=>e.code==='23505');
});
test('user isolation across list, report, update and delete',async()=>{
 await postReading('morning',200,date,secondToken).expect(201);
 const second=await api.get('/api/readings').set(withToken(secondToken)).expect(200);assert.equal(second.body.total,1);assert.equal(second.body.readings[0].value,200);
 await api.put(`/api/readings/${firstId}`).set(withToken(secondToken)).send({date,slot:'morning',value:222}).expect(404);
 await api.delete(`/api/readings/${firstId}`).set(withToken(secondToken)).expect(404);
 const report=await api.get(`/api/reports/daily?date=${date}`).set(withToken(secondToken)).expect(200);assert.deepEqual(report.body.stats,{highest:200,lowest:200,average:200,count:1});
});
test('daily, month-to-date, previous monthly and empty report statistics',async()=>{
 await postReading('morning',100,'2026-10-01').expect(201);
 await postReading('morning',80,'2026-09-01').expect(201);
 await postReading('dinner',101,'2026-09-30').expect(201);
 for(const [period,start,end,count] of [['daily',date,date,4],['mtd','2026-10-01',date,5],['monthly','2026-09-01','2026-09-30',2]]){
  const report=await api.get(`/api/reports/${period}?date=${date}`).set(withToken(token)).expect(200);
  assert.deepEqual(report.body.range,{start,end});assert.equal(report.body.stats.count,count);
  assert.equal(report.body.stats.highest,Math.max(...report.body.readings.map(r=>r.value)));
  assert.equal(report.body.stats.lowest,Math.min(...report.body.readings.map(r=>r.value)));
  assert.equal(report.body.stats.average,Math.round(report.body.readings.reduce((sum,r)=>sum+r.value,0)/count*10)/10);
 }
 const previous=await api.get(`/api/reports/monthly?date=${date}`).set(withToken(token)).expect(200);assert.equal(previous.body.stats.average,90.5);
 const empty=await api.get('/api/reports/daily?date=2026-10-02').set(withToken(token)).expect(200);assert.deepEqual(empty.body.stats,{highest:null,lowest:null,average:null,count:0});assert.deepEqual(empty.body.readings,[]);
 assert.deepEqual(reportRange('monthly','2026-01-01'),{start:'2025-12-01',end:'2025-12-31'});assert.deepEqual(reportRange('monthly','2024-03-10'),{start:'2024-02-01',end:'2024-02-29'});
 assert.equal(todayInZone('Asia/Kolkata',new Date('2026-10-14T20:00:00Z')),'2026-10-15');
});
test('delete is scoped, removes reading and report immediately reflects changes',async()=>{
 await api.delete(`/api/readings/${firstId}`).set(withToken(token)).expect(204);
 await api.delete(`/api/readings/${firstId}`).set(withToken(token)).expect(404);
 const report=await api.get(`/api/reports/daily?date=${date}`).set(withToken(token)).expect(200);assert.equal(report.body.stats.count,3);
 await postReading('morning',110).expect(201);await api.get('/api/health').expect(200);
});
