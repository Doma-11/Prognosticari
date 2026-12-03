import { useEffect, useState } from 'react';
import { CalendarClock, CircleX, Clock, Lock, Pencil, Radio } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';

import { getApiErrorMessage } from '../api/apiError';
import { predictionApi } from '../api/predictionApi';
import Button from '../components/Button';
import Card from '../components/Card';
import ErrorMessage from '../components/ErrorMessage';
import FixturePrediction from '../components/FixturePrediction';
import LoadingSpinner from '../components/LoadingSpinner';
import useJoinedActiveTournament from '../hooks/useJoinedActiveTournament';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import '../styles/fixtures.css';
import '../styles/matches.css';
import '../styles/match-live.css';

interface TournamentMatchesData {
    matches: TournamentMatch[];
    predictions: PredictionResponse[];
}

type LoadState =
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'loaded'; data: TournamentMatchesData };

const dateFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
});

function isOpenForPicks(match: TournamentMatch, now: number) {
    return match.status === 'Scheduled' && Date.parse(match.matchDate) > now;
}

function getMatchStatus(status: string, isOpen: boolean) {
    switch (status) {
        case 'Scheduled':
            return isOpen
                ? { label: 'Scheduled', Icon: Clock }
                : { label: 'Locked', Icon: Lock };
        case 'Live':
            return { label: 'Live', Icon: Radio };
        case 'Finished':
            return { label: 'Full time', Icon: Lock };
        case 'Postponed':
            return { label: 'Postponed', Icon: CalendarClock };
        case 'Cancelled':
            return { label: 'Cancelled', Icon: CircleX };
        default:
            return { label: status, Icon: Lock };
    }
}

interface MatchCardProps {
    match: TournamentMatch;
    tournamentId: number;
    prediction: PredictionResponse | undefined;
    isOpen: boolean;
    isExpanded: boolean;
    onToggle: () => void;
    onSaved: (prediction: PredictionResponse) => void;
}

function MatchCard({
    match,
    tournamentId,
    prediction,
    isOpen,
    isExpanded,
    onToggle,
    onSaved,
}: MatchCardProps) {
    const isFinished = match.status === 'Finished';
    const hasScore =
        match.homeTeamScore !== null && match.awayTeamScore !== null;
    const kickoff = new Date(match.matchDate);
    const { label, Icon } = getMatchStatus(match.status, isOpen);
    const pick = prediction
        ? `${prediction.predictedHomeGoals}–${prediction.predictedAwayGoals}`
        : null;

    return (
        <Card
            id={`fixture-${match.id}`}
            className={`fixture-card matches-card${isFinished ? ' matches-card--finished' : ''}`}
            tabIndex={-1}
        >
            <div className="matches-card-status">
                <span
                    className="matches-status"
                    data-live={match.status === 'Live' ? 'true' : undefined}
                >
                    <Icon size={15} aria-hidden="true" />
                    {label}
                </span>
            </div>

            <div className="fixture-card-match matches-card-matchup">
                <div className="fixture-card-team">
                    {match.homeTeamLogoUrl && (
                        <img src={match.homeTeamLogoUrl} alt="" loading="lazy" />
                    )}
                    <span>{match.homeTeamName}</span>
                </div>

                <div className="matches-scoreboard">
                    <time dateTime={match.matchDate}>
                        <span>{dateFormatter.format(kickoff)}</span>
                        <span>{timeFormatter.format(kickoff)}</span>
                    </time>

                    <strong
                        className="fixture-card-score"
                        aria-label={
                            hasScore
                                ? `${isFinished ? 'Final score' : 'Score'} ${match.homeTeamScore}–${match.awayTeamScore}`
                                : undefined
                        }
                    >
                        {hasScore
                            ? `${match.homeTeamScore}–${match.awayTeamScore}`
                            : 'VS'}
                    </strong>
                </div>

                <div className="fixture-card-team">
                    {match.awayTeamLogoUrl && (
                        <img src={match.awayTeamLogoUrl} alt="" loading="lazy" />
                    )}
                    <span>{match.awayTeamName}</span>
                </div>
            </div>

            {isOpen ? (
                <>
                    <Button
                        type="button"
                        variant={pick ? 'secondary' : 'primary'}
                        className={pick ? 'matches-edit-pick' : ''}
                        aria-expanded={isExpanded}
                        onClick={onToggle}
                        fullWidth
                    >
                        {pick && <Pencil size={16} aria-hidden="true" />}
                        {isExpanded
                            ? 'Close prediction'
                            : pick
                                ? `Edit your pick · ${pick}`
                                : 'Make pick'}
                    </Button>

                    {isExpanded && (
                        <FixturePrediction
                            tournamentId={tournamentId}
                            match={match}
                            initialPrediction={prediction}
                            onSaved={onSaved}
                        />
                    )}
                </>
            ) : (
                <div className="matches-saved-result">
                    <span>
                        {pick ? (
                            <>Your pick <strong>{pick}</strong></>
                        ) : (
                            'No pick submitted'
                        )}
                    </span>

                    {isFinished && prediction && (
                        <span>
                            {prediction.pointsAwarded === null
                                ? 'Points pending'
                                : `${prediction.pointsAwarded} pts`}
                        </span>
                    )}
                </div>
            )}
        </Card>
    );
}

