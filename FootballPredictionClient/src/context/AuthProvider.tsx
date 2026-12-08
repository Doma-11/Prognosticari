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

    async function login(request: LoginRequest): Promise<void> {
        const auth = await authApi.login(request);
        authStorage.save(auth);
        setSession(auth);
    }

    const googleLogin = useCallback(async (request: GoogleLoginRequest): Promise<void> => {
        const auth = await authApi.googleLogin(request);
        authStorage.save(auth);
        setSession(auth);
    }, []);

    async function register(request: RegisterRequest): Promise<void> {
        const auth = await authApi.register(request);
        authStorage.save(auth);
        setSession(auth);
    }

    return (
        <AuthContext.Provider
            value={{
                user: session?.user ?? null,
                isAuthenticated: session !== null,
                login,
                googleLogin,
                register,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}