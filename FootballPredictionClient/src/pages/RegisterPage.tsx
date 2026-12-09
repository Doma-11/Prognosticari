import axios from 'axios';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import Button from '../components/Button';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import GoogleSignInButton from '../components/GoogleSignInButton';
import Input from '../components/Input';
import useAuth from '../hooks/useAuth';
import '../styles/auth.css';

const googleEnabled = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim());

type RegistrationMethod = 'password' | 'google';

export default function RegisterPage() {
    const { isAuthenticated, register, googleLogin } = useAuth();
    const navigate = useNavigate();
    const [userName, setUserName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [pendingMethod, setPendingMethod] = useState<RegistrationMethod | null>(null);
    const inProgress = useRef(false);

    async function authenticate(
        method: RegistrationMethod,
        action: () => Promise<void>
    ) {
        if (inProgress.current) {
            return;
        }

        inProgress.current = true;
        setError('');
        setPendingMethod(method);

        try {
            await action();

            if (method === 'password') {
                window.dispatchEvent(new Event('prognosticari:registration-complete'));
            }
        } catch (error: unknown) {
            if (axios.isAxiosError(error) && error.response?.status === 409) {
                navigate('/login', { replace: true });
                return;
            }

            setError(getApiErrorMessage(error));
        } finally {
            inProgress.current = false;
            setPendingMethod(null);
        }
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        void authenticate('password', () => register({
            userName: userName.trim(),
            email: email.trim(),
            password,
        }));
    }

    function handleGoogleCredential(idToken: string) {
        void authenticate('google', () => googleLogin({ idToken }));
    }

    if (isAuthenticated) {
        return <Navigate to="/" replace />;
    }

    const isSubmitting = pendingMethod !== null;

    return (
        <section className="auth-page" aria-labelledby="register-heading">
            <Card padding="large" className="auth-card">
                <header className="auth-heading">
                    <h1 id="register-heading">Create an account</h1>
                </header>

                {error && <ErrorMessage message={error} />}

                <form
                    className="auth-form"
                    aria-labelledby="register-heading"
                    onSubmit={handleSubmit}
                >
                    <Input
                        id="register-username"
                        name="userName"
                        label="Username"
                        placeholder="Username"
                        autoComplete="nickname"
                        value={userName}
                        onChange={(event) => setUserName(event.target.value)}
                        required
                    />

                    <Input
                        id="register-email"
                        name="email"
                        label="Email"
                        placeholder="Email"
                        type="email"
                        autoComplete="username"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                    />

                    <div className="auth-password">
                        <Input
                            id="register-password"
                            name="password"
                            label="Password"
                            placeholder="Password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />

                        <button
                            type="button"
                            className="auth-password-toggle"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            aria-controls="register-password"
                            onClick={() => setShowPassword((visible) => !visible)}
                        >
                            {showPassword
                                ? <EyeOff size={18} aria-hidden="true" />
                                : <Eye size={18} aria-hidden="true" />}
                        </button>
                    </div>

                    <Button type="submit" disabled={isSubmitting} fullWidth>
                        {pendingMethod === 'password' ? 'Creating account…' : 'Create account'}
                    </Button>
                </form>

                {googleEnabled && (
                    <div className="auth-google">
                        <span className="auth-divider">or</span>

                        <GoogleSignInButton
                            onCredential={handleGoogleCredential}
                            disabled={isSubmitting}
                        />

                        {pendingMethod === 'google' && (
                            <p className="auth-status" role="status">
                                Signing in with Google…
                            </p>
                        )}
                    </div>
                )}

                <p className="auth-footer">
                    Already have an account? <Link to="/login">Log in</Link>
                </p>
            </Card>
        </section>
    );
}