import type {
    PredictionResponse,
    TournamentMatch,
} from '../types/prediction';

export type StatsPeriod = 'day' | 'week' | 'month' | 'year' | 'total';

export const periodLabels: Record<StatsPeriod, string> = {
    day: 'Day',
    week: 'Week',
    month: 'Month',
    year: 'Year',
    total: 'Total',
};

const calendarFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Zagreb',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

const labelFormatter = new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
});

const rangeFormatter = new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
});

export function getStatsPeriod(value: string | null): StatsPeriod {
    switch (value) {
        case 'day':
        case 'week':
        case 'month':
        case 'year':
            return value;
        default:
            return 'total';
    }
}

function calendarDate(timestamp: number): Date {
    const parts = calendarFormatter.formatToParts(timestamp);
    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);

    return new Date(Date.UTC(year, month - 1, day));
}

export function getPeriodRange(period: StatsPeriod, now = Date.now()) {
    if (period === 'total') {
        return { start: -Infinity, end: Infinity, label: 'Full tournament' };
    }

    const start = calendarDate(now);

    switch (period) {
        case 'week':
            start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
            break;
        case 'month':
            start.setUTCDate(1);
            break;
        case 'year':
            start.setUTCMonth(0, 1);
            break;
    }

    const end = new Date(start);

    switch (period) {
        case 'day':
            end.setUTCDate(end.getUTCDate() + 1);
            break;
        case 'week':
            end.setUTCDate(end.getUTCDate() + 7);
            break;
        case 'month':
            end.setUTCMonth(end.getUTCMonth() + 1);
            break;
        case 'year':
            end.setUTCFullYear(end.getUTCFullYear() + 1);
            break;
    }

    const lastDay = new Date(end);
    lastDay.setUTCDate(lastDay.getUTCDate() - 1);

    return {
        start: start.getTime(),
        end: end.getTime(),
        label: rangeFormatter.formatRange(start, lastDay),
    };
}

export interface StatsPick {
    match: TournamentMatch;
    prediction: PredictionResponse;
}

export interface FormPoint {
    key: number;
    label: string;
    points: number;
}

export interface PlayerStats {
    points: number;
    exact: number;
    outcomeOnly: number;
    missed: number;
    pending: number;
    scored: number;
    picks: StatsPick[];
    bestPick: StatsPick | undefined;
    form: FormPoint[];
}

export function calculatePlayerStats(
    matches: TournamentMatch[],
    predictions: PredictionResponse[],
    period: StatsPeriod,
    now = Date.now()
): PlayerStats {
    const range = getPeriodRange(period, now);
    const picksByMatch = new Map(
        predictions.map((prediction) => [prediction.matchId, prediction])
    );

    const stats: PlayerStats = {
        points: 0,
        exact: 0,
        outcomeOnly: 0,
        missed: 0,
        pending: 0,
        scored: 0,
        picks: [],
        bestPick: undefined,
        form: [],
    };

    const pointsByBucket = new Map<number, number>();

    for (const match of matches) {
        const kickoff = Date.parse(match.matchDate);

        if (
            !Number.isFinite(kickoff) ||
            match.status === 'Cancelled' ||
            match.status === 'Postponed'
        ) {
            continue;
        }

        const day = calendarDate(kickoff);
        const dayTime = day.getTime();

        if (dayTime < range.start || dayTime >= range.end) {
            continue;
        }

        const prediction = picksByMatch.get(match.id);

        if (!prediction) {
            continue;
        }

        const pick = { match, prediction };
        stats.picks.push(pick);

        const home = match.homeTeamScore;
        const away = match.awayTeamScore;
        const points = prediction.pointsAwarded;

        if (
            match.status !== 'Finished' ||
            home === null ||
            away === null ||
            points == null
        ) {
            stats.pending++;
            continue;
        }

        stats.points += points;
        stats.scored++;

        if (
            prediction.predictedHomeGoals === home &&
            prediction.predictedAwayGoals === away
        ) {
            stats.exact++;
        } else if (
            Math.sign(prediction.predictedHomeGoals - prediction.predictedAwayGoals) ===
            Math.sign(home - away)
        ) {
            stats.outcomeOnly++;
        } else {
            stats.missed++;
        }

        const best = stats.bestPick;

        if (
            !best ||
            points > (best.prediction.pointsAwarded ?? 0) ||
            (
                points === best.prediction.pointsAwarded &&
                kickoff > Date.parse(best.match.matchDate)
            )
        ) {
            stats.bestPick = pick;
        }

        if (period === 'day') {
            pointsByBucket.set(kickoff, (pointsByBucket.get(kickoff) ?? 0) + points);
        } else {
            if (period === 'year' || period === 'total') {
                day.setUTCDate(1);
            }

            const bucket = day.getTime();
            pointsByBucket.set(bucket, (pointsByBucket.get(bucket) ?? 0) + points);
        }
    }

    const kickoffFormatter = new Intl.DateTimeFormat(undefined, {
        timeZone: 'Europe/Zagreb',
        hour: '2-digit',
        minute: '2-digit',
    });

    stats.form = [...pointsByBucket.entries()]
        .sort(([first], [second]) => first - second)
        .map(([key, points]) => ({
            key,
            points,
            label: period === 'day'
                ? kickoffFormatter.format(key)
                : labelFormatter.format(key),
        }));

    stats.picks.sort(
        (first, second) =>
            Date.parse(second.match.matchDate) - Date.parse(first.match.matchDate)
    );

    return stats;
}