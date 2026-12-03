import '../styles/premier-league.css';

interface TournamentThemePreset {
    key: string;
    competition: string;
    logoUrl: string;
}

const championsLeague: TournamentThemePreset = {
    key: 'champions-league',
    competition: 'Champions League',
    logoUrl: 'https://crests.football-data.org/CL.png',
};

const premierLeague: TournamentThemePreset = {
    key: 'premier-league',
    competition: 'Premier League',
    logoUrl: 'https://crests.football-data.org/PL.png',
};

export function getTournamentTheme(
    tournamentId: number,
    competitionName?: string | null
) {
    const competition = competitionName?.trim().toLowerCase();

    if (competition === 'premier league') {
        return premierLeague;
    }

    if (
        competition === 'uefa champions league' ||
        competition === 'champions league' ||
        tournamentId === 7
    ) {
        return championsLeague;
    }

    return undefined;
}

export function TournamentThemeBanner({
    theme,
}: {
    theme: TournamentThemePreset;
}) {
    return (
        <div className="tournament-theme-banner">
            <div className="tournament-theme-emblem">
                <img
                    src={theme.logoUrl}
                    alt=""
                    width={40}
                    height={40}
                    onError={(event) => {
                        event.currentTarget.hidden = true;
                    }}
                />
            </div>

            <span>{theme.competition}</span>
        </div>
    );
}