import type { Metadata } from 'next';
import { Lobby } from './lobby';

export const metadata: Metadata = { title: 'Call lobby' };

export default async function LobbyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Lobby id={id} />;
}
