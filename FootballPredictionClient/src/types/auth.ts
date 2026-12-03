
export interface LoginRequest {
    email: string;
    password: string;
}

export interface RegisterRequest {
    userName: string;
    email: string;
    password: string;
}

export interface GoogleLoginRequest {
    idToken: string;
}

export interface UserResponse {
    id: number;
    userName: string;
    email: string;
    role: string;
}

export interface AuthResponse {
    accessToken: string;
    expiresAt: string;
    user: UserResponse;
}

export interface CurrentUserResponse {
    id: string;
    userName: string;
    role: string;
}
