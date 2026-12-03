
import apiClient from './apiClient';

import type {
    LoginRequest,
    RegisterRequest,
    GoogleLoginRequest,
    AuthResponse,
    CurrentUserResponse,
} from '../types/auth';

export const authApi = {
    async login(request: LoginRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>(
            '/auth/login',
            request
        );

        return response.data;
    },

    async register(request: RegisterRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>(
            '/auth/register',
            request
        );

        return response.data;
    },

    async googleLogin(request: GoogleLoginRequest): Promise<AuthResponse> {
        const response = await apiClient.post<AuthResponse>(
            '/auth/google',
            request
        );

        return response.data;
    },

    async getCurrentUser(): Promise<CurrentUserResponse> {
        const response = await apiClient.get<CurrentUserResponse>(
            '/auth/me'
        );

        return response.data;
    },
};
