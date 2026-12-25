import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });
export function readConfig(env = process.env) {
  const config = {
    port: Number(env.PORT || 4000), databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET, jwtExpiresIn: env.JWT_EXPIRES_IN || '8h',
    clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
    timeZone: env.APP_TIME_ZONE || 'Asia/Kolkata',
  };
  if (!config.databaseUrl) throw new Error('DATABASE_URL is required');
  if (!config.jwtSecret || config.jwtSecret.length < 32 || config.jwtSecret.startsWith('replace-with')) throw new Error('JWT_SECRET must be a random secret of at least 32 characters');
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error('PORT must be a valid port number');
  new Intl.DateTimeFormat('en', {timeZone: config.timeZone});
  return config;
}
