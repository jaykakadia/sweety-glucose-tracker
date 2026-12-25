export const SLOTS = Object.freeze({ morning: 'Morning (fasting)', breakfast: 'After breakfast', lunch: 'After lunch', dinner: 'After dinner' });
export class HttpError extends Error {
  constructor(status, message, code = 'VALIDATION_ERROR') { super(message); this.status = status; this.code = code; }
}
export function todayInZone(timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type).value).join('-');
}
export function validateDate(value, today) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.slice(0,4)==='0000') throw new HttpError(400, 'Please select a valid date.');
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== value) throw new HttpError(400, 'Please select a valid date.');
  if (value > today) throw new HttpError(400, 'Date cannot be in the future.');
  return value;
}
export function validateReading(body, today) {
  const date = validateDate(body?.date, today);
  const slot = body?.slot;
  if (!Object.hasOwn(SLOTS, slot)) throw new HttpError(400, 'Please select a valid time slot.');
  if (body?.value === undefined || body.value === null || body.value === '') throw new HttpError(400, 'Please enter a glucose value.');
  if (typeof body.value !== 'number' || !Number.isInteger(body.value) || body.value < 40 || body.value > 600) throw new HttpError(400, 'Value must be a whole number between 40 and 600 mg/dl.');
  return { date, slot, value: body.value };
}
export function validateCredentials(body, registering) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body?.password;
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (registering && (!name || name.length > 100)) throw new HttpError(400, 'Please enter a name of 1 to 100 characters.');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 72 || (registering && password.length < 8)) throw new HttpError(400, registering ? 'Password must be at least 8 characters and no more than 72 bytes.' : 'Please enter a valid password.');
  return { name, email, password };
}
export function reportRange(period, date) {
  if (period === 'daily') return { start: date, end: date };
  if (period === 'mtd') return { start: `${date.slice(0,7)}-01`, end: date };
  if (period === 'monthly') {
    const first = new Date(`${date.slice(0,7)}-01T00:00:00Z`);
    first.setUTCDate(0);
    const end = first.toISOString().slice(0,10);
    if (end.startsWith('0000')) throw new HttpError(400, 'Previous month is outside the supported calendar.');
    return { start: `${end.slice(0,7)}-01`, end };
  }
  throw new HttpError(400, 'Report type must be daily, mtd, or monthly.');
}
