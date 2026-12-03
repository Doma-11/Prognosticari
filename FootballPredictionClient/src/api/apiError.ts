
import axios from 'axios';
import type { ApiErrorResponse } from '../types/apiError';

export function getApiErrorMessage(error: unknown): string {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
        if (error.code === 'ECONNABORTED' ||
            error.code === 'ETIMEDOUT') {
            return 'The request timed out. Please try again.';
        }

        if (!error.response) {
            return 'Unable to connect to the server. Please try again.';
        }

        const { status, data } = error.response;

        if (status >= 500) {
            return 'An unexpected server error occurred. Please try again later.';
        }

        if (data?.errors) {
            const validationErrors = Object.values(data.errors).flat();

            if (validationErrors.length > 0) {
                return validationErrors.join(' ');
            }
        }

        if (data?.detail) {
            return data.detail;
        }

        switch (status) {
            case 400:
                return 'The submitted data is invalid.';

            case 401:
                return 'Authentication failed. Please sign in again.';

            case 403:
                return 'You do not have permission to perform this action.';

            case 404:
                return 'The requested resource was not found.';

            case 409:
                return 'This action conflicts with existing data.';

            case 429:
                return 'Too many requests. Please try again later.';

            default:
                return 'The request failed. Please try again.';
        }
    }

    return 'An unexpected error occurred. Please try again.';
}
