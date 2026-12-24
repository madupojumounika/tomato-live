import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: 'tomato-live'
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-signature"]',
      'password',
      'passwordHash',
      'token',
      '*.api_secret',
      '*.api_key',
      '*.secret',
      'err.config',
      'err.request',
      'err.response.config'
    ],
    censor: '[REDACTED]'
  }
});
