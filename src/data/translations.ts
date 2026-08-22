import { LanguageCode } from '../types';

export interface TranslationDictionary {
  appName: string;
  tagline: string;
  nav: {
    dashboard: string;
    courses: string;
    beginner: string;
    advanced: string;
    admin: string;
    profile: string;
    signIn: string;
    signUp: string;
    signOut: string;
    language: string;
  };
  hero: {
    badge: string;
    titleMain: string;
    titleHighlight: string;
    subtitle: string;
    startLearning: string;
    viewCurriculum: string;
    modulesCount: string;
    noCardRequired: string;
  };
  dashboard: {
    welcome: string;
    welcomeSub: string;
    overallProgress: string;
    continueLearning: string;
    continueModule: string;
    lastActive: string;
    streak: string;
    days: string;
    bookmarks: string;
    noBookmarks: string;
    recentActivity: string;
    viewAllModules: string;
    beginnerProgress: string;
    advancedProgress: string;
    completed: string;
    modules: string;
    startCourse: string;
  };
  courseOverview: {
    curriculum: string;
    allModules: string;
    sequentialNotice: string;
    estimatedTotal: string;
    hours: string;
    minutes: string;
    startModule: string;
    resumeModule: string;
    completedModule: string;
    filterAll: string;
    filterNotStarted: string;
    filterCompleted: string;
  };
  moduleViewer: {
    course: string;
    module: string;
    previous: string;
    next: string;
    markComplete: string;
    completed: string;
    backToCourse: string;
    lessonContent: string;
    sidebar: string;
    interactiveExercise: string;
    keyTakeaways: string;
  };
  admin: {
    title: string;
    subtitle: string;
    manageCourses: string;
    manageModules: string;
    addModule: string;
    editModule: string;
    preview: string;
    saveDraft: string;
    publish: string;
    blocksCount: string;
    sequentialToggle: string;
    sequentialDesc: string;
    blockTypes: {
      text: string;
      heading: string;
      image: string;
      infographic: string;
      interactive: string;
      tip: string;
      warning: string;
      keyConcept: string;
      summary: string;
      divider: string;
    };
  };
  common: {
    loading: string;
    error: string;
    retry: string;
    close: string;
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    status: {
      not_started: string;
      in_progress: string;
      completed: string;
    };
  };
}

