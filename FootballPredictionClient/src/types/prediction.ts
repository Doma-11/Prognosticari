
export interface CreatePredictionRequest {
    matchId: number;
    predictedHomeGoals: number;
    predictedAwayGoals: number;
}

export interface UpdatePredictionRequest {
    predictedHomeGoals: number;
    predictedAwayGoals: number;
}

export interface PredictionResponse {
    id: number;
    matchId: number;
    predictedHomeGoals: number;
    predictedAwayGoals: number;
    pointsAwarded: number | null;
    createdAt: string;
    updatedAt: string;
}

export interface TournamentMatch {
    id: number;
    homeTeamId: number;
    homeTeamName: string;
    homeTeamLogoUrl: string;
    awayTeamId: number;
    awayTeamName: string;
    awayTeamLogoUrl: string;
    matchDate: string;
    status: string;
    homeTeamScore: number | null;
    awayTeamScore: number | null;
}