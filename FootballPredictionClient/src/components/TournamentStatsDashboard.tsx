import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

import { getApiErrorMessage } from '../api/apiError';
import { playerApi } from '../api/playerApi';
import { predictionApi } from '../api/predictionApi';
import { tournamentApi } from '../api/tournamentApi';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import type { TournamentParticipantResponse } from '../types/tournament';
import {
    calculatePlayerStats,
    getPeriodRange,
    periodLabels,
} from '../utils/tournamentStats';
import type { PlayerStats, StatsPeriod, StatsPick } from '../utils/tournamentStats';
import Card from './Card';
import ComparisonPlayerPicker from './ComparisonPlayerPicker';
import ErrorMessage from './ErrorMessage';
import LoadingSpinner from './LoadingSpinner';
import PointsCalendar from './PointsCalendar';
import TournamentForm from './TournamentForm';
import '../styles/home-result-rows.css';
import '../styles/tournament-stats.css';

interface DashboardProps {
    tournamentId: number;
    tournamentName?: string;
    viewerId: number;
    subjectId: number;
    subjectName: string;
    period: StatsPeriod;
    onPeriodChange: (period: StatsPeriod) => void;
    participants?: TournamentParticipantResponse[];
}

interface DashboardData {
    matches: TournamentMatch[];
    predictions: PredictionResponse[];
    players: TournamentParticipantResponse[];
}

type LoadState<T> =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: T };

const periods: StatsPeriod[] = ['day', 'week', 'month', 'year', 'total'];

function loadPlayerPicks(tournamentId: number, playerId: number, viewerId: number) {
    return playerId === viewerId
        ? predictionApi.getMyPredictions(tournamentId)
        : playerApi.getPredictions(tournamentId, playerId);
}

function AccuracyRing({
    title,
    count,
    total,
}: {
    title: string;
    count: number;
    total: number;
}) {
    const value = total > 0 ? Math.round(count / total * 100) : null;

    return (
        <Card className="tournament-stats-card tournament-accuracy">
            <h2>{title}</h2>

            <div className="tournament-accuracy-visual">
                <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle className="tournament-ring-track" cx="50" cy="50" r="43" />
                    {value !== null && value > 0 && (
                        <circle
                            key={value}
                            className="tournament-ring-progress"
                            cx="50"
                            cy="50"
                            r="43"
                            pathLength="100"
                            strokeDasharray="100"
                            style={{ '--ring-offset': 100 - value } as CSSProperties}
                        />
                    )}
                </svg>

                <strong>{value === null ? '—' : `${value}%`}</strong>
            </div>

            <p>{total > 0 ? `${count} of ${total} scored picks` : 'No scored picks yet'}</p>
        </Card>
    );
}

function getPointsTone(points: number | null) {
    if (points === null || points === 0) return 'neutral';
    if (points === 1) return 'red';
    if (points === 2) return 'yellow';
    if (points < 5) return 'green';
    return 'teal';
}

function predictionScore(prediction: PredictionResponse | undefined) {
    return prediction
        ? `${prediction.predictedHomeGoals}–${prediction.predictedAwayGoals}`
        : 'No pick';
}

function pointsLabel(prediction: PredictionResponse | undefined) {
    if (!prediction) {
        return '—';
    }

    if (prediction.pointsAwarded === null) {
        return 'Pending';
    }

    const points = prediction.pointsAwarded;
    return `${points} ${points === 1 ? 'pt' : 'pts'}`;
}

