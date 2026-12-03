import { Moon, Sun, Trophy } from 'lucide-react';

import { useTheme } from '../hooks/useTheme';
import '../styles/settings.css';

const options = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'tournament', label: 'Tournament themed', icon: Trophy },
] as const;

export default function ThemeSelector() {
    const { preference, setPreference } = useTheme();

    return (
        <div className="appearance-options" role="group" aria-label="Appearance">
            {options.map(({ value, label, icon: Icon }) => (
                <button
                    key={value}
                    className="appearance-option"
                    type="button"
                    aria-pressed={preference === value}
                    onClick={() => setPreference(value)}
                >
                    <span className="appearance-preview" data-preview={value} aria-hidden="true">
                        <span className="appearance-preview-bar" />
                        <span className="appearance-preview-content">
                            <span />
                            <span />
                        </span>
                    </span>

                    <span className="appearance-option-label">
                        <Icon size={16} aria-hidden="true" />
                        <span>{label}</span>
                    </span>
                </button>
            ))}
        </div>
    );
}