import React, { createContext, useContext, useState, useEffect } from 'react';
import { LanguageCode } from '../types';
import { TRANSLATIONS, TranslationDictionary } from '../data/translations';
import {
  getLanguageDefinition,
  isSupportedLanguage,
  LANGUAGE_REGISTRY,
  type LanguageDefinition,
  type LanguageDirection,
} from '../content/languages';
import { useAuth } from './AuthContext';

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationDictionary;
  direction: LanguageDirection;
  languageDefinition: LanguageDefinition;
  availableLanguages: typeof LANGUAGE_REGISTRY;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const AVAILABLE_LANGUAGES = LANGUAGE_REGISTRY;

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, updateUserLanguage } = useAuth();
  
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem('poker_academy_lang_pref');
    return isSupportedLanguage(saved) ? saved : 'en';
  });

  // Sync when user changes or loads
  useEffect(() => {
    if (isSupportedLanguage(user?.preferredLanguage)) {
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
  const languageDefinition = getLanguageDefinition(language);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = languageDefinition.direction;
  }, [language, languageDefinition.direction]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        direction: languageDefinition.direction,
        languageDefinition,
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
