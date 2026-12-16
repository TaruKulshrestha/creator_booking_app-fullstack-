export interface User {
  id: string;
  email: string | null;
  phone: string | null;
  name: string;
  username: string | null;
  bio: string;
  category: string;
  avatarUrl: string | null;
  theme: { accent: string };
  timezone: string;
  onboarded: boolean;
  hasPassword: boolean;
  createdAt: string;
}

export interface Session {
  accessToken: string;
  user: User;
}