function MatchTeams({ match }: { match: TournamentMatch }) {
    const home = match.homeTeamScore;
    const away = match.awayTeamScore;
    const hasFinalScore = match.status === 'Finished' && home !== null && away !== null;

    const teams = [
        {
            id: match.homeTeamId,
            name: match.homeTeamName,
            crest: match.homeTeamLogoUrl,
            score: home,
            lost: hasFinalScore && home < away,
        },
        {
            id: match.awayTeamId,
            name: match.awayTeamName,
            crest: match.awayTeamLogoUrl,
            score: away,
            lost: hasFinalScore && away < home,
        },
    ];

    return (
        <div
            className="home-result-teams"
            role="group"
            aria-label={hasFinalScore ? 'Final score' : 'Teams'}
        >
            {teams.map((team) => (
                <div
                    key={team.id}
                    className={
                        team.lost
                            ? 'home-result-team home-result-team--lost'
                            : 'home-result-team'
                    }
                >
                    <span className="home-result-crest">
                        {team.crest && (
                            <img src={team.crest} alt="" width={24} height={24} loading="lazy" />
                        )}
                    </span>
                    <span className="home-result-team-name">{team.name}</span>
                    <strong className="home-result-team-score">
                        {hasFinalScore ? team.score : '—'}
                    </strong>
                </div>
            ))}
        </div>
    );
}

function PredictionResult({ pick, pickLabel }: { pick: StatsPick; pickLabel: string }) {
    const { match, prediction } = pick;
    const finished = match.status === 'Finished';
    const points = finished ? prediction.pointsAwarded : null;

    return (
        <article className="home-result-row" data-points-tone={getPointsTone(points)}>
            <div className="home-result-body">
                <MatchTeams match={match} />
                <div className="home-result-pick">
                    <span>{pickLabel}</span>
                    <strong className="home-results-score">{predictionScore(prediction)}</strong>
                </div>
            </div>

            <div className="home-result-points-rail">
                {points !== null ? (
                    <>
                        <strong>+{points}</strong>
                        <span>{points === 1 ? 'point' : 'points'}</span>
                    </>
                ) : (
                    <span>{finished ? 'Points pending' : match.status}</span>
                )}
            </div>
        </article>
    );
}

function ComparedPick({
    name,
    prediction,
    better,
}: {
    name: string;
    prediction: PredictionResponse | undefined;
    better: boolean;
}) {
    return (
        <div
            className="home-result-pick stats-compared-pick"
            data-better={better ? 'true' : undefined}
            data-points-tone={getPointsTone(prediction?.pointsAwarded ?? null)}
        >
            <span className="stats-compared-name">
                {name}
                {better && <small>Better pick</small>}
            </span>
            <strong>{predictionScore(prediction)}</strong>
            <span>{pointsLabel(prediction)}</span>
        </div>
    );
}

function PredictionComparison({
    tournamentId,
    viewerId,
    opponent,
    subjectName,
    subjectPicks,
    matches,
    period,
    now,
}: {
    tournamentId: number;
    viewerId: number;
    opponent: TournamentParticipantResponse;
    subjectName: string;
    subjectPicks: StatsPick[];
    matches: TournamentMatch[];
    period: StatsPeriod;
    now: number;
}) {
    const { userId: opponentId, userName: opponentName } = opponent;
    const [state, setState] = useState<LoadState<PredictionResponse[]>>({
        status: 'loading',
    });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let ignore = false;

        loadPlayerPicks(tournamentId, opponentId, viewerId).then(
            (data) => {
                if (!ignore) {
                    setState({ status: 'ready', data });
                }
            },
            (error: unknown) => {
                if (!ignore) {
                    setState({ status: 'error', message: getApiErrorMessage(error) });
                }
            }
        );

        return () => {
            ignore = true;
        };
    }, [tournamentId, opponentId, viewerId, attempt]);

    if (state.status === 'loading') {
        return <LoadingSpinner message="Loading predictions to compare…" />;
    }

    if (state.status === 'error') {
        return (
            <ErrorMessage
                message={state.message}
                onRetry={() => {
                    setState({ status: 'loading' });
                    setAttempt((value) => value + 1);
                }}
            />
        );
    }

    const opponentPicks = calculatePlayerStats(matches, state.data, period, now).picks;
    const firstByMatch = new Map(
        subjectPicks.map(({ match, prediction }) => [match.id, prediction])
    );
    const secondByMatch = new Map(
        opponentPicks.map(({ match, prediction }) => [match.id, prediction])
    );

    const finished = matches
        .filter((match) =>
            match.status === 'Finished' &&
            match.homeTeamScore !== null &&
            match.awayTeamScore !== null &&
            (firstByMatch.has(match.id) || secondByMatch.has(match.id))
        )
        .sort(
            (first, second) =>
                Date.parse(second.matchDate) - Date.parse(first.matchDate)
        );

    if (finished.length === 0) {
        return <p>No finished matches with either player’s picks in this period.</p>;
    }

    return (
        <ul className="home-results-list">
            {finished.map((match) => {
                const first = firstByMatch.get(match.id);
                const second = secondByMatch.get(match.id);

                // A missing pick earned zero. A submitted pick can still be pending.
                const firstPoints = first ? first.pointsAwarded : 0;
                const secondPoints = second ? second.pointsAwarded : 0;
                const bothResolved = firstPoints !== null && secondPoints !== null;

                return (
                    <li key={match.id}>
                        <article className="home-result-row stats-comparison-result">
                            <div className="home-result-body">
                                <MatchTeams match={match} />

                                <ComparedPick
                                    name={subjectName}
                                    prediction={first}
                                    better={bothResolved && firstPoints > secondPoints}
                                />
                                <ComparedPick
                                    name={opponentId === viewerId ? 'You' : opponentName}
                                    prediction={second}
                                    better={bothResolved && secondPoints > firstPoints}
                                />
                            </div>
                        </article>
                    </li>
                );
            })}
        </ul>
    );
}

