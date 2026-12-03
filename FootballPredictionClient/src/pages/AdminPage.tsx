import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

import { activeTournamentApi } from '../api/activeTournamentApi';
import type {
    ActiveTournament,
    TournamentOption,
} from '../api/activeTournamentApi';
import { getApiErrorMessage } from '../api/apiError';
import Button from '../components/Button';
import Card from '../components/Card';
import CreateTournamentForm from '../components/CreateTournamentForm';
import ErrorMessage from '../components/ErrorMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import MyTournaments from '../components/MyTournaments';
import useAuth from '../hooks/useAuth';

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | {
          status: 'ready';
          active: ActiveTournament;
          options: TournamentOption[];
      };

function ActiveTournamentCard() {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);
    const [selectedId, setSelectedId] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        let ignoreResult = false;

        async function load() {
            try {
                const [active, options] = await Promise.all([
                    activeTournamentApi.getActive(),
                    activeTournamentApi.getOptions(),
                ]);

                if (!ignoreResult) {
                    setState({ status: 'ready', active, options });
                    setSelectedId(
                        active.tournamentId === null
                            ? ''
                            : String(active.tournamentId)
                    );
                }
            } catch (error: unknown) {
                if (!ignoreResult) {
                    setState({
                        status: 'error',
                        message: getApiErrorMessage(error),
                    });
                }
            }
        }

        void load();

        return () => {
            ignoreResult = true;
        };
    }, [attempt]);

    function retry() {
        setState({ status: 'loading' });
        setAttempt((value) => value + 1);
    }

    async function handleSave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (state.status !== 'ready' || isSaving) {
            return;
        }

        const tournamentId = Number(selectedId);

        if (
            tournamentId === state.active.tournamentId ||
            !state.options.some((option) => option.id === tournamentId)
        ) {
            return;
        }

        setIsSaving(true);
        setSaveError('');
        setSaved(false);

        try {
            const active = await activeTournamentApi.setActive(tournamentId);
            setState({ ...state, active });
            setSaved(true);
        } catch (error: unknown) {
            setSaveError(getApiErrorMessage(error));
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <Card padding="large" className="page">
            <h2>Active tournament</h2>

            {state.status === 'loading' && (
                <LoadingSpinner message="Loading tournaments…" />
            )}

            {state.status === 'error' && (
                <ErrorMessage message={state.message} onRetry={retry} />
            )}

            {state.status === 'ready' && (
                <>
                    <p>
                        {state.active.tournamentName ? (
                            <>
                                Active for everyone{' '}
                                <strong>{state.active.tournamentName}</strong>
                            </>
                        ) : (
                            'Choose a tournament to make it active for everyone.'
                        )}
                    </p>

                    {state.options.length === 0 ? (
                        <p>Create a tournament first.</p>
                    ) : (
                        <form className="page" onSubmit={handleSave}>
                            <label htmlFor="active-tournament">Tournament</label>
                            <select
                                id="active-tournament"
                                value={selectedId}
                                disabled={isSaving}
                                onChange={(event) => {
                                    setSelectedId(event.target.value);
                                    setSaveError('');
                                    setSaved(false);
                                }}
                            >
                                <option value="" disabled>
                                    Choose a tournament
                                </option>
                                {state.options.map((option) => (
                                    <option key={option.id} value={option.id}>
                                        {option.name}
                                    </option>
                                ))}
                            </select>

                            {saveError && <ErrorMessage message={saveError} />}
                            {saved && <p role="status">Active tournament saved.</p>}

                            <Button
                                type="submit"
                                disabled={
                                    isSaving ||
                                    !selectedId ||
                                    Number(selectedId) === state.active.tournamentId
                                }
                            >
                                {isSaving ? 'Saving…' : 'Set active tournament'}
                            </Button>
                        </form>
                    )}
                </>
            )}
        </Card>
    );
}

export default function AdminPage() {
    const { user } = useAuth();
    const [listVersion, setListVersion] = useState(0);

    function handleTournamentCreated() {
        setListVersion((version) => version + 1);
    }

    return (
        <section className="page" aria-labelledby="admin-heading">
            <h1 id="admin-heading">Administration</h1>

            <ActiveTournamentCard key={listVersion} />

            <CreateTournamentForm onCreated={handleTournamentCreated} />

            {user && <MyTournaments key={`${user.id}:${listVersion}`} />}
        </section>
    );
}