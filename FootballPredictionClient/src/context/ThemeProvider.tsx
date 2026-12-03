import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { ThemeContext } from './ThemeContext';
import type { ResolvedTheme, ThemePreference } from '../types/theme';

const storageKey = 'prognosticari-theme';

function getStoredPreference(): ThemePreference {
    const stored = localStorage.getItem(storageKey);

    if (stored === 'light' || stored === 'dark') {
        return stored;
    }

    return 'tournament';
}

export default function ThemeProvider({ children }: { children: ReactNode }) {
    const [preference, setPreference] =
        useState<ThemePreference>(getStoredPreference);

    const resolvedTheme: ResolvedTheme = preference === 'light' ? 'light' : 'dark';

    useEffect(() => {
        document.documentElement.dataset.theme = resolvedTheme;
    }, [resolvedTheme]);

    useEffect(() => {
        localStorage.setItem(storageKey, preference);
    }, [preference]);

    return (
        <ThemeContext.Provider value={{ preference, resolvedTheme, setPreference }}>
            {children}
        </ThemeContext.Provider>
    );
}