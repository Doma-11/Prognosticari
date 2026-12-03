
export interface ApiErrorResponse {
    status?: number;
    title?: string;
    detail?: string;
    type?: string;
    instance?: string;
    errors?: Record<string, string[]>;
}