function MatchSchedule({
    tournamentId,
    data,
    requestedMatchId,
}: {
    tournamentId: number;
    data: TournamentMatchesData;
    requestedMatchId: number | null;
}) {
    const [predictions, setPredictions] = useState(data.predictions);
    const [expandedMatchId, setExpandedMatchId] = useState<number | null>(null);
    const [announcement, setAnnouncement] = useState('');

    const now = new Date();
    const nowTime = now.getTime();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const todayTime = today.getTime();
    const tomorrowTime = tomorrow.getTime();

    const todayMatches = data.matches
        .filter((match) => {
            const kickoff = Date.parse(match.matchDate);
            return kickoff >= todayTime && kickoff < tomorrowTime;
        })
        .sort(
            (first, second) =>
                Number(isOpenForPicks(second, nowTime)) -
                    Number(isOpenForPicks(first, nowTime)) ||
                Date.parse(first.matchDate) - Date.parse(second.matchDate)
        );

    const predictionsByMatch = new Map(
        predictions.map((prediction) => [prediction.matchId, prediction])
    );

    useEffect(() => {
        if (requestedMatchId === null) {
            return;
        }

        const card = document.getElementById(`fixture-${requestedMatchId}`);

        card?.focus({ preventScroll: true });
        card?.scrollIntoView({ block: 'start' });
    }, [requestedMatchId]);

    function handleSaved(saved: PredictionResponse) {
        setPredictions((current) => [
            ...current.filter((prediction) => prediction.matchId !== saved.matchId),
            saved,
        ]);

        document.getElementById(`fixture-${saved.matchId}`)?.focus({
            preventScroll: true,
        });

        setExpandedMatchId(null);
        setAnnouncement(
            `Prediction saved: ${saved.predictedHomeGoals}–${saved.predictedAwayGoals}.`
        );
    }

    if (todayMatches.length === 0) {
        return <p>There are no matches today in this tournament.</p>;
    }

    return (
        <>
            <p className="matches-save-status" role="status">{announcement}</p>

            <div className="fixtures-list">
                {todayMatches.map((match) => (
                    <MatchCard
                        key={match.id}
                        match={match}
                        tournamentId={tournamentId}
                        prediction={predictionsByMatch.get(match.id)}
                        isOpen={isOpenForPicks(match, nowTime)}
                        isExpanded={expandedMatchId === match.id}
                        onToggle={() => {
                            setAnnouncement('');
                            setExpandedMatchId((current) =>
                                current === match.id ? null : match.id
                            );
                        }}
                        onSaved={handleSaved}
                    />
                ))}
            </div>
        </>
    );
}

function TournamentMatches({
    tournamentId,
    requestedMatchId,
}: {
    tournamentId: number;
    requestedMatchId: number | null;
}) {
    const [state, setState] = useState<LoadState>({ status: 'loading' });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let ignore = false;

        async function loadMatches() {
            try {
                const [matches, predictions] = await Promise.all([
                    predictionApi.getTournamentMatches(tournamentId),
                    predictionApi.getMyPredictions(tournamentId),
                ]);

                if (!ignore) {
                    setState({ status: 'loaded', data: { matches, predictions } });
                }
            } catch (error: unknown) {
                if (!ignore) {
                    setState({
                        status: 'error',
                        message: getApiErrorMessage(error),
                    });
                }
            }
        }

        void loadMatches();

        return () => {
            ignore = true;
        };
    }, [tournamentId, attempt]);

    if (state.status === 'loading') {
        return <LoadingSpinner message="Loading matches…" />;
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

    return (
        <MatchSchedule
            tournamentId={tournamentId}
            data={state.data}
            requestedMatchId={requestedMatchId}
        />
    );
}

export default function FixturesPage() {
    const [searchParams] = useSearchParams();
    const { state, retry, activeTournament } = useJoinedActiveTournament();

    const linkedTournament = searchParams.get('tournament');
    const linkedMatchId = Number(searchParams.get('match'));

    const requestedMatchId =
        (linkedTournament === null ||
            linkedTournament === String(activeTournament?.id)) &&
        Number.isSafeInteger(linkedMatchId) &&
        linkedMatchId > 0
            ? linkedMatchId
            : null;

    return (
        <section
            className="fixtures-page matches-page"
            aria-labelledby="matches-heading"
        >
            <h1 id="matches-heading">Matches</h1>

            {state.status === 'loading' && (
                <LoadingSpinner message="Loading the active tournament…" />
            )}

            {state.status === 'error' && (
                <ErrorMessage message={state.message} onRetry={retry} />
            )}

            {state.status === 'no-tournament' && (
                <p>No active tournament has been selected.</p>
            )}

            {state.status === 'ready' && !activeTournament && (
                <p>
                    Join the active tournament to see its matches.{' '}
                    <Link to="/settings">Enter an invitation code in Settings</Link>
                </p>
            )}

            {activeTournament && (
                <>
                    <p className="matches-tournament-name">
                        {activeTournament.name}
                    </p>

                    <TournamentMatches
                        key={activeTournament.id}
                        tournamentId={activeTournament.id}
                        requestedMatchId={requestedMatchId}
                    />
                </>
            )}
        </section>
    );
}