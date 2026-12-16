export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { id: 'letter', label: 'Contains a letter', test: (p: string) => /[A-Za-z]/.test(p) },
  { id: 'number', label: 'Contains a number', test: (p: string) => /\d/.test(p) },
] as const;

export const passwordPasses = (p: string) => PASSWORD_RULES.every((r) => r.test(p));

export type Strength = 'empty' | 'weak' | 'okay' | 'strong';

export function passwordStrength(p: string): Strength {
  if (!p) return 'empty';
  if (!passwordPasses(p)) return 'weak';
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  return p.length >= 12 || (p.length >= 10 && variety >= 3) || variety === 4 ? 'strong' : 'okay';
}
