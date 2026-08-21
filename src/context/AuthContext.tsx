import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, LanguageCode } from '../types';
import { auth, db } from '../services/firebase';
import { isDemoModeEnabled } from '../config/env';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  signInWithPopup,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isDemoMode: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  loginAsDemoStudent: () => void;
  loginAsDemoAdmin: () => void;
  logout: () => Promise<void>;
  updateUserLanguage: (lang: LanguageCode) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_STUDENT_USER: UserProfile = {
  uid: 'demo-student-001',
  email: 'student@pokeracademy.com',
  displayName: 'Alex Mercer (Student)',
  preferredLanguage: 'en',
  isAdmin: false,
  createdAt: new Date().toISOString(),
};

const DEMO_ADMIN_USER: UserProfile = {
  uid: 'demo-admin-001',
  email: 'admin@pokeracademy.com',
  displayName: 'Curriculum Director (Admin Demo)',
  preferredLanguage: 'en',
  isAdmin: true,
  createdAt: new Date().toISOString(),
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Production default: user is null until Firebase Auth resolves.
  // In demo mode: initialize with Demo Student for instant preview.
  const [user, setUser] = useState<UserProfile | null>(() => {
    if (isDemoModeEnabled) {
      const saved = localStorage.getItem('poker_academy_current_user');
      if (saved) {
        try {
          return JSON.parse(saved) as UserProfile;
        } catch (e) {
          console.warn('Failed parsing saved user cache', e);
        }
      }
      return DEMO_STUDENT_USER;
    }
    // Demo mode is OFF (Production): NEVER restore a demo identity or assume user is logged in
    localStorage.removeItem('poker_academy_current_user');
    return null;
  });
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Sync to local storage strictly in demo mode
  useEffect(() => {
    if (!isDemoModeEnabled) {
      localStorage.removeItem('poker_academy_current_user');
      return;
    }
    if (user) {
      localStorage.setItem('poker_academy_current_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('poker_academy_current_user');
    }
  }, [user]);

  // Firebase auth state listener is the single source of truth for production authentication
  useEffect(() => {
    if (!auth) {
      if (!isDemoModeEnabled) {
        setUser(null);
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        // Check for Admin status strictly via Firebase Auth ID Token Custom Claims (admin: true)
        let isUserAdmin = false;
        try {
          const tokenResult = await fbUser.getIdTokenResult(true);
          if (tokenResult.claims.admin === true) {
            isUserAdmin = true;
          }
        } catch (e) {
          console.warn('ID token custom claims inspection error:', e);
        }

        // Fetch or create profile
        let userProfile: UserProfile = {
          uid: fbUser.uid,
          email: fbUser.email || 'student@pokeracademy.com',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Poker Student',
          preferredLanguage: 'en',
          isAdmin: isUserAdmin,
          createdAt: new Date().toISOString(),
        };

        if (db) {
          try {
            const userDoc = await getDoc(doc(db, 'users', fbUser.uid));
            if (userDoc.exists()) {
              const data = userDoc.data() as Partial<UserProfile>;
              userProfile = {
                ...userProfile,
                ...data,
                // Security: ID token custom claim (admin: true) is the sole authoritative source
                isAdmin: isUserAdmin,
              };
            } else {
              // Create user document with restricted fields (admin status cannot be self-provisioned)
              await setDoc(doc(db, 'users', fbUser.uid), {
                uid: userProfile.uid,
                email: userProfile.email,
                displayName: userProfile.displayName,
                preferredLanguage: userProfile.preferredLanguage,
                createdAt: userProfile.createdAt,
              });
            }
          } catch (e) {
            console.warn('Firestore profile lookup fallback', e);
          }
        }
        setUser(userProfile);
      } else {
        // No valid Firebase session:
        // In production (demo mode OFF): user is strictly null (logged out)
        // In demo mode: preserve existing demo student / local session
        if (!isDemoModeEnabled) {
          setUser(null);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    if (!auth) throw new Error('Firebase Auth not initialized');
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const signupWithEmail = async (email: string, pass: string, name: string) => {
    if (!auth) throw new Error('Firebase Auth not initialized');
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    const newProfile: UserProfile = {
      uid: cred.user.uid,
      email: cred.user.email || email,
      displayName: name || email.split('@')[0],
      preferredLanguage: 'en',
      isAdmin: false, // Standard signups are non-admin. Admin claims must be provisioned via Firebase Admin SDK
      createdAt: new Date().toISOString(),
    };
    if (db) {
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: newProfile.uid,
        email: newProfile.email,
        displayName: newProfile.displayName,
        preferredLanguage: newProfile.preferredLanguage,
        createdAt: newProfile.createdAt,
      });
    }
    setUser(newProfile);
  };

  const loginWithGoogle = async () => {
    if (!auth) throw new Error('Firebase Auth not initialized');
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const resetPassword = async (email: string) => {
    if (!auth) {
      if (isDemoModeEnabled) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        return;
      }
      throw new Error('Firebase Auth not initialized');
    }
    await sendPasswordResetEmail(auth, email.trim());
  };

  const loginAsDemoStudent = () => {
    if (!isDemoModeEnabled) {
      console.warn('Demo student login is disabled in production.');
      return;
    }
    setUser(DEMO_STUDENT_USER);
  };

  // Demo admin for local sandbox / UI preview testing
  const loginAsDemoAdmin = () => {
    if (!isDemoModeEnabled) {
      console.warn('Demo admin login is disabled in production.');
      return;
    }
    setUser(DEMO_ADMIN_USER);
  };

  const logout = async () => {
    if (auth && firebaseUser) {
      await fbSignOut(auth);
    }
    setUser(null);
    setFirebaseUser(null);
  };

  const updateUserLanguage = async (lang: LanguageCode) => {
    if (!user) return;
    const updated = { ...user, preferredLanguage: lang };
    setUser(updated);
    if (db && !user.uid.startsWith('demo-')) {
      try {
        await setDoc(doc(db, 'users', user.uid), { preferredLanguage: lang }, { merge: true });
      } catch (e) {
        console.warn('Could not update preferred language in Firestore', e);
      }
    }
  };

  // Real admin authorization must continue to depend on Firebase custom claims (or demo admin only when demo mode is active)
  const isAdmin = isDemoModeEnabled
    ? Boolean(user?.isAdmin)
    : Boolean(user?.isAdmin && firebaseUser && !user.uid.startsWith('demo-'));
  const isAuthenticated = isDemoModeEnabled
    ? Boolean(user)
    : Boolean(user && firebaseUser);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        isAuthenticated,
        isAdmin,
        isDemoMode: isDemoModeEnabled,
        loginWithEmail,
        signupWithEmail,
        loginWithGoogle,
        resetPassword,
        loginAsDemoStudent,
        loginAsDemoAdmin,
        logout,
        updateUserLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

