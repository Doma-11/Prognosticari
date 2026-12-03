import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { playerApi } from '../api/playerApi';
import { predictionApi } from '../api/predictionApi';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import type { TournamentParticipantResponse } from '../types/tournament';
import Card from './Card';
import ErrorMessage from './ErrorMessage';
import LoadingSpinner from './LoadingSpinner';

interface PlayerProfileProps {
    tournamentId: number;
    player: TournamentParticipantResponse;
    rank: number;
    playerCount: number;
}

interface PickRow {
    prediction: PredictionResponse;
    match: TournamentMatch | undefined;
}

type ProfileState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; rows: PickRow[] };

const weekFormatter = new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
});

function weekStart(kickoff: string) {
    const monday = new Date(kickoff);
    const daysSinceMonday = (monday.getDay() + 6) % 7;

    monday.setDate(monday.getDate() - daysSinceMonday);
    monday.setHours(0, 0, 0, 0);

    return monday.getTime();
}

function weekLabel(start: number) {
    const sunday = new Date(start);
    sunday.setDate(sunday.getDate() + 6);

    return weekFormatter.formatRange(new Date(start), sunday);
}

function finalScore(match: TournamentMatch | undefined) {
    if (
        match?.status !== 'Finished' ||
        match.homeTeamScore === null ||
        match.awayTeamScore === null
    ) {
        return null;
    }

    return { home: match.homeTeamScore, away: match.awayTeamScore };
}

function PickList({ rows }: { rows: PickRow[] }) {
    return (
        <ul>
            {rows.map(({ prediction, match }) => {
                const result = finalScore(match);

                return (
                    <li key={prediction.id}>
                        <strong>
                            {match
                                ? `${match.homeTeamName} vs ${match.awayTeamName}`
                                : `Match #${prediction.matchId}`}
                        </strong>
                        <p>
                            Pick: {prediction.predictedHomeGoals}–{prediction.predictedAwayGoals}
                            {result && ` · Final: ${result.home}–${result.away}`}
                            {prediction.pointsAwarded !== null
                                ? ` · ${prediction.pointsAwarded} pts`
                                : result && ' · Points pending'}
                        </p>
                        {match && !result && <p>{match.status}</p>}
                    </li>
                );
            })}
        </ul>
    );
}

function ProfilePredictions({ rows }: { rows: PickRow[] }) {
    const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
    const picksByWeek = new Map<number, PickRow[]>();
    const picksWithoutFixture: PickRow[] = [];

    let scoredPicks = 0;
    let correctOutcomes = 0;
    let exactScores = 0;
    let latestScoredWeek: number | undefined;

    for (const row of rows) {
        const { prediction, match } = row;

        if (!match) {
            picksWithoutFixture.push(row);
            continue;
        }

        const week = weekStart(match.matchDate);
        const weekRows = picksByWeek.get(week);

        if (weekRows) {
            weekRows.push(row);
        } else {
            picksByWeek.set(week, [row]);
        }

        const result = finalScore(match);

        if (!result || prediction.pointsAwarded === null) {
            continue;
        }

        scoredPicks++;
        latestScoredWeek = Math.max(latestScoredWeek ?? week, week);

        const predictedOutcome = Math.sign(
            prediction.predictedHomeGoals - prediction.predictedAwayGoals
        );
        const actualOutcome = Math.sign(result.home - result.away);

        if (predictedOutcome === actualOutcome) {
            correctOutcomes++;
        }

        if (
            prediction.predictedHomeGoals === result.home &&
            prediction.predictedAwayGoals === result.away
        ) {
            exactScores++;
        }
    }

    const weeks = [...picksByWeek.keys()].sort((first, second) => second - first);
    const week = selectedWeek ?? latestScoredWeek ?? weeks[0];
    const visiblePicks = week === undefined ? [] : picksByWeek.get(week) ?? [];

    return (
        <>
            <Card padding="large">
                <h2>Prediction stats</h2>

                {scoredPicks === 0 ? (
                    <p>No scored picks with a final result yet.</p>
                ) : (
                    <dl>
                        <dt>Correct outcomes</dt>
                        <dd>{correctOutcomes} of {scoredPicks} scored picks</dd>
                        <dt>Exact scores</dt>
                        <dd>{exactScores} of {scoredPicks} scored picks</dd>
                        <dt>Outcome accuracy</dt>
                        <dd>{Math.round(correctOutcomes / scoredPicks * 100)}%</dd>
                    </dl>
                )}
            </Card>

            <Card padding="large">
                <h2>Predictions</h2>

                {rows.length === 0 && <p>This player hasn’t made any picks yet.</p>}

                {week !== undefined && (
                    <>
                        <div className="fixtures-tournament-picker">
                            <label htmlFor="player-prediction-week">Fixture week</label>

                            <select
                                id="player-prediction-week"
                                value={week}
                                onChange={(event) =>
                                    setSelectedWeek(Number(event.target.value))
                                }
                            >
                                {weeks.map((start) => (
                                    <option key={start} value={start}>
                                        {weekLabel(start)}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <PickList rows={visiblePicks} />
                    </>
                )}

                {picksWithoutFixture.length > 0 && (
                    <>
                        <h3>Picks without current fixture details</h3>
                        <PickList rows={picksWithoutFixture} />
                    </>
                )}
            </Card>
        </>
    );
}

export default function PlayerProfile({
    tournamentId,
    player,
    rank,
    playerCount,
}: PlayerProfileProps) {
    const [state, setState] = useState<ProfileState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let ignore = false;

        async function loadProfile() {
            try {
                const [predictions, matches] = await Promise.all([
                    playerApi.getPredictions(tournamentId, player.userId),
                    predictionApi.getTournamentMatches(tournamentId),
                ]);

                const matchesById = new Map(matches.map((match) => [match.id, match]));

                if (!ignore) {
                    setState({
                        status: 'ready',
                        rows: predictions.map((prediction) => ({
                            prediction,
                            match: matchesById.get(prediction.matchId),
                        })),
                    });
                }
            } catch (error: unknown) {
                if (!ignore) {
                    setState({ status: 'error', message: getApiErrorMessage(error) });
                }
            }
        }

        void loadProfile();

        return () => {
            ignore = true;
        };
    }, [tournamentId, player.userId, attempt]);

    return (
        <div className="fixtures-list">
            <Link to={`/leaderboards?tournament=${tournamentId}`}>
                ← Back to standings
            </Link>

            <Card padding="large">
                <h2>{player.userName}</h2>
                <p>Rank {rank} of {playerCount} · {player.totalPoints} pts</p>
            </Card>

            {state.status === 'loading' && (
                <LoadingSpinner message="Loading player predictions…" />
            )}

            {state.status === 'error' && (
                <ErrorMessage
                    message={state.message}
                    onRetry={() => {
                        setState({ status: 'loading' });
                        setAttempt((value) => value + 1);
                    }}
                />
            )}

            {state.status === 'ready' && <ProfilePredictions rows={state.rows} />}
        </div>
    );
}