import React, { createContext, useContext, useState, useEffect } from 'react';
import { LanguageCode } from '../types';
import { TRANSLATIONS, TranslationDictionary } from '../data/translations';
import { LANGUAGE_REGISTRY } from '../content/languages';
import { useAuth } from './AuthContext';

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationDictionary;
  availableLanguages: ReadonlyArray<{ code: LanguageCode; label: string; flag: string }>;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const AVAILABLE_LANGUAGES = LANGUAGE_REGISTRY;

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUserLanguage } = useAuth();
  
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('poker_academy_lang_pref') as LanguageCode;
    return saved && TRANSLATIONS[saved] ? saved : 'en';
  });

  // Sync when user changes or loads
  useEffect(() => {
    if (user?.preferredLanguage && TRANSLATIONS[user.preferredLanguage]) {
      setLanguageState(user.preferredLanguage);
    }
  }, [user?.preferredLanguage]);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
    localStorage.setItem('poker_academy_lang_pref', lang);
    if (user) {
      updateUserLanguage(lang);
    }
  };

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        availableLanguages: AVAILABLE_LANGUAGES,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
};
