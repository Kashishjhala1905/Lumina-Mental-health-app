import PageShell from '@/components/PageShell'
import ResourcesComponent from '@/components/resources/Resources'
import { Flower2 } from 'lucide-react'

export default function Resources() {
    return (
        <PageShell icon={Flower2} eyebrow="Self care" title="Mental Health" highlight="Resources" subtitle="Explore our curated collection of meditation guides, exercises, and coping strategies." maxWidth="max-w-6xl">
            <ResourcesComponent />
        </PageShell>
    )
}
