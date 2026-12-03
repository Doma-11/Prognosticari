import axios from 'axios';

import { SESSION_REJECTED_EVENT } from './authEvents';
import { authStorage } from './authStorage';
import { API_BASE_URL } from './config';

const publicAuthRoutes = new Set([
    '/auth/login',
    '/auth/register',
    '/auth/google',
]);

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: 15000,
    headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
    },
});

apiClient.interceptors.request.use((config) => {
    if (publicAuthRoutes.has(config.url ?? '')) {
        return config;
    }

    const token = authStorage.getAccessToken();

    if (token) {
        config.headers.set('Authorization', `Bearer ${token}`);
    }

    return config;
});

apiClient.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        if (
            axios.isAxiosError(error) &&
            error.response?.status === 401 &&
            error.config &&
            !publicAuthRoutes.has(error.config.url ?? '')
        ) {
            const sentAuthorization =
                error.config.headers.get('Authorization');
            const currentToken = authStorage.getAccessToken();

            if (
                currentToken &&
                sentAuthorization === `Bearer ${currentToken}`
            ) {
                authStorage.clear();
                window.dispatchEvent(new Event(SESSION_REJECTED_EVENT));
            }
        }

        return Promise.reject(error);
    }
);

export default apiClient;