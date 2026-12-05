import {
    CalendarDays,
    ChartLine,
    ChartNoAxesColumn,
    House,
    Settings,
    Trophy,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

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

    return (
        <header className="navbar">
            <div className="navbar-container">
                <NavLink to="/" end className="navbar-brand">
                    <span>Prognosticari</span>
                    <span className="navbar-brand-ball" aria-hidden="true">
                        ⚽
                    </span>
                </NavLink>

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