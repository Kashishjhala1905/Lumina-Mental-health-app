import Reveal from '@/components/ui/Reveal'
import SectionHeader from '@/components/ui/SectionHeader'
import { Star } from 'lucide-react'

export default function Testimonials() {
    const testimonials = [
        {
            name: "Retik",
            role: "Computer Science Student",
            content: "Lumina's personalized resources have been a game-changer for my mental well-being. It's exactly what students need.",
            rating: 5,
        },
        {
            name: "Harmeet",
            role: "Medical Student",
            content: "I've never felt more understood. The community here is so supportive and non-judgmental.",
            rating: 5,
        },
        {
            name: "Jamshed",
            role: "Engineering Graduate",
            content: "The AI chatbot is surprisingly effective. It really helps me process my thoughts during stressful times.",
            rating: 5,
        },
        {
            name: "Utkarsh",
            role: "Design Student",
            content: "Booking a counseling session was so easy. I'm glad I took that step towards better mental health.",
            rating: 5,
        },
        {
            name: "Akash",
            role: "Business Student",
            content: "The daily check-ins help me stay grounded. Highly recommended app for anyone feeling overwhelmed.",
            rating: 5,
        },
        {
            name: "Gautam Gambhir",
            role: "Sports Psychology Student",
            content: "The mental toughness resources here are exceptional. They really help in maintaining focus and resilience under pressure.",
            rating: 5,
        },
    ]

    return (
        <section aria-labelledby="stories-title" className="px-4 py-16 sm:px-6 md:py-20 lg:px-8">
            <div className="mx-auto max-w-6xl rounded-[2.5rem] border border-border/70 bg-card-alt/50 px-5 py-12 md:px-10 md:py-16">
                <SectionHeader
                    eyebrow="Community"
                    title={<span id="stories-title">Stories from <span className="gradient-text">Our Community</span></span>}
                    subtitle="See how Lumina is helping students"
                />

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                    {testimonials.map((testimonial, index) => (
                        <Reveal key={testimonial.name} index={index}>
                            <figure className="surface surface-hover flex h-full flex-col p-6">
                                <div className="mb-4 flex gap-1" aria-label={`${testimonial.rating} out of 5`}>
                                    {Array(testimonial.rating)
                                        .fill(null)
                                        .map((_, i) => (
                                            <Star key={i} className="h-4 w-4 fill-honey text-honey" aria-hidden="true" />
                                        ))}
                                </div>
                                <blockquote className="mb-6 flex-1 font-display text-lg leading-relaxed text-foreground">"{testimonial.content}"</blockquote>
                                <figcaption className="flex items-center gap-3">
                                    <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-primary font-display text-sm font-semibold text-primary-foreground" aria-hidden="true">
                                        {testimonial.name.charAt(0)}
                                    </span>
                                    <span>
                                        <span className="block font-bold text-foreground">{testimonial.name}</span>
                                        <span className="block text-xs text-muted-foreground">{testimonial.role}</span>
                                    </span>
                                </figcaption>
                            </figure>
                        </Reveal>
                    ))}
                </div>
            </div>
        </section>
    )
}
