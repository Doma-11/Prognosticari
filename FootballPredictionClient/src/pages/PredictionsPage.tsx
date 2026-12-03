import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { predictionApi } from '../api/predictionApi';
import { tournamentApi } from '../api/tournamentApi';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import type { TournamentResponse } from '../types/tournament';
import '../styles/fixtures.css';

type LoadState<T> =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'loaded'; data: T };

interface TournamentPredictionsData {
    predictions: PredictionResponse[];
    matches: TournamentMatch[];
}

function PredictionCard({
    prediction,
    match,
}: {
    prediction: PredictionResponse;
    match: TournamentMatch | undefined;
}) {
    const finalScore =
        match?.status === 'Finished' &&
        match.homeTeamScore !== null &&
        match.awayTeamScore !== null
            ? `${match.homeTeamScore} – ${match.awayTeamScore}`
            : null;

    return (
        <Card>
            <h2>
                {match
                    ? `${match.homeTeamName} vs ${match.awayTeamName}`
                    : `Match #${prediction.matchId}`}
            </h2>

            <p>
                Your prediction{' '}
                <strong>
                    {prediction.predictedHomeGoals} – {prediction.predictedAwayGoals}
                </strong>
            </p>

            {finalScore !== null ? (
                <p>
                    Final score <strong>{finalScore}</strong>
                </p>
            ) : (
                <p>{match ? `Match status: ${match.status}` : 'Match details unavailable'}</p>
            )}

            <p>
                {prediction.pointsAwarded === null
                    ? 'No points awarded yet'
                    : `Points awarded: ${prediction.pointsAwarded}`}
            </p>
        </Card>
    );
}

function TournamentPredictions({ tournamentId }: { tournamentId: number }) {
    const [state, setState] = useState<LoadState<TournamentPredictionsData>>({
        status: 'loading',
    });
    const [loadAttempt, setLoadAttempt] = useState(0);

    useEffect(() => {
        let ignoreResult = false;

        async function loadPredictions() {
            try {
                const [predictions, matches] = await Promise.all([
                    predictionApi.getMyPredictions(tournamentId),
                    predictionApi.getTournamentMatches(tournamentId),
                ]);

                if (!ignoreResult) {
                    setState({
                        status: 'loaded',
                        data: { predictions, matches },
                    });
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

        void loadPredictions();

        return () => {
            ignoreResult = true;
        };
    }, [tournamentId, loadAttempt]);

    function retry() {
        setState({ status: 'loading' });
        setLoadAttempt((attempt) => attempt + 1);
    }

    if (state.status === 'loading') {
        return <LoadingSpinner message="Loading your predictions…" />;
    }

    if (state.status === 'error') {
        return <ErrorMessage message={state.message} onRetry={retry} />;
    }

    const { predictions, matches } = state.data;

    if (predictions.length === 0) {
        return <p>You haven’t made any predictions in this tournament yet.</p>;
    }

    const matchesById = new Map(matches.map((match) => [match.id, match]));

    return (
        <div className="fixtures-list">
            {predictions.map((prediction) => (
                <PredictionCard
                    key={prediction.id}
                    prediction={prediction}
                    match={matchesById.get(prediction.matchId)}
                />
            ))}
        </div>
    );
}

export default function PredictionsPage() {
    const [state, setState] = useState<LoadState<TournamentResponse[]>>({
        status: 'loading',
    });
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [selectedTournamentId, setSelectedTournamentId] = useState<number | null>(
        null
    );

    useEffect(() => {
        let ignoreResult = false;

        async function loadTournaments() {
            try {
                const tournaments = await tournamentApi.getMyTournaments();

                if (!ignoreResult) {
                    setState({ status: 'loaded', data: tournaments });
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

        void loadTournaments();

        return () => {
            ignoreResult = true;
        };
    }, [loadAttempt]);

    function retry() {
        setState({ status: 'loading' });
        setLoadAttempt((attempt) => attempt + 1);
    }

    const tournaments = state.status === 'loaded' ? state.data : [];
    const selectedTournament =
        tournaments.find((tournament) => tournament.id === selectedTournamentId) ??
        tournaments[0];

    return (
        <section className="fixtures-page" aria-labelledby="predictions-heading">
            <h1 id="predictions-heading">My predictions</h1>

            {state.status === 'loading' && (
                <LoadingSpinner message="Loading your tournaments…" />
            )}

            {state.status === 'error' && (
                <ErrorMessage message={state.message} onRetry={retry} />
            )}

            {state.status === 'loaded' && tournaments.length === 0 && (
                <p>
                    Join a tournament to make predictions.{' '}
                    <Link to="/tournaments">Go to tournaments</Link>
                </p>
            )}

            {selectedTournament && (
                <>
                    <div className="fixtures-tournament-picker">
                        <label htmlFor="predictions-tournament">Tournament</label>
                        <select
                            id="predictions-tournament"
                            value={selectedTournament.id}
                            onChange={(event) =>
                                setSelectedTournamentId(Number(event.target.value))
                            }
                        >
                            {tournaments.map((tournament) => (
                                <option key={tournament.id} value={tournament.id}>
                                    {tournament.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <TournamentPredictions
                        key={selectedTournament.id}
                        tournamentId={selectedTournament.id}
                    />
                </>
            )}
        </section>
    );
}