import type { AuthResponse } from '../types/auth';

const AUTH_STORAGE_KEY = 'prognosticari-auth';


//This module saves the login response in localStorage and clears expired sessions when it reads them
export const authStorage = {
    save(auth: AuthResponse): void {
        localStorage.setItem(
            AUTH_STORAGE_KEY,
            JSON.stringify(auth)
        );
    },

    get(): AuthResponse | null {
        const storedAuth = localStorage.getItem(AUTH_STORAGE_KEY);

        if (!storedAuth) {
            return null;
        }

        try {
            const auth: AuthResponse = JSON.parse(storedAuth);
            const expiresAt = new Date(auth.expiresAt).getTime();

            if (
                !auth.accessToken ||
                !auth.user ||
                !Number.isFinite(expiresAt) ||
                expiresAt <= Date.now()
            ) {
                this.clear();
                return null;
            }

            return auth;
        } catch {
            this.clear();
            return null;
        }
    },

    getAccessToken(): string | null {
        return this.get()?.accessToken ?? null;
    },

    clear(): void {
        localStorage.removeItem(AUTH_STORAGE_KEY);
    },
};