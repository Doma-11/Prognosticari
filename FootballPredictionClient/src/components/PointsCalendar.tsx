import Card from './Card';
import { calculatePlayerStats, getPeriodRange } from '../utils/tournamentStats';
import type { PredictionResponse, TournamentMatch } from '../types/prediction';
import '../styles/points-calendar.css';

const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
});

const dayLabel = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'long',
    timeZone: 'UTC',
});

export default function PointsCalendar({
    matches,
    predictions,
    now,
}: {
    matches: TournamentMatch[];
    predictions: PredictionResponse[];
    now: number;
}) {
    const { start, end } = getPeriodRange('month', now);
    const { start: today } = getPeriodRange('day', now);
    const monthStats = calculatePlayerStats(matches, predictions, 'month', now);
    const dailyPoints = new Map(monthStats.form.map(({ key, points }) => [key, points]));
    const firstDay = new Date(start);
    const leadingDays = (firstDay.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(end - 1).getUTCDate();
    const weeks = Math.ceil((leadingDays + daysInMonth) / 7);

    return (
        <Card className="tournament-stats-card">
            <h2>Points calendar</h2>

            <table className="points-calendar">
                <caption>{monthLabel.format(start)}</caption>
                <thead>
                    <tr>
                        {weekDays.map((day) => <th key={day} scope="col">{day}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {Array.from({ length: weeks }, (_, week) => (
                        <tr key={week}>
                            {weekDays.map((weekday, column) => {
                                const day = week * 7 + column - leadingDays + 1;

                                if (day < 1 || day > daysInMonth) {
                                    return <td key={weekday} />;
                                }

                                const date = Date.UTC(
                                    firstDay.getUTCFullYear(),
                                    firstDay.getUTCMonth(),
                                    day
                                );
                                const points = dailyPoints.get(date);

                                return (
                                    <td key={weekday} data-scored={points !== undefined}>
                                        <time
                                            dateTime={new Date(date).toISOString().slice(0, 10)}
                                            aria-label={dayLabel.format(date)}
                                            aria-current={date === today ? 'date' : undefined}
                                        >
                                            {day}
                                        </time>
                                        {points === undefined ? (
                                            <span aria-label="No scored predictions">—</span>
                                        ) : (
                                            <strong>{points} pts</strong>
                                        )}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </Card>
    );
}