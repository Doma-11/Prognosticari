
import { createContext } from 'react';
import type {
    ThemePreference,
    ResolvedTheme
} from '../types/theme';

interface ThemeContextValue {
    preference: ThemePreference;
    resolvedTheme: ResolvedTheme;
    setPreference: (preference: ThemePreference) => void;
}

export const ThemeContext =
    createContext<ThemeContextValue | undefined>(undefined);
