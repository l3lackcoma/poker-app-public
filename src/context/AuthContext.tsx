import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, LanguageCode } from '../types';
import { auth, db } from '../services/firebase';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';

interface AuthContextType {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isAdmin: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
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
  email: 'navid.abedini7@gmail.com',
  displayName: 'Navid (Curriculum Director)',
  preferredLanguage: 'en',
  isAdmin: true,
  createdAt: new Date().toISOString(),
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('poker_academy_current_user');
    return saved ? JSON.parse(saved) : DEMO_STUDENT_USER; // Default to demo student for instant preview gratification
  });
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Sync to local storage
  useEffect(() => {
    if (user) {
      localStorage.setItem('poker_academy_current_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('poker_academy_current_user');
    }
  }, [user]);

  // Firebase auth state listener
  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        // Fetch or create profile
        let userProfile: UserProfile = {
          uid: fbUser.uid,
          email: fbUser.email || 'student@pokeracademy.com',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Poker Student',
          preferredLanguage: 'en',
          isAdmin: fbUser.email === 'navid.abedini7@gmail.com',
          createdAt: new Date().toISOString(),
        };

        if (db) {
          try {
            const userDoc = await getDoc(doc(db, 'users', fbUser.uid));
            if (userDoc.exists()) {
              userProfile = { ...userProfile, ...(userDoc.data() as UserProfile) };
            } else {
              await setDoc(doc(db, 'users', fbUser.uid), userProfile);
            }
          } catch (e) {
            console.warn('Firestore profile lookup fallback', e);
          }
        }
        setUser(userProfile);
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
      isAdmin: email === 'navid.abedini7@gmail.com',
      createdAt: new Date().toISOString(),
    };
    if (db) {
      await setDoc(doc(db, 'users', cred.user.uid), newProfile);
    }
    setUser(newProfile);
  };

  const loginWithGoogle = async () => {
    if (!auth) throw new Error('Firebase Auth not initialized');
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const loginAsDemoStudent = () => {
    setUser(DEMO_STUDENT_USER);
  };

  const loginAsDemoAdmin = () => {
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

  const isAdmin = Boolean(user?.isAdmin || user?.email === 'navid.abedini7@gmail.com');

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        isAdmin,
        loginWithEmail,
        signupWithEmail,
        loginWithGoogle,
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
