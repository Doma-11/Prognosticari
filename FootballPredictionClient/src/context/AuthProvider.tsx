import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { authApi } from '../api/authApi';
import { SESSION_REJECTED_EVENT } from '../api/authEvents';
import { authStorage } from '../api/authStorage';
import type {
    AuthResponse,
    GoogleLoginRequest,
    LoginRequest,
    RegisterRequest,
} from '../types/auth';
import { AuthContext } from './AuthContext';

const MAX_TIMEOUT_MS = 2_147_483_647;

interface AuthProviderProps {
    children: ReactNode;
}

export default function AuthProvider({ children }: AuthProviderProps) {
    const [session, setSession] = useState<AuthResponse | null>(
        () => authStorage.get()
    );

    const logout = useCallback(() => {
        authStorage.clear();
        setSession(null);
    }, []);

    useEffect(() => {
        function handleSessionRejected() {
            setSession(null);
        }

        window.addEventListener(
            SESSION_REJECTED_EVENT,
            handleSessionRejected
        );

        return () => {
            window.removeEventListener(
                SESSION_REJECTED_EVENT,
                handleSessionRejected
            );
        };
    }, []);

    useEffect(() => {
        if (!session) {
            return;
        }

        const expiresAt = new Date(session.expiresAt).getTime();
        let timeoutId: number;

        function scheduleExpiration() {
            const remainingMs = expiresAt - Date.now();

            if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
                logout();
                return;
            }

            timeoutId = window.setTimeout(
                scheduleExpiration,
                Math.min(remainingMs, MAX_TIMEOUT_MS)
            );
        }

        scheduleExpiration();

        return () => window.clearTimeout(timeoutId);
    }, [session, logout]);

    function saveSession(auth: AuthResponse) {
        authStorage.save(auth);
        setSession(auth);
    }

    async function login(request: LoginRequest): Promise<void> {
        saveSession(await authApi.login(request));
    }

    async function register(request: RegisterRequest): Promise<void> {
        saveSession(await authApi.register(request));
    }

    async function googleLogin(request: GoogleLoginRequest): Promise<void> {
        saveSession(await authApi.googleLogin(request));
    }

    return (
        <AuthContext.Provider
            value={{
                user: session?.user ?? null,
                isAuthenticated: session !== null,
                login,
                register,
                googleLogin,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}