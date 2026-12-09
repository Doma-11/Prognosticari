import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { tournamentApi } from '../api/tournamentApi';
import Button from '../components/Button';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import Input from '../components/Input';
import LoadingSpinner from '../components/LoadingSpinner';
import ThemeSelector from '../components/ThemeSelector';
import useAuth from '../hooks/useAuth';
import type { ActiveTournamentOutletContext } from '../layouts/MainLayout';
import '../styles/settings.css';

function JoinTournamentCard() {
    const [invitationCode, setInvitationCode] = useState('');
    const [joinedName, setJoinedName] = useState('');
    const [error, setError] = useState('');
    const [isJoining, setIsJoining] = useState(false);

    async function handleJoin(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isJoining) {
            return;
        }

        const code = invitationCode.trim();
        setError('');
        setJoinedName('');

        if (!code) {
            setError('Enter an invitation code.');
            return;
        }

        setIsJoining(true);

        try {
            const result = await tournamentApi.join({ invitationCode: code });

            setInvitationCode('');
            setJoinedName(result.tournamentName);
        } catch (error: unknown) {
            setError(getApiErrorMessage(error));
        } finally {
            setIsJoining(false);
        }
    }

    return (
        <Card padding="large" className="settings-card">
            <h2>Join a tournament</h2>

            <form className="settings-card" onSubmit={handleJoin}>
                {error && <ErrorMessage message={error} />}

                {joinedName && (
                    <p role="status">You joined <strong>{joinedName}</strong>.</p>
                )}

                <Input
                    id="tournament-invitation-code"
                    name="invitationCode"
                    label="Invitation code"
                    autoComplete="off"
                    spellCheck={false}
                    value={invitationCode}
                    onChange={(event) => setInvitationCode(event.target.value)}
                    disabled={isJoining}
                    required
                />

                <Button type="submit" disabled={isJoining}>
                    {isJoining ? 'Joining…' : 'Join tournament'}
                </Button>
            </form>
        </Card>
    );
}

function InstallCard() {
    const [installed, setInstalled] = useState(() =>
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );

    useEffect(() => {
        function onInstalled() {
            setInstalled(true);
        }

        window.addEventListener('appinstalled', onInstalled);
        return () => window.removeEventListener('appinstalled', onInstalled);
    }, []);

    return (
        <Card padding="large" className="settings-card">
            <h2>Home screen</h2>
            {installed ? (
                <p>Prognosticari is installed.</p>
            ) : (
                <Button
                    type="button"
                    variant="secondary"
                    onClick={() => window.dispatchEvent(new Event('prognosticari:open-install'))}
                >
                    Install Prognosticari
                </Button>
            )}
        </Card>
    );
}

export default function SettingsPage() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { activeTournamentState, retryActiveTournament } =
        useOutletContext<ActiveTournamentOutletContext>();

    function handleLogout() {
        logout();
        navigate('/login', { replace: true });
    }

    return (
        <section className="page settings-page" aria-labelledby="settings-heading">
            <h1 id="settings-heading">Settings</h1>

            <Card padding="large" className="settings-card">
                <h2>Appearance</h2>
                <ThemeSelector />
            </Card>

            {user && (
                <>
                    {user.role === 'Admin' && (
                        <Card padding="large" className="settings-card">
                            <h2>Active tournament</h2>

                            {activeTournamentState.status === 'loading' && (
                                <LoadingSpinner message="Loading the active tournament…" />
                            )}

                            {activeTournamentState.status === 'error' && (
                                <ErrorMessage
                                    message={activeTournamentState.message}
                                    onRetry={retryActiveTournament}
                                />
                            )}

                            {activeTournamentState.status === 'ready' && (
                                activeTournamentState.tournament.tournamentName ? (
                                    <strong className="settings-tournament-name">
                                        {activeTournamentState.tournament.tournamentName}
                                    </strong>
                                ) : (
                                    <p>No active tournament has been selected.</p>
                                )
                            )}
                        </Card>
                    )}

                    <JoinTournamentCard key={user.id} />
                    <InstallCard />
                </>
            )}

            <Card padding="large" className="settings-card">
                <h2>Account</h2>

                {user ? (
                    <>
                        <p>{user.userName}</p>
                        <Button type="button" variant="secondary" onClick={handleLogout}>
                            Log out
                        </Button>
                    </>
                ) : (
                    <Link to="/login">Log in</Link>
                )}
            </Card>
        </section>
    );
}