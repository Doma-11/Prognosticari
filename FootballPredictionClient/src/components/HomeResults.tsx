import { Link } from 'react-router-dom';

import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import Card from './Card';
import '../styles/home-results.css';
import '../styles/home-result-rows.css';

interface HomeResultsProps {
    tournamentId: number;
    matches: TournamentMatch[];
    picksByMatch: ReadonlyMap<number, PredictionResponse>;
    mode: 'recap' | 'caught-up' | 'yesterday';
}

interface MatchPickProps {
    match: TournamentMatch;
    pick: PredictionResponse | undefined;
}

const dayFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
});

function getPointsTone(points: number | null) {
    if (points === null || points === 0) return 'neutral';
    if (points === 1) return 'red';
    if (points === 2) return 'yellow';
    if (points < 5) return 'green';
    return 'teal';
}

function PickScore({ pick }: { pick: PredictionResponse }) {
    const { predictedHomeGoals, predictedAwayGoals } = pick;

    return (
        <span className="home-results-score">
            <span className="home-sr-only">
                {predictedHomeGoals} to {predictedAwayGoals}
            </span>
            <span aria-hidden="true">{predictedHomeGoals}</span>
            <span aria-hidden="true">–</span>
            <span aria-hidden="true">{predictedAwayGoals}</span>
        </span>
    );
}

function PickCard({ match, pick }: MatchPickProps) {
    return (
        <li className="home-results-match-card">
            <p className="home-results-meta">
                <time dateTime={match.matchDate}>
                    {timeFormatter.format(new Date(match.matchDate))}
                </time>
            </p>

            <div className="home-results-matchup">
                <div className="home-results-club">
                    {match.homeTeamLogoUrl && (
                        <img src={match.homeTeamLogoUrl} alt="" width={40} height={40} />
                    )}
                    <strong>{match.homeTeamName}</strong>
                </div>

                <div className="home-results-center">
                    {pick && (
                        <>
                            <span>Your prediction</span>
                            <PickScore pick={pick} />
                        </>
                    )}
                </div>

                <div className="home-results-club">
                    {match.awayTeamLogoUrl && (
                        <img src={match.awayTeamLogoUrl} alt="" width={40} height={40} />
                    )}
                    <strong>{match.awayTeamName}</strong>
                </div>
            </div>
        </li>
    );
}

function FinalScoreRow({
    name,
    logoUrl,
    goals,
    lost,
}: {
    name: string;
    logoUrl: string | null;
    goals: number;
    lost: boolean;
}) {
    return (
        <div
            className={
                lost
                    ? 'home-result-team home-result-team--lost'
                    : 'home-result-team'
            }
        >
            <span className="home-result-crest">
                {logoUrl && (
                    <img src={logoUrl} alt="" width={24} height={24} loading="lazy" />
                )}
            </span>
            <span className="home-result-team-name">{name}</span>
            <strong className="home-result-team-score">{goals}</strong>
        </div>
    );
}

function FinishedMatchCard({ match, pick }: MatchPickProps) {
    const home = match.homeTeamScore;
    const away = match.awayTeamScore;

    if (home === null || away === null) {
        return null;
    }

    const points = pick?.pointsAwarded ?? null;

    return (
        <li className="home-result-row" data-points-tone={getPointsTone(points)}>
            <div className="home-result-body">
                <div role="group" aria-label="Final score" className="home-result-teams">
                    <FinalScoreRow
                        name={match.homeTeamName}
                        logoUrl={match.homeTeamLogoUrl}
                        goals={home}
                        lost={home < away}
                    />
                    <FinalScoreRow
                        name={match.awayTeamName}
                        logoUrl={match.awayTeamLogoUrl}
                        goals={away}
                        lost={away < home}
                    />
                </div>

                <div className="home-result-pick">
                    {pick ? (
                        <>
                            <span>Your pick</span>
                            <PickScore pick={pick} />
                        </>
                    ) : (
                        <span>No pick submitted</span>
                    )}
                </div>
            </div>

            <div className="home-result-points-rail">
                {points !== null ? (
                    <>
                        <strong>+{points}</strong>
                        <span>{points === 1 ? 'point' : 'points'}</span>
                    </>
                ) : (
                    <span>{pick ? 'Points pending' : '—'}</span>
                )}
            </div>
        </li>
    );
}

