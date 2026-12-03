import { Trophy } from 'lucide-react';

import type { CompetitionScorer } from '../api/competitionApi';
import Card from './Card';

function PlayerIdentity({ entry }: { entry: CompetitionScorer }) {
    return (
        <div className="competition-player">
            {entry.team.crest && (
                <img
                    src={entry.team.crest}
                    alt=""
                    width={36}
                    height={36}
                    loading="lazy"
                />
            )}
            <div>
                <strong>{entry.player.name}</strong>
                <small>{entry.team.shortName || entry.team.name}</small>
            </div>
        </div>
    );
}

export default function CompetitionPlayerStats({
    scorers,
    season,
}: {
    scorers: CompetitionScorer[];
    season: string;
}) {
    const ordered = scorers
        .filter((entry) => entry.goals > 0)
        .sort(
            (first, second) =>
                second.goals - first.goals ||
                first.player.name.localeCompare(second.player.name)
        );

    const leader = ordered[0];

    if (!leader) {
        return (
            <Card className="competition-stat-panel">
                <h2>Player statistics</h2>
                <p>No player rankings are available for this season yet.</p>
            </Card>
        );
    }

    let rank = 0;
    let previousGoals: number | undefined;

    const rankings = ordered.map((entry, index) => {
        if (entry.goals !== previousGoals) {
            rank = index + 1;
            previousGoals = entry.goals;
        }

        return { entry, rank };
    });

    return (
        <>
            <section className="competition-page" aria-labelledby="season-leaders">
                <div className="competition-stats-heading">
                    <h2 id="season-leaders">Season leaders</h2>
                    <span>{season}</span>
                </div>

                <Card className="competition-stat-panel competition-leader">
                    <div className="competition-leader-copy">
                        <h3>
                            <Trophy size={20} aria-hidden="true" />
                            Top scorer
                        </h3>
                        <PlayerIdentity entry={leader} />
                    </div>

                    <div className="competition-leader-value">
                        <strong>{leader.goals}</strong>
                        <small>{leader.goals === 1 ? 'goal' : 'goals'}</small>
                    </div>

                    {rankings[1]?.rank === 1 && (
                        <p className="competition-leader-note">
                            Joint leaders appear in the rankings below.
                        </p>
                    )}
                </Card>
            </section>

            <section className="competition-page" aria-labelledby="player-rankings">
                <h2 id="player-rankings">Player rankings</h2>

                <Card className="competition-stat-panel competition-player-ranking">
                    <h3>Goals</h3>

                    <ol>
                        {rankings.filter((item) => item.rank <= 5).map(({ entry, rank }) => (
                            <li key={`${entry.player.id}:${entry.team.id}`}>
                                <span
                                    className="competition-player-rank"
                                    aria-label={`Rank ${rank}`}
                                >
                                    {rank}
                                </span>
                                <PlayerIdentity entry={entry} />
                                <strong className="competition-player-total">
                                    {entry.goals}
                                </strong>
                            </li>
                        ))}
                    </ol>
                </Card>
            </section>
        </>
    );
}