import PageShell from '@/components/PageShell'
import ChatbotComponent from '@/components/chatbot/Chatbot'
import { MessageCircleHeart } from 'lucide-react'

export default function Chatbot() {
    return (
        <PageShell icon={MessageCircleHeart} eyebrow="AI support" title="Chat with" highlight="Lumina" subtitle="Talk to our AI about your feelings and get supportive guidance in a safe, private space." maxWidth="max-w-6xl">
            <ChatbotComponent />
        </PageShell>
    )
}