export default function HomeResults({
    tournamentId,
    matches,
    picksByMatch,
    mode,
}: HomeResultsProps) {
    const nowTime = Date.now();
    const isYesterday = mode === 'yesterday';

    const dayStart = new Date(nowTime);
    dayStart.setHours(0, 0, 0, 0);

    if (isYesterday) {
        dayStart.setDate(dayStart.getDate() - 1);
    }

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayStart.getDate() + 1);

    const startTime = dayStart.getTime();
    const endTime = dayEnd.getTime();

    const dayMatches = matches
        .filter((match) => {
            const kickoff = Date.parse(match.matchDate);

            return (
                kickoff >= startTime &&
                kickoff < endTime &&
                match.status !== 'Cancelled' &&
                match.status !== 'Postponed'
            );
        })
        .sort(
            (first, second) =>
                Date.parse(first.matchDate) - Date.parse(second.matchDate)
        );

    const dayFinished =
        dayMatches.length > 0 &&
        dayMatches.every(
            (match) =>
                match.status === 'Finished' &&
                match.homeTeamScore !== null &&
                match.awayTeamScore !== null
        );

    if (!dayFinished) {
        if (isYesterday) {
            return null;
        }

        const dayPicks = dayMatches.filter((match) => picksByMatch.has(match.id));

        if (dayPicks.length === 0) {
            return mode === 'caught-up' ? (
                <Card padding="medium" className="home-panel home-results">
                    <h2>You’re all caught up</h2>
                </Card>
            ) : null;
        }

        const firstEditableMatch = dayPicks.find(
            (match) =>
                match.status === 'Scheduled' &&
                Date.parse(match.matchDate) > nowTime
        );

        return (
            <Card padding="medium" className="home-panel home-results">
                <div className="home-results-heading">
                    <h2>Your picks</h2>
                    <strong>{dayPicks.length}</strong>
                </div>

                <section className="home-panel">
                    <h3 className="home-results-meta">{dayFormatter.format(dayStart)}</h3>

                    <ul className="home-results-list">
                        {dayPicks.map((match) => (
                            <PickCard
                                key={match.id}
                                match={match}
                                pick={picksByMatch.get(match.id)}
                            />
                        ))}
                    </ul>
                </section>

                <Link
                    className="home-results-link"
                    to={
                        firstEditableMatch
                            ? `/fixtures?tournament=${tournamentId}&match=${firstEditableMatch.id}`
                            : '/fixtures'
                    }
                >
                    {firstEditableMatch ? 'Review picks' : 'View matches'}
                </Link>
            </Card>
        );
    }

    const results = dayMatches.map((match) => ({
        match,
        pick: picksByMatch.get(match.id),
    }));

    const total = results.reduce(
        (sum, { pick }) => sum + (pick?.pointsAwarded ?? 0),
        0
    );

    const pointsPending = results.some(({ pick }) => pick?.pointsAwarded === null);

    // The list starts in kickoff order, which the stable sort keeps for ties.
    results.sort((first, second) => {
        const firstPoints = first.pick?.pointsAwarded ?? (first.pick ? -1 : -2);
        const secondPoints = second.pick?.pointsAwarded ?? (second.pick ? -1 : -2);

        return secondPoints - firstPoints;
    });

    return (
        <Card padding="medium" className="home-panel home-results">
            <div className="home-results-heading">
                <div>
                    <h2>{isYesterday ? 'Yesterday’s results' : 'Results'}</h2>
                    <p className="home-results-meta">{dayFormatter.format(dayStart)}</p>
                </div>

                <strong>{total} pts{pointsPending ? ' so far' : ''}</strong>
            </div>

            <ul className="home-results-list">
                {results.map(({ match, pick }) => (
                    <FinishedMatchCard key={match.id} match={match} pick={pick} />
                ))}
            </ul>

            <Link
                className="home-results-link"
                to={`/leaderboards?tournament=${tournamentId}`}
            >
                View standings
            </Link>
        </Card>
    );
}