// UI dictionaries may arrive independently from canonical language support.
// Missing UI strings fall back to English; curriculum retrieval never does.
export const TRANSLATIONS: Partial<Record<LanguageCode, TranslationDictionary>> & {
  en: TranslationDictionary;
} = {
  en: {
    appName: 'Poker Academy',
    tagline: 'Professional Poker Education & Interactive Strategy Training',
    nav: {
      dashboard: 'Dashboard',
      courses: 'Courses',
      beginner: 'Beginner',
      advanced: 'Advanced',
      admin: 'Admin CMS',
      profile: 'Profile',
      signIn: 'Sign In',
      signUp: 'Start Free',
      signOut: 'Sign Out',
      language: 'Language',
    },
    hero: {
      badge: 'Professional Poker Strategy Platform',
      titleMain: 'Master Poker Step by Step',
      titleHighlight: 'From Fundamentals to GTO',
      subtitle: 'Progress from table positions and hand rankings to high-stakes Game Theory Optimal strategy through structured, block-based curriculum and interactive table exercises.',
      startLearning: 'Start Learning Free',
      viewCurriculum: 'Explore 95 Modules',
      modulesCount: '95 Structured Modules',
      noCardRequired: 'No credit card required • Instant access',
    },
    dashboard: {
      welcome: 'Continue Your Poker Journey',
      welcomeSub: 'Track your curriculum progress, practice interactive scenarios, and master the math of winning poker.',
      overallProgress: 'Curriculum Progress',
      continueLearning: 'Continue Active Lesson',
      continueModule: 'Continue Module',
      lastActive: 'Last active',
      streak: 'Study Streak',
      days: 'days in a row',
      bookmarks: 'Saved Lessons',
      noBookmarks: 'No bookmarked lessons yet. Bookmark key concepts during your study.',
      recentActivity: 'Recent Study History',
      viewAllModules: 'View Course Syllabus',
      beginnerProgress: 'Beginner Path',
      advancedProgress: 'Advanced Path',
      completed: 'Completed',
      modules: 'modules',
      startCourse: 'Begin Course',
    },
    courseOverview: {
      curriculum: 'Course Curriculum',
      allModules: 'All Course Modules',
      sequentialNotice: 'Complete lessons sequentially or jump directly to specific topics.',
      estimatedTotal: 'Estimated Total Study Time',
      hours: 'hours',
      minutes: 'min',
      startModule: 'Start Lesson',
      resumeModule: 'Resume Lesson',
      completedModule: 'Review Lesson',
      filterAll: 'All Modules',
      filterNotStarted: 'Not Started',
      filterCompleted: 'Completed',
    },
    moduleViewer: {
      course: 'Course',
      module: 'Module',
      previous: 'Previous Lesson',
      next: 'Next Lesson',
      markComplete: 'Mark as Completed',
      completed: 'Lesson Completed ✓',
      backToCourse: 'Back to Syllabus',
      lessonContent: 'Lesson Content',
      sidebar: 'Module Index',
      interactiveExercise: 'Interactive Table Simulation',
      keyTakeaways: 'Summary & Key Rules',
    },
    admin: {
      title: 'Course & Content Management',
      subtitle: 'Create, edit, reorder blocks, configure progression rules, and manage multi-language modules.',
      manageCourses: 'Courses Configuration',
      manageModules: 'Module Catalog',
      addModule: 'Add New Module',
      editModule: 'Edit Content Blocks',
      preview: 'Live Preview',
      saveDraft: 'Save Draft',
      publish: 'Publish Changes',
      blocksCount: 'content blocks',
      sequentialToggle: 'Enforce Sequential Progression',
      sequentialDesc: 'When enabled, students must complete previous modules before unlocking subsequent lessons.',
      blockTypes: {
        text: 'Text / Markdown Block',
        heading: 'Section Heading',
        image: 'Visual Image',
        infographic: 'Poker Infographic',
        interactive: 'Interactive HTML Exercise',
        tip: 'Pro Tip Card',
        warning: 'Pitfall Warning',
        keyConcept: 'Key Concept Box',
        summary: 'Module Summary',
        divider: 'Section Divider',
      },
    },
    common: {
      loading: 'Loading curriculum content...',
      error: 'An error occurred while loading content.',
      retry: 'Retry',
      close: 'Close',
      save: 'Save Changes',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      status: {
        not_started: 'Not Started',
        in_progress: 'In Progress',
        completed: 'Completed',
      },
    },
  },
  de: {
    appName: 'Poker Academy',
    tagline: 'Professionelle Poker-Ausbildung & Interaktives Strategie-Training',
    nav: {
      dashboard: 'Dashboard',
      courses: 'Kurse',
      beginner: 'Anfänger',
      advanced: 'Fortgeschritten',
      admin: 'Admin CMS',
      profile: 'Profil',
      signIn: 'Anmelden',
      signUp: 'Kostenlos starten',
      signOut: 'Abmelden',
      language: 'Sprache',
    },
    hero: {
      badge: 'Professionelle Poker-Strategieplattform',
      titleMain: 'Poker Schritt für Schritt meistern',
      titleHighlight: 'Von Grundlagen bis GTO',
      subtitle: 'Entwickeln Sie sich von Tischpositionen und Blattrangfolgen bis hin zu modernen Game Theory Optimal Strategien mit interaktiven Beispielen.',
      startLearning: 'Jetzt lernen',
      viewCurriculum: 'Lehrplan ansehen',
      modulesCount: '95 Strukturierte Module',
      noCardRequired: 'Keine Kreditkarte erforderlich',
    },
    dashboard: {
      welcome: 'Setzen Sie Ihre Poker-Reise fort',
      welcomeSub: 'Verfolgen Sie Ihren Lernfortschritt und üben Sie interaktive Szenarien.',
      overallProgress: 'Gesamtfortschritt',
      continueLearning: 'Aktive Lektion fortsetzen',
      continueModule: 'Modul fortsetzen',
      lastActive: 'Zuletzt aktiv',
      streak: 'Lernserie',
      days: 'Tage in Folge',
      bookmarks: 'Gespeicherte Lektionen',
      noBookmarks: 'Noch keine Lektionen gespeichert.',
      recentActivity: 'Verlauf',
      viewAllModules: 'Lehrplan anzeigen',
      beginnerProgress: 'Anfänger-Pfad',
      advancedProgress: 'Fortgeschrittenen-Pfad',
      completed: 'Abgeschlossen',
      modules: 'Module',
      startCourse: 'Kurs beginnen',
    },
    courseOverview: {
      curriculum: 'Kurslehrplan',
      allModules: 'Alle Module',
      sequentialNotice: 'Lektionen nacheinander abschließen oder frei wählen.',
      estimatedTotal: 'Geschätzte Gesamtlernzeit',
      hours: 'Std',
      minutes: 'Min',
      startModule: 'Lektion starten',
      resumeModule: 'Fortsetzen',
      completedModule: 'Wiederholen',
      filterAll: 'Alle Module',
      filterNotStarted: 'Nicht begonnen',
      filterCompleted: 'Abgeschlossen',
    },
    moduleViewer: {
      course: 'Kurs',
      module: 'Modul',
      previous: 'Vorherige Lektion',
      next: 'Nächste Lektion',
      markComplete: 'Als abgeschlossen markieren',
      completed: 'Lektion abgeschlossen ✓',
      backToCourse: 'Zurück zur Übersicht',
      lessonContent: 'Lektionsinhalt',
      sidebar: 'Modulübersicht',
      interactiveExercise: 'Interaktive Simulation',
      keyTakeaways: 'Zusammenfassung & Kernregeln',
    },
    admin: {
      title: 'Kurs- & Inhaltsverwaltung',
      subtitle: 'Blöcke erstellen, bearbeiten, anordnen und mehrsprachige Module verwalten.',
      manageCourses: 'Kurskonfiguration',
      manageModules: 'Modulkatalog',
      addModule: 'Neues Modul hinzufügen',
      editModule: 'Inhaltsblöcke bearbeiten',
      preview: 'Live-Vorschau',
      saveDraft: 'Entwurf speichern',
      publish: 'Veröffentlichen',
      blocksCount: 'Inhaltsblöcke',
      sequentialToggle: 'Sequenziellen Fortschritt erzwingen',
      sequentialDesc: 'Studenten müssen vorherige Module abschließen, bevor nachfolgende freigeschaltet werden.',
      blockTypes: {
        text: 'Text / Markdown-Block',
        heading: 'Abschnittsüberschrift',
        image: 'Bild / Grafik',
        infographic: 'Poker-Infografik',
        interactive: 'Interaktive HTML-Übung',
        tip: 'Profi-Tipp-Karte',
        warning: 'Fehler-Warnung',
        keyConcept: 'Schlüsselkonzept-Box',
        summary: 'Modulzusammenfassung',
        divider: 'Abschnittstrenner',
      },
    },
    common: {
      loading: 'Inhalte werden geladen...',
      error: 'Fehler beim Laden der Inhalte.',
      retry: 'Wiederholen',
      close: 'Schließen',
      save: 'Speichern',
      cancel: 'Abbrechen',
      delete: 'Löschen',
      edit: 'Bearbeiten',
      status: {
        not_started: 'Nicht begonnen',
        in_progress: 'In Bearbeitung',
        completed: 'Abgeschlossen',
      },
    },
  },
  es: {
    appName: 'Poker Academy',
    tagline: 'Educación Profesional de Poker y Entrenamiento Estratégico Interactivo',
    nav: {
      dashboard: 'Panel',
      courses: 'Cursos',
      beginner: 'Principiante',
      advanced: 'Avanzado',
      admin: 'Admin CMS',
      profile: 'Perfil',
      signIn: 'Iniciar Sesión',
      signUp: 'Empezar Gratis',
      signOut: 'Cerrar Sesión',
      language: 'Idioma',
    },
    hero: {
      badge: 'Plataforma Profesional de Estrategia de Poker',
      titleMain: 'Domina el Poker Paso a Paso',
      titleHighlight: 'De los Fundamentos al GTO',
      subtitle: 'Aprende posiciones en la mesa, jerarquía de manos y teoría de juegos óptima (GTO) mediante lecciones estructuradas y ejercicios interactivos.',
      startLearning: 'Empezar a Aprender',
      viewCurriculum: 'Ver Plan de Estudios',
      modulesCount: '95 Módulos Estructurados',
      noCardRequired: 'Sin tarjeta de crédito',
    },
    dashboard: {
      welcome: 'Continúa tu Camino en el Poker',
      welcomeSub: 'Monitorea tu progreso y practica simulaciones interactivas.',
      overallProgress: 'Progreso del Curso',
      continueLearning: 'Continuar Lección Activa',
      continueModule: 'Continuar Módulo',
      lastActive: 'Última actividad',
      streak: 'Racha de Estudio',
      days: 'días seguidos',
      bookmarks: 'Lecciones Guardadas',
      noBookmarks: 'No tienes lecciones guardadas.',
      recentActivity: 'Historial Reciente',
      viewAllModules: 'Ver Todos los Módulos',
      beginnerProgress: 'Ruta Principiante',
      advancedProgress: 'Ruta Avanzada',
      completed: 'Completado',
      modules: 'módulos',
      startCourse: 'Comenzar Curso',
    },
    courseOverview: {
      curriculum: 'Plan de Estudios',
      allModules: 'Todos los Módulos',
      sequentialNotice: 'Completa los módulos secuencialmente o explora libremente.',
      estimatedTotal: 'Tiempo Total Estimado',
      hours: 'horas',
      minutes: 'min',
      startModule: 'Comenzar Lección',
      resumeModule: 'Reanudar Lección',
      completedModule: 'Repasar Lección',
      filterAll: 'Todos',
      filterNotStarted: 'Sin Iniciar',
      filterCompleted: 'Completados',
    },
    moduleViewer: {
      course: 'Curso',
      module: 'Módulo',
      previous: 'Lección Anterior',
      next: 'Siguiente Lección',
      markComplete: 'Marcar como Completado',
      completed: 'Lección Completada ✓',
      backToCourse: 'Volver al Curso',
      lessonContent: 'Contenido de la Lección',
      sidebar: 'Índice de Módulos',
      interactiveExercise: 'Simulación Interactiva',
      keyTakeaways: 'Resumen y Reglas Clave',
    },
    admin: {
      title: 'Gestión de Cursos y Contenidos',
      subtitle: 'Crea, edita y ordena bloques de contenido.',
      manageCourses: 'Configuración de Cursos',
      manageModules: 'Catálogo de Módulos',
      addModule: 'Añadir Módulo',
      editModule: 'Editar Bloques',
      preview: 'Vista Previa',
      saveDraft: 'Guardar Borrador',
      publish: 'Publicar Cambios',
      blocksCount: 'bloques',
      sequentialToggle: 'Forzar Progresión Secuencial',
      sequentialDesc: 'Los estudiantes deben completar las lecciones en orden.',
      blockTypes: {
        text: 'Bloque de Texto',
        heading: 'Encabezado',
        image: 'Imagen',
        infographic: 'Infografía',
        interactive: 'Ejercicio HTML Interactivo',
        tip: 'Consejo Profesional',
        warning: 'Advertencia',
        keyConcept: 'Concepto Clave',
        summary: 'Resumen del Módulo',
        divider: 'Separador',
      },
    },
    common: {
      loading: 'Cargando contenido...',
      error: 'Ocurrió un error al cargar el contenido.',
      retry: 'Reintentar',
      close: 'Cerrar',
      save: 'Guardar',
      cancel: 'Cancelar',
      delete: 'Eliminar',
      edit: 'Editar',
      status: {
        not_started: 'Sin Iniciar',
        in_progress: 'En Progreso',
        completed: 'Completado',
      },
    },
  },
  fr: {
    appName: 'Poker Academy',
    tagline: 'Formation Professionnelle au Poker & Stratégie Interactive',
    nav: {
      dashboard: 'Tableau de bord',
      courses: 'Cours',
      beginner: 'Débutant',
      advanced: 'Avancé',
      admin: 'Admin CMS',
      profile: 'Profil',
      signIn: 'Connexion',
      signUp: 'Commencer Gratuitement',
      signOut: 'Déconnexion',
      language: 'Langue',
    },
    hero: {
      badge: 'Plateforme Professionnelle de Stratégie Poker',
      titleMain: 'Maîtrisez le Poker Pas à Pas',
      titleHighlight: 'Des Fondations au GTO',
      subtitle: 'Progressez des bases et positions à la table jusqu’aux stratégies GTO avancées avec des cours structurés et des exercices interactifs.',
      startLearning: 'Commencer à Apprendre',
      viewCurriculum: 'Voir le Programme',
      modulesCount: '95 Modules Structurés',
      noCardRequired: 'Sans carte bancaire',
    },
    dashboard: {
      welcome: 'Continuez Votre Progression',
      welcomeSub: 'Suivez vos modules terminés et entraînez-vous sur les simulations.',
      overallProgress: 'Progression Globale',
      continueLearning: 'Reprendre la Leçon',
      continueModule: 'Continuer le Module',
      lastActive: 'Dernière activité',
      streak: 'Série d’Étude',
      days: 'jours consécutifs',
      bookmarks: 'Leçons Enregistrées',
      noBookmarks: 'Aucune leçon enregistrée.',
      recentActivity: 'Historique Récent',
      viewAllModules: 'Voir le Programme',
      beginnerProgress: 'Parcours Débutant',
      advancedProgress: 'Parcours Avancé',
      completed: 'Terminé',
      modules: 'modules',
      startCourse: 'Démarrer le Cours',
    },
    courseOverview: {
      curriculum: 'Programme du Cours',
      allModules: 'Tous les Modules',
      sequentialNotice: 'Suivez les modules dans l’ordre ou accédez directement à chaque sujet.',
      estimatedTotal: 'Temps d’Étude Estimé',
      hours: 'heures',
      minutes: 'min',
      startModule: 'Démarrer la Leçon',
      resumeModule: 'Reprendre',
      completedModule: 'Revoir',
      filterAll: 'Tous les Modules',
      filterNotStarted: 'Non Commencés',
      filterCompleted: 'Terminés',
    },
    moduleViewer: {
      course: 'Cours',
      module: 'Module',
      previous: 'Leçon Précédente',
      next: 'Leçon Suivante',
      markComplete: 'Marquer comme Terminé',
      completed: 'Leçon Terminée ✓',
      backToCourse: 'Retour au Programme',
      lessonContent: 'Contenu du Module',
      sidebar: 'Index des Modules',
      interactiveExercise: 'Simulation Interactive',
      keyTakeaways: 'Points Clés & Règles',
    },
    admin: {
      title: 'Gestion des Cours et Contenus',
      subtitle: 'Créer, modifier, réordonner les blocs et gérer le catalogue.',
      manageCourses: 'Configuration des Cours',
      manageModules: 'Catalogue des Modules',
      addModule: 'Ajouter un Module',
      editModule: 'Modifier les Blocs',
      preview: 'Aperçu Direct',
      saveDraft: 'Enregistrer Brouillon',
      publish: 'Publier',
      blocksCount: 'blocs de contenu',
      sequentialToggle: 'Imposer la Progression Séquentielle',
      sequentialDesc: 'Les étudiants doivent compléter les modules précédents.',
      blockTypes: {
        text: 'Bloc Texte / Markdown',
        heading: 'Titre de Section',
        image: 'Image',
        infographic: 'Infographie Poker',
        interactive: 'Exercice HTML Interactif',
        tip: 'Conseil Pro',
        warning: 'Avertissement Piège',
        keyConcept: 'Concept Clé',
        summary: 'Résumé du Module',
        divider: 'Séparateur',
      },
    },
    common: {
      loading: 'Chargement...',
      error: 'Une erreur est survenue.',
      retry: 'Réessayer',
      close: 'Fermer',
      save: 'Enregistrer',
      cancel: 'Annuler',
      delete: 'Supprimer',
      edit: 'Modifier',
      status: {
        not_started: 'Non commencé',
        in_progress: 'En cours',
        completed: 'Terminé',
      },
    },
  },
};
