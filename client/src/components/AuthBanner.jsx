import { useCallback, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import BrandLogo from '@/components/BrandLogo'
import { AUTH_BANNER_EVENT } from '@/lib/authBanner'

const VISIBLE_MS = 5000      // how long the banner stays before sliding away
const RESUME_MS = 2500       // remaining time after the pointer/focus leaves it
const EXIT_MS = 550          // matches the slide-out transition in index.css (.lumina-auth-banner)

const COPY = {
    login: {
        title: ({ firstName }) => (firstName ? `Welcome back, ${firstName}!` : 'Welcome back!'),
        body: () => "You're signed in. We're glad you're here.",
    },
    signup: {
        title: ({ firstName }) => (firstName ? `Welcome to Lumina, ${firstName}!` : 'Welcome to Lumina!'),
        body: () => 'Your account is ready. Take things at your own pace.',
    },
    logout: {
        title: ({ firstName }) => (firstName ? `See you soon, ${firstName}!` : 'See you soon!'),
        body: ({ everywhere }) => (everywhere ? "You've been signed out on all your devices." : "You've signed out safely."),
    },
}

/**
 * Lumina notification that slides down from the top of the screen after signing in, signing up or
 * signing out. Light in the light theme, dark in the dark theme (see .lumina-auth-banner in index.css).
 */
export default function AuthBanner() {
    const [banner, setBanner] = useState(null) // { id, kind, firstName, everywhere }
    const [open, setOpen] = useState(false)
    const hideTimer = useRef(null)
    const exitTimer = useRef(null)

    const close = useCallback(() => {
        clearTimeout(hideTimer.current)
        setOpen(false)
        clearTimeout(exitTimer.current)
        exitTimer.current = setTimeout(() => setBanner(null), EXIT_MS)
    }, [])

    const hideAfter = useCallback((ms) => {
        clearTimeout(hideTimer.current)
        hideTimer.current = setTimeout(close, ms)
    }, [close])

    useEffect(() => {
        const onAnnounce = (event) => {
            const { kind, firstName = '', everywhere = false } = event.detail || {}
            clearTimeout(exitTimer.current)
            setOpen(false)
            setBanner({ id: Date.now(), kind: COPY[kind] ? kind : 'login', firstName, everywhere: !!everywhere })
        }
        window.addEventListener(AUTH_BANNER_EVENT, onAnnounce)
        return () => {
            window.removeEventListener(AUTH_BANNER_EVENT, onAnnounce)
            clearTimeout(hideTimer.current)
            clearTimeout(exitTimer.current)
        }
    }, [])

    // Paint the banner above the screen first, then let it slide down into view
    useEffect(() => {
        if (!banner) return undefined
        let second
        const first = requestAnimationFrame(() => { second = requestAnimationFrame(() => setOpen(true)) })
        hideAfter(VISIBLE_MS)
        return () => {
            cancelAnimationFrame(first)
            cancelAnimationFrame(second)
        }
    }, [banner, hideAfter])

    const copy = banner ? COPY[banner.kind] : null

    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-3 sm:pt-4"
        >
            {banner && (
                <div
                    key={banner.id}
                    data-state={open ? 'open' : 'closed'}
                    data-kind={banner.kind}
                    className="lumina-auth-banner pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl p-3.5 sm:p-4"
                    onMouseEnter={() => clearTimeout(hideTimer.current)}
                    onMouseLeave={() => hideAfter(RESUME_MS)}
                    onFocus={() => clearTimeout(hideTimer.current)}
                    onBlur={() => hideAfter(RESUME_MS)}
                >
                    <BrandLogo size="sm" alt="" />
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs">
                            <span className="lw-app font-semibold">Lumina</span>
                            <span className="lw-meta" aria-hidden="true">· now</span>
                        </div>
                        <p className="lw-title mt-0.5 text-sm font-semibold leading-snug">{copy.title(banner)}</p>
                        <p className="lw-body mt-0.5 text-sm leading-snug">{copy.body(banner)}</p>
                    </div>
                    <button
                        type="button"
                        onClick={close}
                        aria-label="Dismiss"
                        className="lw-close -m-1 shrink-0 rounded-full p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                </div>
            )}
        </div>
    )
}
