import PageShell from '@/components/PageShell'
import EmergencyComponent from '@/components/emergency/Emergency'
import { LifeBuoy } from 'lucide-react'

export default function Emergency() {
    return (
        <PageShell icon={LifeBuoy} eyebrow="Help & safety" tone="urgent" title="Emergency &" highlight="Crisis Support" subtitle="Immediate help is always available. You are not alone." maxWidth="max-w-6xl">
            <EmergencyComponent />
        </PageShell>
    )
}
