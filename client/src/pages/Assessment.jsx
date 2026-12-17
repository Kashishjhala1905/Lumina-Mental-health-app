import PageShell from '@/components/PageShell'
import AssessmentComponent from '@/components/assessment/Assessment'
import { ClipboardCheck } from 'lucide-react'

export default function Assessment() {
    return (
        <PageShell icon={ClipboardCheck} eyebrow="Your wellbeing" title="Mental Wellness" highlight="Assessment" subtitle="Take 5 minutes to understand your current mental health status with our guided questionnaire." maxWidth="max-w-4xl">
            <AssessmentComponent />
        </PageShell>
    )
}
