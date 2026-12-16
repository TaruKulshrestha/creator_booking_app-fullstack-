import type { Metadata } from 'next';
import { Styleguide } from './styleguide';

export const metadata: Metadata = { title: 'Design system', robots: { index: false } };

export default function Page() {
  return <Styleguide />;
}
