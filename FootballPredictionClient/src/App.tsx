import { BrowserRouter, Route, Routes } from 'react-router-dom';

import RequireAuth from './components/RequireAuth';
import MainLayout from './layouts/MainLayout';
import AdminPage from './pages/AdminPage';
import FixturesPage from './pages/FixturesPage';
import HomePage from './pages/HomePage';
import LeaderBoardsPage from './pages/LeaderBoardsPage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import PredictionsPage from './pages/PredictionsPage';
import RegisterPage from './pages/RegisterPage';
import SettingsPage from './pages/SettingsPage';
import StatsPage from './pages/StatsPage';
import TournamentDetailsPage from './pages/TournamentDetailsPage';
import TournamentsPage from './pages/TournamentsPage';
import './App.css';

export default function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<MainLayout />}>
                    <Route index element={<HomePage />} />
                    <Route path="login" element={<LoginPage />} />
                    <Route path="register" element={<RegisterPage />} />
                    <Route path="settings" element={<SettingsPage />} />

                    <Route element={<RequireAuth />}>
                        <Route path="tournaments" element={<TournamentsPage />} />
                        <Route path="tournaments/:id" element={<TournamentDetailsPage />} />
                        <Route path="fixtures" element={<FixturesPage />} />
                        <Route path="predictions" element={<PredictionsPage />} />
                        <Route path="leaderboards" element={<LeaderBoardsPage />} />
                        <Route path="stats" element={<StatsPage />} />
                    </Route>

                    <Route element={<RequireAuth requiredRole="Admin" />}>
                        <Route path="admin" element={<AdminPage />} />
                    </Route>

                    <Route path="*" element={<NotFoundPage />} />
                </Route>
            </Routes>
        </BrowserRouter>
    );
}