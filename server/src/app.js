import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { HttpError, SLOTS, todayInZone, validateReading, validateDate, validateCredentials, reportRange } from './validation.js';
const readingColumns = 'id::text AS id, reading_date::text AS date, slot, value_mg_dl AS value';
const slotOrder = "CASE slot WHEN 'morning' THEN 1 WHEN 'breakfast' THEN 2 WHEN 'lunch' THEN 3 ELSE 4 END";
const notFound = () => new HttpError(404, 'Reading not found.', 'NOT_FOUND');
function positiveInteger(value, fallback, max, label) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || Number(value)<1 || Number(value)>max) throw new HttpError(400, `Invalid ${label}.`);
  return Number(value);
}
export function createApp({ db, config, now = () => new Date() }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet(), cors({ origin: config.clientOrigin }), express.json({ limit: '32kb' }));
  app.use('/api', (_req,res,next) => { res.set('Cache-Control','no-store'); next(); });
  const today = () => todayInZone(config.timeZone, now());
  const userToken = user => jwt.sign({ sub: String(user.id) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn, algorithm: 'HS256', issuer: 'sweety' });
  const authenticate = (req,_res,next) => {
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    if (!match) return next(new HttpError(401, 'Please log in to continue.', 'UNAUTHORIZED'));
    try { const token = jwt.verify(match[1], config.jwtSecret, { algorithms: ['HS256'], issuer: 'sweety' }); if (!/^\d+$/.test(token.sub)) throw new Error('Invalid subject'); req.userId=token.sub; next(); }
    catch { next(new HttpError(401, 'Your session has expired. Please log in again.', 'UNAUTHORIZED')); }
  };
  app.get('/api/health', async (_req,res) => { await db.query('SELECT 1'); res.json({ status:'ok', today:today(), timeZone:config.timeZone }); });
  app.post('/api/auth/register', async (req,res) => {
    const { name,email,password } = validateCredentials(req.body,true);
    const hash = await bcrypt.hash(password, 12);
    try {
      const { rows:[user] } = await db.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id::text AS id,name,email',[name,email,hash]);
      res.status(201).json({ user, token:userToken(user) });
    } catch(error) { if(error.code==='23505') throw new HttpError(409,'An account with this email already exists.','EMAIL_EXISTS'); throw error; }
  });
  app.post('/api/auth/login', async (req,res) => {
    const { email,password } = validateCredentials(req.body,false);
    const { rows:[user] } = await db.query('SELECT id::text AS id,name,email,password_hash FROM users WHERE email=$1',[email]);
    if(!user || !(await bcrypt.compare(password,user.password_hash))) throw new HttpError(401,'Incorrect email or password.','BAD_CREDENTIALS');
    const { password_hash: _hash, ...publicUser } = user;
    res.json({ user:publicUser,token:userToken(user) });
  });
  app.get('/api/auth/me', authenticate, async (req,res) => {
    const { rows:[user] }=await db.query('SELECT id::text AS id,name,email FROM users WHERE id=$1',[req.userId]);
    if(!user) throw new HttpError(401,'Please log in again.','UNAUTHORIZED');
    res.json({user,today:today()});
  });
  app.get('/api/readings', authenticate, async (req,res) => {
    const date = req.query.date === undefined ? undefined : validateDate(req.query.date,today());
    const page = positiveInteger(req.query.page,1,100000,'page');
    const limit = positiveInteger(req.query.limit,20,100,'limit');
    const params = [req.userId]; let where='user_id=$1';
    if(date){ params.push(date); where+=' AND reading_date=$2'; }
    const {rows:[{count}]} = await db.query(`SELECT COUNT(*)::int AS count FROM readings WHERE ${where}`,params);
    const { rows }=await db.query(`SELECT ${readingColumns} FROM readings WHERE ${where} ORDER BY reading_date DESC, ${slotOrder} LIMIT $${params.length+1} OFFSET $${params.length+2}`,[...params,limit,(page-1)*limit]);
    res.json({readings:rows,page,limit,total:count,totalPages:Math.ceil(count/limit)});
  });
  async function conflict(error, userId, reading, editingId) {
    if(error.code !== '23505') throw error;
    const {rows:[{count}]} = await db.query('SELECT COUNT(*)::int AS count FROM readings WHERE user_id=$1 AND reading_date=$2 AND ($3::bigint IS NULL OR id<>$3::bigint)',[userId,reading.date,editingId||null]);
    const duplicate=`You already have an ${SLOTS[reading.slot]} reading for this date.`.replace('an Morning','a Morning');
    throw new HttpError(409,count>=4 ? `You can add only 4 readings per day. ${duplicate}` : duplicate,'DUPLICATE_SLOT');
  }
  app.post('/api/readings', authenticate, async (req,res) => {
    const reading=validateReading(req.body,today());
    try {
      const { rows:[result] }=await db.query(`INSERT INTO readings(user_id,reading_date,slot,value_mg_dl) VALUES($1,$2,$3,$4) RETURNING ${readingColumns}`,[req.userId,reading.date,reading.slot,reading.value]);
      res.status(201).json({reading:result});
    }catch(error){await conflict(error,req.userId,reading);}
  });
  app.put('/api/readings/:id',authenticate,async(req,res)=>{
    if(!/^\d{1,18}$/.test(req.params.id)) throw notFound();
    const reading=validateReading(req.body,today());
    try{
      const {rows:[result]}=await db.query(`UPDATE readings SET reading_date=$1,slot=$2,value_mg_dl=$3,updated_at=now() WHERE id=$4 AND user_id=$5 RETURNING ${readingColumns}`,[reading.date,reading.slot,reading.value,req.params.id,req.userId]);
      if(!result) throw notFound(); res.json({reading:result});
    }catch(error){await conflict(error,req.userId,reading,req.params.id);}
  });
  app.delete('/api/readings/:id',authenticate,async(req,res)=>{
    if(!/^\d{1,18}$/.test(req.params.id)) throw notFound();
    const {rowCount}=await db.query('DELETE FROM readings WHERE id=$1 AND user_id=$2',[req.params.id,req.userId]);
    if(!rowCount) throw notFound(); res.status(204).end();
  });
  app.get('/api/reports/:period',authenticate,async(req,res)=>{
    const date=validateDate(req.query.date??today(),today()); const range=reportRange(req.params.period,date);
    const {rows:[stats]}=await db.query('SELECT MAX(value_mg_dl)::int AS highest, MIN(value_mg_dl)::int AS lowest, ROUND(AVG(value_mg_dl),1)::float8 AS average, COUNT(*)::int AS count FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3',[req.userId,range.start,range.end]);
    const {rows}=await db.query(`SELECT ${readingColumns} FROM readings WHERE user_id=$1 AND reading_date BETWEEN $2 AND $3 ORDER BY reading_date, ${slotOrder}`,[req.userId,range.start,range.end]);
    res.json({period:req.params.period,range,stats,readings:rows});
  });
  app.use((_req,_res,next)=>next(new HttpError(404,'Endpoint not found.','NOT_FOUND')));
  app.use((error,_req,res,_next)=>{
    if(error instanceof HttpError) return res.status(error.status).json({error:{message:error.message,code:error.code}});
    if(error.type==='entity.parse.failed') return res.status(400).json({error:{message:'Invalid JSON body.',code:'INVALID_JSON'}});
    if(error.type==='entity.too.large') return res.status(413).json({error:{message:'Request body is too large.',code:'BODY_TOO_LARGE'}});
    console.error('Unexpected API error:',error.code||error.name); return res.status(500).json({error:{message:'Something went wrong. Please try again.',code:'INTERNAL_ERROR'}});
  });
  return app;
}
