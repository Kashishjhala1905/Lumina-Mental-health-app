import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { cn } from '@/lib/utils'

/**
 * Standard Lumina page layout: brand header, page title block, content, footer.
 * The navigation rail / mobile bar come from AppShell, so pages only describe their own content.
 * @param eyebrow   small label above the title (e.g. "Self care")
 * @param icon      optional lucide icon shown in a tile beside the title
 * @param align     "left" (default) or "center" title block
 * @param tone      "default" | "urgent" (emergency pages)
 */
export default function PageShell({ title, highlight, subtitle, eyebrow, icon: Icon, actions, children, maxWidth = 'max-w-7xl', className, align = 'left', tone = 'default' }) {
    const centered = align === 'center'
    return (
        <div className="flex flex-col min-h-screen">
            <Navbar />
            <main id="main-content" className={cn('flex-1 px-4 sm:px-6 lg:px-8 pt-4 pb-10 md:pb-14 mx-auto w-full', maxWidth, className)}>
                {(title || highlight) && (
                    <div className={cn('mb-8 md:mb-10 flex flex-col gap-5', centered ? 'items-center text-center' : 'md:flex-row md:items-end md:justify-between')}>
                        <div className={cn('flex gap-4', centered ? 'flex-col items-center' : 'items-start')}>
                            {Icon && (
                                <span className={cn('hidden sm:grid h-14 w-14 shrink-0 place-items-center rounded-2xl shadow-soft',
                                    tone === 'urgent' ? 'bg-destructive/10 text-destructive' : 'bg-gradient-primary text-primary-foreground')}>
                                    <Icon className="h-7 w-7" aria-hidden="true" />
                                </span>
                            )}
                            <div>
                                {eyebrow && <p className={cn('eyebrow mb-2', tone === 'urgent' && 'text-destructive', centered && 'justify-center')}>{eyebrow}</p>}
                                <h1 className="text-3xl md:text-[2.75rem] font-semibold leading-[1.1] text-foreground">
                                    {title}{' '}
                                    {highlight && <span className={tone === 'urgent' ? 'text-destructive' : 'gradient-text'}>{highlight}</span>}
                                </h1>
                                {subtitle && <p className={cn('text-muted-foreground mt-3 max-w-2xl md:text-lg', centered && 'mx-auto')}>{subtitle}</p>}
                            </div>
                        </div>
                        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
                    </div>
                )}
                {children}
            </main>
            <Footer />
        </div>
    )
}
