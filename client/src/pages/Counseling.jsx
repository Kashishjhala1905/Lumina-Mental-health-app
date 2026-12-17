import PageShell from '@/components/PageShell'
import CounselingComponent from '@/components/counseling/Counseling'
import { HeartHandshake } from 'lucide-react'

export default function Counseling() {
    return (
        <PageShell icon={HeartHandshake} eyebrow="Connect" title="Book a" highlight="Counseling Session" subtitle="Connect with professional mental health counselors for personalized support and guidance." maxWidth="max-w-6xl">
            <CounselingComponent />
        </PageShell>
    )
}
