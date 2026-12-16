import bcrypt from 'bcryptjs';
import { env } from '../config/env';

const ROUNDS = env.isTest ? 4 : 10;

export const PASSWORD_RULES = [
  { id: 'length', test: (p: string) => p.length >= 8 },
  { id: 'letter', test: (p: string) => /[A-Za-z]/.test(p) },
  { id: 'number', test: (p: string) => /\d/.test(p) },
];

export const isStrongPassword = (p: string) =>
  p.length <= 128 && PASSWORD_RULES.every((r) => r.test(p));

export const hashPassword = (p: string) => bcrypt.hash(p, ROUNDS);
export const verifyPassword = (p: string, hash: string) => bcrypt.compare(p, hash);
