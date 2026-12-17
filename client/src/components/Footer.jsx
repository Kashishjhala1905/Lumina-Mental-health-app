import { Link } from 'react-router-dom'
import BrandLogo from "./BrandLogo";

const linkClass = "text-muted-foreground transition-colors hover:text-primary"

export default function Footer() {
    return (
        <footer className="mt-16 px-4 pb-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl rounded-[2rem] border border-border bg-card-alt/60 px-6 py-10 md:px-10">
                <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
                    <div className="col-span-2 md:col-span-1">
                        <div className="mb-4 flex items-center gap-2.5">
                            <BrandLogo size="sm" alt="" />
                            <span className="font-display text-xl font-semibold text-foreground">Lumina</span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Supporting your mental wellness journey
                        </p>
                    </div>

                    <nav aria-label="Quick links">
                        <h2 className="mb-4 font-sans text-xs font-bold uppercase tracking-[0.16em] text-foreground">Quick Links</h2>
                        <ul className="space-y-2.5 text-sm">
                            <li><Link to="/chatbot" className={linkClass}>AI Chat</Link></li>
                            <li><Link to="/resources" className={linkClass}>Resources</Link></li>
                            <li><Link to="/community" className={linkClass}>Community</Link></li>
                        </ul>
                    </nav>

                    <nav aria-label="Support">
                        <h2 className="mb-4 font-sans text-xs font-bold uppercase tracking-[0.16em] text-foreground">Support</h2>
                        <ul className="space-y-2.5 text-sm">
                            <li><Link to="/counseling" className={linkClass}>Get Counseling</Link></li>
                            <li><Link to="/emergency" className={linkClass}>Emergency Help</Link></li>
                            <li><Link to="/feedback" className={linkClass}>Share Feedback</Link></li>
                            <li><a href="mailto:help@lumina.com" className={linkClass}>Contact Us</a></li>
                        </ul>
                    </nav>

                    <nav aria-label="Legal">
                        <h2 className="mb-4 font-sans text-xs font-bold uppercase tracking-[0.16em] text-foreground">Legal</h2>
                        <ul className="space-y-2.5 text-sm">
                            <li><Link to="#" className={linkClass}>Privacy Policy</Link></li>
                            <li><Link to="#" className={linkClass}>Terms of Service</Link></li>
                            <li><Link to="#" className={linkClass}>Cookie Policy</Link></li>
                        </ul>
                    </nav>
                </div>

                <div className="mt-10 border-t border-border pt-6 text-center text-sm text-muted-foreground">
                    <p>
                        &copy; 2026 Lumina. All rights reserved. Supporting mental wellness for everyone.
                    </p>
                </div>
            </div>
        </footer>
    )
}
