import PageShell from '@/components/PageShell'
import CommunityComponent from '@/components/community/Community'
import { Users } from 'lucide-react'

export default function Community() {
    return (
        <PageShell icon={Users} eyebrow="Connect" title="Community" highlight="Wall" subtitle="Share your journey anonymously and support others in a safe, judgment-free space." maxWidth="max-w-4xl">
            <CommunityComponent />
        </PageShell>
    )
}
