import { Link, Navigate, Outlet, useOutletContext } from 'react-router-dom';

import useAuth from '../hooks/useAuth';
import type { ActiveTournamentOutletContext } from '../layouts/MainLayout';

interface RequireAuthProps {
    requiredRole?: string;
}

export default function RequireAuth({ requiredRole }: RequireAuthProps) {
    const { user } = useAuth();
    const outletContext = useOutletContext<ActiveTournamentOutletContext>();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (requiredRole && user.role !== requiredRole) {
        return (
            <section>
                <h1>Access denied</h1>
                <p>You need an administrator account to open this page.</p>
                <Link to="/">Back to home</Link>
            </section>
        );
    }

    return <Outlet context={outletContext} />;
}