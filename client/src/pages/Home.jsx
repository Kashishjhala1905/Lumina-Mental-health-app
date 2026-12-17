import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import HeroSection from '@/components/home/HeroSection'
import Hero, { PrioritizeSection, AiChatSection, ExploreResourcesSection } from '@/components/home/Hero'
import Features from '@/components/home/Features'
import Testimonials from '@/components/home/Testimonials'

/**
 * Lumina homepage / dashboard.
 * Order: brand header → quote + mascot hero → Welcome to Lumina → Prioritize your mental wellbeing
 *        → AI Chat → Explore Resources → remaining existing sections (features, community stories).
 */
export default function Home() {
    return (
        <div className="flex flex-col min-h-screen">
            <Navbar />
            <main id="main-content" className="flex-1">
                <HeroSection />
                <Hero />
                <PrioritizeSection />
                <AiChatSection />
                <ExploreResourcesSection />
                <Features />
                <Testimonials />
            </main>
            <Footer />
        </div>
    )
}
