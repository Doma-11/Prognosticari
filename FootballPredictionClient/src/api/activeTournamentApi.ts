import apiClient from './apiClient';

export const ACTIVE_TOURNAMENT_CHANGED =
    'prognosticari:active-tournament-changed';

export interface ActiveTournament {
    tournamentId: number | null;
    tournamentName: string | null;
    competitionName?: string | null;
}

export interface TournamentOption {
    id: number;
    name: string;
}

export const activeTournamentApi = {
    async getActive(): Promise<ActiveTournament> {
        const response = await apiClient.get<ActiveTournament>(
            '/tournaments/active'
        );

        return response.data;
    },

    async getOptions(): Promise<TournamentOption[]> {
        const response = await apiClient.get<TournamentOption[]>(
            '/tournaments/active/options'
        );

        return response.data;
    },

    async setActive(tournamentId: number): Promise<ActiveTournament> {
        const response = await apiClient.put<ActiveTournament>(
            '/tournaments/active',
            { tournamentId }
        );

        window.dispatchEvent(new Event(ACTIVE_TOURNAMENT_CHANGED));

        return response.data;
    },
};