function PredictionsSection({
    stats,
    matches,
    players,
    tournamentId,
    viewerId,
    subjectId,
    subjectName,
    period,
    now,
}: {
    stats: PlayerStats;
    matches: TournamentMatch[];
    players: TournamentParticipantResponse[];
    tournamentId: number;
    viewerId: number;
    subjectId: number;
    subjectName: string;
    period: StatsPeriod;
    now: number;
}) {
    const [view, setView] = useState<'picks' | 'compare'>('picks');
    const [opponentId, setOpponentId] = useState<number | null>(
        subjectId === viewerId ? null : viewerId
    );

    const viewingSelf = viewerId === subjectId;
    const opponents = players.filter((player) => player.userId !== subjectId);
    const opponent = opponents.find((player) => player.userId === opponentId);
    const pickLabel = viewingSelf ? 'Your pick' : `${subjectName}’s pick`;

    return (
        <Card className="tournament-stats-card">
            <h2>Predictions</h2>

            <div className="tournament-periods" role="group" aria-label="Predictions view">
                <button
                    type="button"
                    aria-pressed={view === 'picks'}
                    onClick={() => setView('picks')}
                >
                    {viewingSelf ? 'My predictions' : `${subjectName}’s predictions`}
                </button>

                <button
                    type="button"
                    aria-pressed={view === 'compare'}
                    onClick={() => setView('compare')}
                >
                    Compare predictions
                </button>
            </div>

            {view === 'picks' && (
                stats.picks.length === 0 ? (
                    <p>No saved predictions in this period.</p>
                ) : (
                    <ul className="home-results-list">
                        {stats.picks.map((pick) => (
                            <li key={pick.match.id}>
                                <PredictionResult pick={pick} pickLabel={pickLabel} />
                            </li>
                        ))}
                    </ul>
                )
            )}

            {view === 'compare' && (
                <>
                    {opponents.length > 0 ? (
                        <ComparisonPlayerPicker
                            players={opponents}
                            viewerId={viewerId}
                            selectedIds={opponentId === null ? [] : [opponentId]}
                            onChange={(ids) => setOpponentId(ids[0] ?? null)}
                        />
                    ) : (
                        <p>No other players have joined this tournament yet.</p>
                    )}

                    {opponent && (
                        <PredictionComparison
                            key={`${tournamentId}:${opponent.userId}`}
                            tournamentId={tournamentId}
                            viewerId={viewerId}
                            opponent={opponent}
                            subjectName={viewingSelf ? 'You' : subjectName}
                            subjectPicks={stats.picks}
                            matches={matches}
                            period={period}
                            now={now}
                        />
                    )}
                </>
            )}
        </Card>
    );
}

