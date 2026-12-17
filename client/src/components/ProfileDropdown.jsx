import { useState, useRef, useEffect, useId } from 'react';
import { User, LogOut, LayoutDashboard, ShieldCheck, History, MessageSquareHeart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { homeFor, ROLE_LABEL } from '@/lib/roles';
import { cn } from '@/lib/utils';

const initialOf = (user) => (user?.name || user?.username || '?').trim().charAt(0).toUpperCase();

/** Account actions (unchanged from the previous navbar menu). Used by the rail popover and the mobile sheet. */
export function AccountMenuItems({ onNavigate, itemClassName }) {
    const { user, logout } = useAuth();
    const [signingOut, setSigningOut] = useState(false);

    const handleLogout = async () => {
        setSigningOut(true);
        onNavigate?.();
        // Ends the session, clears the account state and returns to the public homepage
        await logout();
        setSigningOut(false);
    };

    const itemClass = cn(
        'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:bg-accent',
        itemClassName
    );
    const icon = 'h-4 w-4 text-primary';

    return (
        <>
            <Link to={homeFor(user)} onClick={onNavigate} className={itemClass}>
                <LayoutDashboard className={icon} aria-hidden="true" /> My Dashboard
            </Link>
            {user?.role === 'user' && (
                <Link to="/history" onClick={onNavigate} className={itemClass}>
                    <History className={icon} aria-hidden="true" /> My History
                </Link>
            )}
            {user?.role === 'user' && (
                <Link to="/victim-support/dashboard" onClick={onNavigate} className={itemClass}>
                    <ShieldCheck className={icon} aria-hidden="true" /> Victim Support
                </Link>
            )}
            <Link to="/profile" onClick={onNavigate} className={itemClass}>
                <User className={icon} aria-hidden="true" /> Profile & Security
            </Link>
            <Link to="/feedback" onClick={onNavigate} className={itemClass}>
                <MessageSquareHeart className={icon} aria-hidden="true" /> Give Feedback
            </Link>
            <div className="my-1 h-px bg-border" role="separator" />
            <button type="button" onClick={handleLogout} disabled={signingOut} className={cn(itemClass, 'text-destructive hover:bg-destructive/10')}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {signingOut ? 'Logging out...' : 'Log out'}
            </button>
        </>
    );
}

export function AccountSummary({ className }) {
    const { user } = useAuth();
    return (
        <div className={cn('flex items-center gap-3', className)}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-primary font-display text-base font-semibold text-primary-foreground">
                {initialOf(user)}
            </span>
            <div className="min-w-0">
                <p className="truncate font-bold text-foreground">{user?.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.username ? `@${user.username}` : user?.email}</p>
                <p className="text-[11px] font-bold uppercase tracking-wider text-primary">{ROLE_LABEL[user?.role] || user?.role}</p>
                {user?.counselorApplication?.status === 'pending' && (
                    <p className="text-xs text-amber-600">Counselor application pending</p>
                )}
            </div>
        </div>
    );
}

/**
 * Profile button + menu. In the navigation rail it sits at the bottom and the menu opens to the right.
 * @param {"rail"|"right"|"left"} align
 */
export default function ProfileDropdown({ align = 'rail', expanded = false }) {
    const { user } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const buttonRef = useRef(null);
    const menuId = useId();

    // Close when clicking outside or pressing Escape (focus returns to the button)
    useEffect(() => {
        if (!isOpen) return undefined;
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsOpen(false);
        }
        const onKey = (e) => {
            if (e.key === 'Escape') { setIsOpen(false); buttonRef.current?.focus(); }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', onKey);
        };
    }, [isOpen]);

    const position = align === 'rail'
        ? 'left-full bottom-0 ml-4 origin-bottom-left'
        : align === 'left' ? 'left-0 mt-2 origin-top-left' : 'right-0 mt-2 origin-top-right';

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={cn(
                    'group flex items-center gap-3 rounded-full transition-all',
                    expanded ? 'w-full p-1 pr-3 hover:bg-accent' : 'p-0'
                )}
                aria-label={`Account menu for ${user?.name || 'your account'}`}
                aria-expanded={isOpen}
                aria-controls={isOpen ? menuId : undefined}
            >
                <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-primary font-display text-lg font-semibold text-primary-foreground shadow-soft ring-2 ring-card transition-transform', align === 'rail' ? 'rail-avatar text-base group-hover:ring-primary/40' : 'group-hover:scale-105')}>
                    {user?.name ? initialOf(user) : <User className="h-5 w-5" />}
                </span>
                {expanded && (
                    <span className="min-w-0 text-left">
                        <span className="block truncate text-sm font-bold text-foreground">{user?.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{ROLE_LABEL[user?.role] || user?.role}</span>
                    </span>
                )}
            </button>

            {isOpen && (
                <div id={menuId} role="group" aria-label="Account" className={cn('absolute z-[70] w-64 animate-pop-in rounded-2xl border border-border bg-popover p-2 shadow-lift', position)}>
                    <AccountSummary className="border-b border-border px-2 pb-3 pt-1.5 mb-1" />
                    <AccountMenuItems onNavigate={() => setIsOpen(false)} />
                </div>
            )}
        </div>
    );
}
