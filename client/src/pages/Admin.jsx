import PageShell from '@/components/PageShell'
import AdminComponent from '@/components/admin/Admin'
import { LayoutDashboard } from 'lucide-react'

export default function Admin() {
    return (
        <PageShell icon={LayoutDashboard} eyebrow="Administration" title="Admin" highlight="Dashboard" subtitle="Manage platform data, counseling requests, and user activity.">
            <AdminComponent />
        </PageShell>
    )
}
