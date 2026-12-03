import {
    CalendarDays,
    ChartLine,
    ChartNoAxesColumn,
    House,
    Settings,
    Trophy,
} from 'lucide-react';
import { matchPath, NavLink, useLocation } from 'react-router-dom';

import useAuth from '../hooks/useAuth';
import '../styles/navigation.css';

const navigationItems = [
    { path: '/', label: 'Home', icon: House },
    { path: '/tournaments', label: 'Tournament', icon: Trophy },
    { path: '/fixtures', label: 'Matches', icon: CalendarDays },
    { path: '/leaderboards', label: 'Standings', icon: ChartNoAxesColumn },
    { path: '/stats', label: 'Stats', icon: ChartLine },
    { path: '/settings', label: 'Settings', icon: Settings },
];

export default function Navbar() {
    const { user } = useAuth();
    const { pathname } = useLocation();

    const showBrand = !navigationItems.some(({ path }) =>
        path !== '/' && matchPath({ path, end: false }, pathname),
    );

    return (
        <header className="navbar">
            <div className="navbar-container">
                {showBrand && (
                    <NavLink to="/" className="navbar-brand">
                        {pathname !== '/' && (
                            <div className="navbar-brand-icon">
                                <Trophy size={22} aria-hidden="true" />
                            </div>
                        )}
                        <span>Prognosticari</span>
                    </NavLink>
                )}

                <nav
                    className="navbar-links"
                    aria-label="Main navigation"
                    style={{
                        gridTemplateColumns: `repeat(${navigationItems.length}, minmax(0, 1fr))`,
                    }}
                >
                    {navigationItems.map(({ path, label, icon: Icon }) => (
                        <NavLink
                            key={path}
                            to={path}
                            end={path === '/'}
                            className={({ isActive }) =>
                                isActive
                                    ? 'navbar-link navbar-link--active'
                                    : 'navbar-link'
                            }
                        >
                            <Icon size={20} aria-hidden="true" />
                            <span>{label}</span>
                        </NavLink>
                    ))}
                </nav>

                {(!user || user.role === 'Admin') && (
                    <div className="navbar-account">
                        <NavLink
                            to={user ? '/admin' : '/login'}
                            className="navbar-account-control"
                        >
                            {user ? 'Admin' : 'Log in'}
                        </NavLink>
                    </div>
                )}
            </div>
        </header>
    );
}