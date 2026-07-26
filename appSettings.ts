import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { AppSettings } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  pointRate: 200,             // 200 points = 1 BDT (10,000 points = 50 BDT)
  minWithdrawPoints: 10000,   // Minimum withdrawal = 10,000 Points
  pointsPerSpin: 10,          // 10 Points per spin
  pointsPerAd: 10,            // 10 Points per completed ad
  dailySpinLimit: 10,         // 10 spins per day max
  dailyAdLimit: 10,           // 10 ads per day max
  dailyRewardPoints: 50,      // Daily bonus check-in reward
  smartLinkUrl: 'https://www.effectivecpmnetwork.com/wx5ie0czf?key=b7b147c4ec50b7de0c6101bb88e26099',
  smartLinkRequiredSeconds: 30,
  smartLinkRewardPoints: 10,
  adsEnabled: true,
  maintenanceMode: false,
  websiteNotice: '⚡ Welcome to Spin & Earn Social Hub! Spin daily, watch ads, and withdraw instantly via bKash & Nagad.',
  bkashNumber: '01712-345678 (Personal / Merchant)',
  nagadNumber: '01812-345678 (Personal / Merchant)',
  updatedAt: new Date().toISOString(),
};

export async function ensureAppSettings(): Promise<AppSettings> {
  const docRef = doc(db, 'settings', 'app_settings');
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
    return snap.data() as AppSettings;
  } catch (e) {
    console.warn('Using default settings fallback:', e);
    return DEFAULT_SETTINGS;
  }
}

export function subscribeAppSettings(callback: (settings: AppSettings) => void) {
  const docRef = doc(db, 'settings', 'app_settings');
  return onSnapshot(docRef, (snap) => {
    if (snap.exists()) {
      callback(snap.data() as AppSettings);
    } else {
      callback(DEFAULT_SETTINGS);
    }
  }, (err) => {
    console.warn('AppSettings listener error:', err);
    callback(DEFAULT_SETTINGS);
  });
}
