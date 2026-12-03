import apiClient from './apiClient';

interface CompetitionTeam {
    id: number;
    name: string;
    shortName?: string | null;
    crest?: string | null;
}

export interface CompetitionStanding {
    position: number;
    team: CompetitionTeam;
    playedGames: number;
    won: number;
    draw: number;
    lost: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDifference: number;
    points: number;
}

export interface CompetitionStandingGroup {
    stage: string;
    type: string;
    group: string | null;
    table: CompetitionStanding[];
}

export interface CompetitionScorer {
    player: { id: number; name: string };
    team: CompetitionTeam;
    goals: number;
    assists: number | null;
}

export interface TeamRanking {
    team: CompetitionTeam;
    value: number;
}

export interface CompetitionOverview {
    tournamentId: number;
    tournamentName: string;
    competitionName: string;
    competitionLogo: string;
    seasonName: string;
    hasProviderSeason: boolean;
    standings: CompetitionStandingGroup[] | null;
    standingsUpdatedAt: string | null;
    scorers: CompetitionScorer[] | null;
    scorersUpdatedAt: string | null;
    cleanSheets: TeamRanking[];
}

export const competitionApi = {
    async getActive(): Promise<CompetitionOverview | null> {
        const response = await apiClient.get<CompetitionOverview>(
            '/tournaments/active/competition'
        );

        return response.status === 204 ? null : response.data;
    },
};