import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  User as FirebaseUser,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  signInWithPopup,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, facebookProvider } from '../firebase/config';
import { UserProfile, AppSettings } from '../types';
import { DEFAULT_SETTINGS, subscribeAppSettings } from '../services/appSettings';

interface AuthContextType {
  currentUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  appSettings: AppSettings;
  loading: boolean;
  isAdmin: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<any>;
  signUpWithEmail: (email: string, pass: string, displayName?: string) => Promise<any>;
  loginWithGoogle: () => Promise<void>;
  loginWithFacebook: () => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateUserProfileData: (data: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function getTodayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState<boolean>(true);

  // Subscribe to app settings
  useEffect(() => {
    const unsubSettings = subscribeAppSettings((st) => {
      setAppSettings(st);
    });
    return () => unsubSettings();
  }, []);

  // Sync user profile document from Firestore
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const userDocRef = doc(db, 'users', user.uid);
        
        // Listen to live profile updates
        unsubProfile = onSnapshot(userDocRef, async (snap) => {
          if (snap.exists()) {
            let data = snap.data() as UserProfile;
            const todayStr = getTodayString();
            
            // Check if daily spin or ad counter needs reset for a new day
            let needUpdate = false;
            const updates: Partial<UserProfile> = {};

            if (data.lastSpinResetDate !== todayStr) {
              updates.dailySpinsCount = 0;
              updates.lastSpinResetDate = todayStr;
              needUpdate = true;
            }
            if (data.lastAdResetDate !== todayStr) {
              updates.dailyAdsCount = 0;
              updates.lastAdResetDate = todayStr;
              needUpdate = true;
            }

            if (needUpdate) {
              await updateDoc(userDocRef, updates);
              data = { ...data, ...updates };
            }

            // Grant admin role if matching explicit user email or set
            if ((user.email === 'aramzad519@gmail.com' || user.email === 'admin@spinearn.com') && data.role !== 'admin') {
              await updateDoc(userDocRef, { role: 'admin' });
              data.role = 'admin';
            }

            setUserProfile(data);
          } else {
            // Create initial user profile
            const todayStr = getTodayString();
            const isOwnerAdmin = user.email === 'aramzad519@gmail.com' || user.email === 'admin@spinearn.com';
            const usernameGen = user.displayName
              ? user.displayName.toLowerCase().replace(/\s+/g, '_') + '_' + Math.floor(100 + Math.random() * 900)
              : 'user_' + Math.floor(100000 + Math.random() * 900000);

            const newProfile: UserProfile = {
              uid: user.uid,
              email: user.email || 'user@example.com',
              displayName: user.displayName || user.email?.split('@')[0] || 'Member',
              username: usernameGen,
              photoURL: user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.uid}`,
              points: 500, // Welcome bonus 500 points
              walletBalance: 2.5, // 500 points / 200 = 2.5 BDT
              role: isOwnerAdmin ? 'admin' : 'user',
              isBlocked: false,
              createdAt: new Date().toISOString(),
              dailySpinsCount: 0,
              dailyAdsCount: 0,
              lastSpinResetDate: todayStr,
              lastAdResetDate: todayStr,
              phoneNumber: '',
            };

            await setDoc(userDocRef, newProfile);
            setUserProfile(newProfile);
          }
          setLoading(false);
        }, (err) => {
          console.warn('Error fetching user profile:', err);
          setLoading(false);
        });
      } else {
        if (unsubProfile) unsubProfile();
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    return await signInWithEmailAndPassword(auth, email, pass);
  };

  const signUpWithEmail = async (email: string, pass: string, displayName?: string) => {
    const res = await createUserWithEmailAndPassword(auth, email, pass);
    if (displayName && res.user) {
      await updateProfile(res.user, { displayName });
    }
    return res;
  };

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const loginWithFacebook = async () => {
    await signInWithPopup(auth, facebookProvider);
  };

  const logout = async () => {
    await firebaseSignOut(auth);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const updateUserProfileData = async (data: Partial<UserProfile>) => {
    if (!currentUser || !userProfile) return;
    const userDocRef = doc(db, 'users', currentUser.uid);
    await updateDoc(userDocRef, data);
    if (data.displayName || data.photoURL) {
      await updateProfile(currentUser, {
        displayName: data.displayName || currentUser.displayName,
        photoURL: data.photoURL || currentUser.photoURL,
      });
    }
  };

  const isAdmin = userProfile?.role === 'admin' || currentUser?.email === 'aramzad519@gmail.com' || currentUser?.email === 'admin@spinearn.com';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        appSettings,
        loading,
        isAdmin,
        loginWithEmail,
        signUpWithEmail,
        loginWithGoogle,
        loginWithFacebook,
        logout,
        resetPassword,
        updateUserProfileData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
