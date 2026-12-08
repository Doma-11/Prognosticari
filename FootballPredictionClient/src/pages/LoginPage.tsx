import { useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import Button from '../components/Button';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import GoogleSignIn from '../components/GoogleSignIn';
import Input from '../components/Input';
import useAuth from '../hooks/useAuth';

export default function LoginPage() {
    const { isAuthenticated, login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        setError('');
        setIsSubmitting(true);

        try {
            await login({
                email: email.trim(),
                password,
            });
        } catch (error: unknown) {
            setError(getApiErrorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    }

    if (isAuthenticated) {
        return <Navigate to="/" replace />;
    }

    return (
        <section
            aria-labelledby="login-heading"
            style={{ maxWidth: '28rem', margin: 'var(--spacing-xl) auto' }}
        >
            <Card padding="large">
                <h1 id="login-heading">Log in</h1>

                <form
                    onSubmit={handleSubmit}
                    style={{ display: 'grid', gap: 'var(--spacing-md)' }}
                >
                    {error && <ErrorMessage message={error} />}

                    <Input
                        id="login-email"
                        name="email"
                        label="Email"
                        type="email"
                        autoComplete="username"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        required
                    />

                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1fr) auto',
                            alignItems: 'end',
                            gap: 'var(--spacing-sm)',
                        }}
                    >
                        <Input
                            id="login-password"
                            name="password"
                            label="Password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            required
                        />

                        <Button
                            type="button"
                            variant="secondary"
                            aria-label={
                                showPassword ? 'Hide password' : 'Show password'
                            }
                            aria-controls="login-password"
                            onClick={() => setShowPassword((visible) => !visible)}
                        >
                            {showPassword ? (
                                <EyeOff size={18} aria-hidden="true" />
                            ) : (
                                <Eye size={18} aria-hidden="true" />
                            )}
                        </Button>
                    </div>

                    <Button type="submit" disabled={isSubmitting} fullWidth>
                        {isSubmitting ? 'Logging in…' : 'Log in'}
                    </Button>

                    <p>
                        Need an account? <Link to="/register">Create an account</Link>
                    </p>
                </form>

                <GoogleSignIn
                    disabled={isSubmitting}
                    onPendingChange={setIsSubmitting}
                />
            </Card>
        </section>
    );
}