function DashboardContent({
    data,
    props,
}: {
    data: DashboardData;
    props: DashboardProps;
}) {
    const { tournamentId, viewerId, subjectId, subjectName, period } = props;

    const now = Date.now();
    const stats = calculatePlayerStats(data.matches, data.predictions, period, now);

    return (
        <>
            <div className="tournament-stats-summary">
                <Card className="tournament-stats-card tournament-points-card">
                    <h2>Points earned</h2>
                    <strong>{stats.points}</strong>
                    <p>{stats.scored} scored · {stats.pending} pending</p>
                </Card>

                <AccuracyRing
                    title="Outcome accuracy"
                    count={stats.exact + stats.outcomeOnly}
                    total={stats.scored}
                />
                <AccuracyRing
                    title="Exact-score rate"
                    count={stats.exact}
                    total={stats.scored}
                />
            </div>

            <PointsCalendar matches={data.matches} predictions={data.predictions} now={now} />

            <TournamentForm
                tournamentId={tournamentId}
                viewerId={viewerId}
                subjectId={subjectId}
                subjectName={subjectName}
                players={data.players}
                matches={data.matches}
                stats={stats}
                period={period}
                now={now}
            />

            <Card className="tournament-stats-card">
                <h2>Best pick</h2>

                {stats.bestPick ? (
                    <PredictionResult
                        pick={stats.bestPick}
                        pickLabel={subjectId === viewerId ? 'Your pick' : `${subjectName}’s pick`}
                    />
                ) : (
                    <p>No scored picks in this period yet.</p>
                )}
            </Card>

            <PredictionsSection
                stats={stats}
                matches={data.matches}
                players={data.players}
                tournamentId={tournamentId}
                viewerId={viewerId}
                subjectId={subjectId}
                subjectName={subjectName}
                period={period}
                now={now}
            />
        </>
    );
}

export default function TournamentStatsDashboard(props: DashboardProps) {
    const { tournamentId, subjectId, viewerId, subjectName, period, participants } = props;
    const [state, setState] = useState<LoadState<DashboardData>>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let ignore = false;

        Promise.all([
            predictionApi.getTournamentMatches(tournamentId),
            loadPlayerPicks(tournamentId, subjectId, viewerId),
            participants ?? tournamentApi.getParticipants(tournamentId),
        ]).then(
            ([matches, predictions, players]) => {
                if (!ignore) {
                    setState({ status: 'ready', data: { matches, predictions, players } });
                }
            },
            (error: unknown) => {
                if (!ignore) {
                    setState({ status: 'error', message: getApiErrorMessage(error) });
                }
            }
        );

        return () => {
            ignore = true;
        };
    }, [tournamentId, subjectId, viewerId, participants, attempt]);

    return (
        <div className="tournament-stats-dashboard">
            <header>
                <h1>{subjectId === viewerId ? 'My stats' : subjectName}</h1>
                {props.tournamentName && <p>{props.tournamentName}</p>}
            </header>

            <div className="tournament-periods" role="group" aria-label="Statistics period">
                {periods.map((option) => (
                    <button
                        key={option}
                        type="button"
                        aria-pressed={option === period}
                        onClick={() => props.onPeriodChange(option)}
                    >
                        {periodLabels[option]}
                    </button>
                ))}
            </div>

            <p className="tournament-period-label">{getPeriodRange(period).label}</p>

            {state.status === 'loading' && <LoadingSpinner message="Loading player stats…" />}

            {state.status === 'error' && (
                <ErrorMessage
                    message={state.message}
                    onRetry={() => {
                        setState({ status: 'loading' });
                        setAttempt((value) => value + 1);
                    }}
                />
            )}

            {state.status === 'ready' && (
                <DashboardContent
                    key={`${tournamentId}:${subjectId}`}
                    data={state.data}
                    props={props}
                />
            )}
        </div>
    );
}