import apiClient from './apiClient';

export interface SeasonOption {
    id: number;
    name: string;
    leagueName: string;
    startDate: string;
    endDate: string;
}

export const seasonApi = {
    async getSeasons(): Promise<SeasonOption[]> {
        const response = await apiClient.get<SeasonOption[]>('/seasons');
        return response.data;
    },
};