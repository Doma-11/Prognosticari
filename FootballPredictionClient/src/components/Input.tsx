
import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import '../styles/components.css';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
}

function Input({
    label,
    error,
    id,
    className = '',
    ...props
}: InputProps) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;

    return (
        <div className="input-group">
            {label && (
                <label htmlFor={inputId} className="input-label">
                    {label}
                </label>
            )}

            <input
                {...props}
                id={inputId}
                className={`input ${error ? 'input--error' : ''} ${className}`}
                aria-invalid={error ? true : props['aria-invalid']}
                aria-describedby={
                    [props['aria-describedby'], error ? errorId : undefined]
                        .filter(Boolean)
                        .join(' ') || undefined
                }
            />

            {error && (
                <span id={errorId} className="input-error">
                    {error}
                </span>
            )}
        </div>
    );
}

export default Input;
