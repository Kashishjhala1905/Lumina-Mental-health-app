import { Link } from 'react-router-dom'
import { MessageCircle, Brain, Users, FileText, Phone, LifeBuoy, ArrowUpRight } from 'lucide-react'
import Reveal from '@/components/ui/Reveal'
import SectionHeader from '@/components/ui/SectionHeader'

export default function Features() {
    // Existing feature list (same titles and descriptions), now linked to the matching page
    const features = [
        { icon: MessageCircle, title: "AI Chatbot", description: "Talk to our AI about your feelings and get instant support and suggestions", to: "/chatbot" },
        { icon: Brain, title: "Self-Assessment", description: "Understand your mental health with our guided wellness questionnaire", to: "/assessment" },
        { icon: FileText, title: "Resources", description: "Access meditation guides, breathing exercises, and coping strategies", to: "/resources" },
        { icon: Users, title: "Community Wall", description: "Connect with peers anonymously and share your journey", to: "/community" },
        { icon: Phone, title: "Counseling", description: "Request sessions with professional mental health counselors", to: "/counseling" },
        { icon: LifeBuoy, title: "Emergency Help", description: "Quick access to crisis hotlines and emergency resources", to: "/emergency", urgent: true },
    ]

    return (
        <section aria-labelledby="features-title" className="px-4 py-16 sm:px-6 md:py-20 lg:px-8">
            <div className="mx-auto max-w-6xl">
                <SectionHeader
                    eyebrow="Everything you need"
                    title={<span id="features-title">Comprehensive <span className="gradient-text">Mental Health Support</span></span>}
                    subtitle="Everything you need for your wellness journey, all in one place."
                />

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {features.map((feature, index) => {
                        const Icon = feature.icon
                        return (
                            <Reveal key={feature.title} index={index}>
                                <Link to={feature.to} className="surface surface-hover group flex h-full flex-col p-6 md:p-7">
                                    <div className="mb-5 flex items-start justify-between">
                                        <span className={feature.urgent
                                            ? "grid h-12 w-12 place-items-center rounded-xl bg-destructive/10 text-destructive"
                                            : "icon-tile h-12 w-12 transition-colors duration-300 group-hover:bg-gradient-primary group-hover:text-primary-foreground"}>
                                            <Icon className="h-6 w-6" aria-hidden="true" />
                                        </span>
                                        <ArrowUpRight className="h-5 w-5 text-faint transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                                    </div>
                                    <h3 className="mb-2 text-xl font-semibold text-foreground">{feature.title}</h3>
                                    <p className="text-muted-foreground">{feature.description}</p>
                                </Link>
                            </Reveal>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}
