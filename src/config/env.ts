/**
 * Application environment configuration
 */

// Demo mode is explicitly enabled ONLY when VITE_ENABLE_DEMO_MODE === 'true'
export const isDemoModeEnabled: boolean =
  import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';
