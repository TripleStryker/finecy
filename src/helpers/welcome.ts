import { storage } from '@/lib/storage';

const key = (userId: string) => `welcomeSeen:${userId}`;

export const hasSeenWelcome = (userId: string) =>
  storage.getBoolean(key(userId)) ?? false;

export const markWelcomeSeen = (userId: string) =>
  storage.set(key(userId), true);
