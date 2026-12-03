
import type { ButtonHTMLAttributes } from 'react';
import '../styles/components.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'danger';
    fullWidth?: boolean;
}

function Button({
    variant = 'primary',
    fullWidth = false,
    className = '',
    type = 'button',
    children,
    ...props
}: ButtonProps) {
    return (
        <button
            type={type}
            className={`button button--${variant} ${fullWidth ? 'button--full-width' : ''} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export default Button;
