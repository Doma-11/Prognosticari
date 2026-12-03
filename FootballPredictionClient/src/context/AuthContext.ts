import { createContext } from 'react';

import type {
    LoginRequest,
    RegisterRequest,
    UserResponse,
} from '../types/auth';

interface AuthContextValue {
    user: UserResponse | null;
    isAuthenticated: boolean;
    login: (request: LoginRequest) => Promise<void>;
    register: (request: RegisterRequest) => Promise<void>;
    logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);