import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { playerApi } from '../api/playerApi';
import { predictionApi } from '../api/predictionApi';
import { tournamentApi } from '../api/tournamentApi';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import TournamentStatsDashboard from '../components/TournamentStatsDashboard';
import useAuth from '../hooks/useAuth';
import useJoinedActiveTournament from '../hooks/useJoinedActiveTournament';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import type { TournamentParticipantResponse } from '../types/tournament';
import {
    calculatePlayerStats,
    getPeriodRange,
    getStatsPeriod,
} from '../utils/tournamentStats';
import type { StatsPeriod } from '../utils/tournamentStats';
import '../styles/fixtures.css';
import '../styles/leaderboards.css';

interface PeriodData {
    matches: TournamentMatch[];
    picksByPlayer: Map<number, PredictionResponse[]>;
}

type LoadState<T> =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: T };

const avatarColors = ['#4359a6', '#803d79', '#28644f', '#8a492d', '#3d617f', '#734631'];

const tablePeriods = [
    { value: 'day', label: 'Today' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
    { value: 'total', label: 'Total' },
] as const;

async function loadPeriodData(
    tournamentId: number,
    participants: TournamentParticipantResponse[],
    viewerId: number,
    signal: AbortSignal
): Promise<PeriodData> {
    async function loadPicks() {
        const picksByPlayer = new Map<number, PredictionResponse[]>();

        for (let start = 0; start < participants.length; start += 4) {
            signal.throwIfAborted();

            const batch = participants.slice(start, start + 4);
            const responses = await Promise.all(
                batch.map((player) =>
                    player.userId === viewerId
                        ? predictionApi.getMyPredictions(tournamentId)
                        : playerApi.getPredictions(tournamentId, player.userId)
                )
            );

            batch.forEach((player, index) => {
                picksByPlayer.set(player.userId, responses[index]);
            });
        }

        return picksByPlayer;
    }

    const [matches, picksByPlayer] = await Promise.all([
        predictionApi.getTournamentMatches(tournamentId),
        loadPicks(),
    ]);

    return { matches, picksByPlayer };
}

function TournamentLeaderboard({
    tournamentId,
    tournamentName,
    viewerId,
}: {
    tournamentId: number;
    tournamentName: string;
    viewerId: number;
}) {
    const [searchParams, setSearchParams] = useSearchParams();
    const [participants, setParticipants] =
        useState<LoadState<TournamentParticipantResponse[]>>({ status: 'loading' });
    const [periodData, setPeriodData] =
        useState<LoadState<PeriodData>>({ status: 'loading' });
    const [participantsAttempt, setParticipantsAttempt] = useState(0);
    const [periodAttempt, setPeriodAttempt] = useState(0);

    const linkedTournament = searchParams.get('tournament');
    const isActiveLink =
        linkedTournament === null || linkedTournament === String(tournamentId);

    const period = isActiveLink ? getStatsPeriod(searchParams.get('period')) : 'total';
    const linkedPlayer = isActiveLink ? searchParams.get('player') : null;
    const tablePeriod = period === 'year' ? 'total' : period;
    const isFiltered = tablePeriod !== 'total';

    const players = participants.status === 'ready' ? participants.data : undefined;
    const shouldLoadPeriod = linkedPlayer === null && isFiltered;

    useEffect(() => {
        let ignore = false;

        tournamentApi.getParticipants(tournamentId).then(
            (data) => {
                if (!ignore) {
                    setParticipants({ status: 'ready', data });
                }
            },
            (error: unknown) => {
                if (!ignore) {
                    setParticipants({ status: 'error', message: getApiErrorMessage(error) });
                }
            }
        );

        return () => {
            ignore = true;
        };
    }, [tournamentId, participantsAttempt]);

    useEffect(() => {
        if (!shouldLoadPeriod || !players || periodData.status !== 'loading') {
            return;
        }

        const controller = new AbortController();

        loadPeriodData(tournamentId, players, viewerId, controller.signal).then(
            (data) => {
                if (!controller.signal.aborted) {
                    setPeriodData({ status: 'ready', data });
                }
            },
            (error: unknown) => {
                if (!controller.signal.aborted) {
                    setPeriodData({ status: 'error', message: getApiErrorMessage(error) });
                }
            }
        );

        return () => controller.abort();
    }, [
        shouldLoadPeriod,
        players,
        tournamentId,
        viewerId,
        periodAttempt,
        periodData.status,
    ]);

    function standingsUrl(nextPeriod: StatsPeriod) {
        return `/leaderboards?tournament=${tournamentId}&period=${nextPeriod}`;
    }

    function selectPeriod(next: StatsPeriod, player?: string) {
        const params = {
            tournament: String(tournamentId),
            period: next,
        };

        setSearchParams(player ? { ...params, player } : params);
    }

    if (participants.status === 'loading') {
        return <LoadingSpinner message="Loading standings…" />;
    }

    if (participants.status === 'error') {
        return (
            <ErrorMessage
                message={participants.message}
                onRetry={() => {
                    setParticipants({ status: 'loading' });
                    setParticipantsAttempt((value) => value + 1);
                }}
            />
        );
    }

    if (!players) {
        return null;
    }

    if (linkedPlayer !== null) {
        const player = players.find((item) => String(item.userId) === linkedPlayer);

        return (
            <div className="page">
                <Link to={standingsUrl(tablePeriod)}>← Back to standings</Link>

                {player ? (
                    <TournamentStatsDashboard
                        key={`${tournamentId}:${player.userId}`}
                        tournamentId={tournamentId}
                        tournamentName={tournamentName}
                        viewerId={viewerId}
                        subjectId={player.userId}
                        subjectName={player.userName}
                        participants={players}
                        period={period}
                        onPeriodChange={(next: StatsPeriod) => selectPeriod(next, linkedPlayer)}
                    />
                ) : (
                    <ErrorMessage message="This player isn’t in the active tournament." />
                )}
            </div>
        );
    }

    const data = isFiltered && periodData.status === 'ready' ? periodData.data : undefined;
    const now = Date.now();

    const scores = players.map((player) => {
        const stats = data
            ? calculatePlayerStats(
                  data.matches,
                  data.picksByPlayer.get(player.userId) ?? [],
                  tablePeriod,
                  now
              )
            : undefined;

        return {
            player,
            points: stats?.points ?? player.totalPoints,
            exact: stats?.exact,
        };
    }).sort(
        (first, second) =>
            second.points - first.points ||
            first.player.userName.localeCompare(second.player.userName)
    );

    let rank = 0;
    let previousPoints: number | undefined;

    const rows = scores.map((score, index) => {
        if (score.points !== previousPoints) {
            rank = index + 1;
            previousPoints = score.points;
        }

        return { ...score, rank };
    });

    return (
        <section className="fixtures-page" aria-labelledby="leaderboards-heading">
            <h1 id="leaderboards-heading">Standings</h1>
            <p className="matches-tournament-name">{tournamentName}</p>

            <div className="tournament-periods" role="group" aria-label="Standings period">
                {tablePeriods.map((option) => (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={tablePeriod === option.value}
                        onClick={() => selectPeriod(option.value)}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            <p className="tournament-period-label">{getPeriodRange(tablePeriod).label}</p>

            {isFiltered && periodData.status === 'loading' && (
                <LoadingSpinner message="Calculating period standings…" />
            )}

            {isFiltered && periodData.status === 'error' && (
                <ErrorMessage
                    message={periodData.message}
                    onRetry={() => {
                        setPeriodData({ status: 'loading' });
                        setPeriodAttempt((value) => value + 1);
                    }}
                />
            )}

            {(!isFiltered || data) && (
                rows.length === 0 ? <p>No participants yet.</p> : (
                    <Card>
                        <table className="leaderboard-table" aria-label="Tournament standings">
                            <thead>
                                <tr>
                                    <th scope="col" aria-label="Rank">#</th>
                                    <th scope="col">Player</th>
                                    {isFiltered && <th scope="col">Exact picks</th>}
                                    <th scope="col">Points</th>
                                </tr>
                            </thead>

                            <tbody>
                                {rows.map(({ player, points, exact, rank: position }) => {
                                    const isViewer = player.userId === viewerId;
                                    const initial = Array.from(player.userName.trim())[0]?.toLocaleUpperCase() ?? '?';
                                    const backgroundColor = avatarColors[player.userId % avatarColors.length];

                                    return (
                                        <tr
                                            key={player.userId}
                                            className={isViewer ? 'leaderboard-current-user' : undefined}
                                        >
                                            <td>{position}</td>
                                            <th scope="row">
                                                <Link to={`${standingsUrl(tablePeriod)}&player=${player.userId}`}>
                                                    <span
                                                        className="leaderboard-avatar"
                                                        style={{ backgroundColor }}
                                                        aria-hidden="true"
                                                    >
                                                        {initial}
                                                    </span>
                                                    <span className="leaderboard-player-name">
                                                        {player.userName}
                                                    </span>
                                                </Link>
                                            </th>
                                            {isFiltered && <td>{exact}</td>}
                                            <td>{points}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </Card>
                )
            )}
        </section>
    );
}

export default function LeaderBoardsPage() {
    const { user } = useAuth();
    const { state, retry, activeTournament } = useJoinedActiveTournament();

    if (!user) {
        return null;
    }

    if (state.status === 'loading') {
        return <LoadingSpinner message="Loading the active tournament…" />;
    }

    if (state.status === 'error') {
        return <ErrorMessage message={state.message} onRetry={retry} />;
    }

    if (!activeTournament) {
        return (
            <Card padding="large" className="page">
                <h1>Standings</h1>
                {state.status === 'no-tournament' ? (
                    <p>No active tournament has been selected.</p>
                ) : (
                    <Link to="/settings">Enter an invitation code in Settings</Link>
                )}
            </Card>
        );
    }

    return (
        <TournamentLeaderboard
            key={`${activeTournament.id}:${user.id}`}
            tournamentId={activeTournament.id}
            tournamentName={activeTournament.name}
            viewerId={user.id}
        />
    );
}