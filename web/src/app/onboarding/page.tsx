import type { Metadata } from 'next';
import { Onboarding } from './onboarding';

export const metadata: Metadata = { title: 'Set up your page' };

export default function OnboardingPage() {
  return <Onboarding />;
}
