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

export default function RegisterPage() {
    const { isAuthenticated, register } = useAuth();
    const [userName, setUserName] = useState('');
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
            await register({
                userName: userName.trim(),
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
            aria-labelledby="register-heading"
            style={{ maxWidth: '28rem', margin: 'var(--spacing-xl) auto' }}
        >
            <Card padding="large">
                <h1 id="register-heading">Create an account</h1>

                <form
                    onSubmit={handleSubmit}
                    style={{ display: 'grid', gap: 'var(--spacing-md)' }}
                >
                    {error && <ErrorMessage message={error} />}

                    <Input
                        id="register-username"
                        name="userName"
                        label="Username"
                        autoComplete="username"
                        value={userName}
                        onChange={(event) => setUserName(event.target.value)}
                        required
                    />

                    <Input
                        id="register-email"
                        name="email"
                        label="Email"
                        type="email"
                        autoComplete="email"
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
                            id="register-password"
                            name="password"
                            label="Password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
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
                            aria-controls="register-password"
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
                        {isSubmitting ? 'Creating account…' : 'Create account'}
                    </Button>

                    <p>
                        Already have an account? <Link to="/login">Log in</Link>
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