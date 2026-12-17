import { useState, useEffect, useCallback } from 'react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Notice, LoadingState, EmptyState } from '@/components/ui/notice'
import LuminaMascot from '@/components/brand/LuminaMascot'
import { Calendar, BookOpen, Clock, AlertCircle, ShieldCheck, Smile, History } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import api, { errorMessage } from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

const MOODS = [
    { value: 'happy', label: 'Happy', emoji: '😊' },
    { value: 'neutral', label: 'Neutral', emoji: '😐' },
    { value: 'sad', label: 'Sad', emoji: '😢' },
    { value: 'anxious', label: 'Anxious', emoji: '😟' },
    { value: 'angry', label: 'Angry', emoji: '😠' },
]
const moodMeta = (v) => MOODS.find((m) => m.value === v) || MOODS[1]
const SCALES = [
    { key: 'emotionalState', label: 'Emotional state', low: 'Low', high: 'Great' },
    { key: 'stressLevel', label: 'Stress', low: 'Calm', high: 'Very stressed' },
    { key: 'energyLevel', label: 'Energy', low: 'Drained', high: 'Energised' },
    { key: 'sleepQuality', label: 'Sleep quality', low: 'Poor', high: 'Restful' },
]
const timezone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' } }
const emptyForm = { mood: '', emotionalState: null, stressLevel: null, energyLevel: null, sleepQuality: null, notes: '' }

/** Daily check-in: one per local day (stored in UTC with the user's timezone), editable for today. */
function DailyCheckin() {
    const [today, setToday] = useState(null)
    const [recent, setRecent] = useState([])
    const [form, setForm] = useState(emptyForm)
    const [state, setState] = useState({ loading: true, saving: false, error: '', msg: '' })

    const load = useCallback(async () => {
        try {
            const [t, r] = await Promise.all([api.get(`/mood/today?timezone=${encodeURIComponent(timezone())}`), api.get('/mood?limit=7')])
            setToday(t.data.data)
            setRecent(r.data.data)
            if (t.data.data) {
                const d = t.data.data
                setForm({ mood: d.mood, emotionalState: d.emotionalState ?? null, stressLevel: d.stressLevel ?? null, energyLevel: d.energyLevel ?? null, sleepQuality: d.sleepQuality ?? null, notes: d.notes || '' })
            }
            setState((s) => ({ ...s, loading: false }))
        } catch (err) {
            setState((s) => ({ ...s, loading: false, error: errorMessage(err) }))
        }
    }, [])
    useEffect(() => { load() }, [load])

    const save = async (e) => {
        e.preventDefault()
        if (!form.mood) return
        setState((s) => ({ ...s, saving: true, error: '', msg: '' }))
        const payload = { ...form, timezone: timezone() }
        try {
            if (today) await api.put(`/mood/${today._id}`, payload)
            else await api.post('/mood', payload)
            setState((s) => ({ ...s, saving: false, msg: today ? "Today's check-in updated" : 'Check-in saved for today' }))
            load()
        } catch (err) {
            if (err.response?.data?.code === 'ALREADY_CHECKED_IN') { setState((s) => ({ ...s, saving: false, msg: 'You already checked in today – you can edit it below.' })); load(); return }
            setState((s) => ({ ...s, saving: false, error: errorMessage(err) }))
        }
    }

    const time = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return (
        <Card id="checkin" className="relative overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full" style={{ background: "radial-gradient(closest-side, rgb(var(--glow) / 0.22), transparent 70%)" }} />
            <CardHeader className="relative flex flex-row items-center justify-between pb-2">
                <div>
                    <p className="eyebrow mb-1">Mood Space</p>
                    <CardTitle className="text-2xl">Daily Check-in</CardTitle>
                </div>
                <span className="icon-tile h-11 w-11"><Smile className="w-5 h-5" aria-hidden="true" /></span>
            </CardHeader>
            <CardContent className="relative space-y-5">
                {state.loading ? <p className="text-sm text-muted-foreground">Loading...</p> : (
                    <form onSubmit={save} className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            {today ? <>Checked in today at {time(today.checkinAt || today.createdAt)}{today.editedAt ? ` (edited ${time(today.editedAt)})` : ''}. You can update it until midnight.</> : 'How are you feeling today?'}
                        </p>
                        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Mood">
                            {MOODS.map((m) => (
                                <button key={m.value} type="button" role="radio" aria-checked={form.mood === m.value} onClick={() => setForm({ ...form, mood: m.value })}
                                    className={cn('flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-xs font-bold transition-all duration-200',
                                        form.mood === m.value ? 'border-transparent bg-gradient-primary text-primary-foreground shadow-lift -translate-y-0.5' : 'border-border bg-background-alt text-foreground hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft')}>
                                    <span aria-hidden="true" className={cn('text-2xl transition-transform sm:text-3xl', form.mood === m.value && 'scale-110')}>{m.emoji}</span> {m.label}
                                </button>
                            ))}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {SCALES.map((sc) => (
                                <fieldset key={sc.key} className="space-y-1">
                                    <legend className="mb-1 text-xs font-bold text-foreground">{sc.label} <span className="font-normal text-muted-foreground">(optional)</span></legend>
                                    <div className="flex gap-1" role="radiogroup" aria-label={sc.label}>
                                        {[1, 2, 3, 4, 5].map((n) => (
                                            <button key={n} type="button" role="radio" aria-checked={form[sc.key] === n} aria-label={`${sc.label} ${n} of 5`}
                                                onClick={() => setForm({ ...form, [sc.key]: form[sc.key] === n ? null : n })}
                                                className={cn('h-9 w-9 rounded-full border text-xs font-bold transition-colors', form[sc.key] === n ? 'bg-gradient-primary text-primary-foreground border-transparent' : 'border-border bg-card hover:border-primary/50')}>
                                                {n}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="flex justify-between text-[11px] text-muted-foreground w-[12.25rem]"><span>{sc.low}</span><span>{sc.high}</span></p>
                                </fieldset>
                            ))}
                        </div>
                        <Textarea rows={2} placeholder="Journal note (optional, private)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={1000} aria-label="Journal note" />
                        {state.error && <Notice type="error">{state.error}</Notice>}
                        {state.msg && <Notice type="success">{state.msg}</Notice>}
                        <Button type="submit" disabled={!form.mood || state.saving}>{state.saving ? 'Saving...' : today ? 'Update today' : 'Save check-in'}</Button>
                    </form>
                )}
                <div>
                    <div className="mb-2 flex items-center justify-between">
                        <p className="font-display text-lg font-semibold text-foreground">Recent check-ins</p>
                        <Link to="/history?section=checkins" className="text-xs font-bold text-primary hover:underline">Calendar & trends</Link>
                    </div>
                    {recent.length === 0 ? <p className="text-sm text-muted-foreground">No check-ins yet.</p> : (
                        <ul className="flex flex-wrap gap-2">
                            {recent.map((e) => (
                                <li key={e._id} className="rounded-2xl border border-border bg-background-alt px-3 py-2 text-xs font-bold text-foreground" title={e.notes || ''}>
                                    <span aria-hidden="true">{moodMeta(e.mood).emoji}</span> {moodMeta(e.mood).label}
                                    <span className="block font-normal text-muted-foreground">{new Date(`${e.localDate}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </CardContent>
        </Card>
    )
}

export default function StudentDashboard() {
    const { user } = useAuth()
    const location = useLocation()
    const [appointments, setAppointments] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        api.get('/appointment/my')
            .then(({ data }) => { if (data.success) setAppointments(data.data) })
            .catch((err) => setError(errorMessage(err, 'Failed to fetch appointments')))
            .finally(() => setLoading(false))
    }, [])

    const getStatusColor = (status) => {
        switch (status) {
            case 'approved': return 'text-green-500 bg-green-100 dark:bg-green-900/20'
            case 'rejected': return 'text-red-500 bg-red-100 dark:bg-red-900/20'
            case 'completed': return 'text-blue-500 bg-blue-100 dark:bg-blue-900/20'
            default: return 'text-yellow-500 bg-yellow-100 dark:bg-yellow-900/20'
        }
    }

    const cards = [
        { to: '/counseling', title: 'Book Counseling', icon: Calendar, text: 'Schedule a session with our professionals.' },
        { to: '/resources', title: 'Resources', icon: BookOpen, text: 'Access articles, videos, and self-help guides.' },
        { to: '/assessment', title: 'Self Assessment', icon: Clock, text: 'Take a quick check-in on your mental health.' },
        { to: '/history', title: 'My History', icon: History, text: 'Assessments, chats, sessions, check-ins and posts.' },
        { to: '/victim-support', title: 'Victim Support', icon: ShieldCheck, text: 'Confidential, consent-based monitoring and counselor support.' },
    ]

    return (
        <div className="flex flex-col min-h-screen">
            <Navbar />
            <main id="main-content" className="flex-1 px-4 sm:px-6 lg:px-8 pt-4 pb-12 max-w-7xl mx-auto w-full">
                <div className="mb-8 flex items-center justify-between gap-6 rounded-[2rem] border border-border bg-gradient-warm px-6 py-6 shadow-soft sm:px-8">
                    <div>
                        <p className="eyebrow mb-2">Your space</p>
                        <h1 className="text-3xl md:text-4xl font-semibold text-foreground">
                            Welcome back, <span className="gradient-text">{user?.name}</span>
                        </h1>
                        <p className="text-muted-foreground mt-2">Here is an overview of your wellness journey.</p>
                    </div>
                    <LuminaMascot size="sm" decorative className="hidden w-24 sm:block md:w-28" />
                </div>
                {location.state?.notice && <Notice type="info" className="mb-6">{location.state.notice}</Notice>}

                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 mb-10">
                    {cards.map(({ to, title, icon, text }) => { const Icon = icon; return (
                        <Link key={to} to={to} className="group rounded-2xl">
                            <Card className="h-full p-4 sm:p-5 surface-hover">
                                <span className="icon-tile mb-3 sm:mb-4 h-10 w-10 sm:h-11 sm:w-11 transition-colors group-hover:bg-gradient-primary group-hover:text-primary-foreground"><Icon className="w-5 h-5" aria-hidden="true" /></span>
                                <p className="font-display text-base sm:text-lg font-semibold leading-snug text-foreground">{title}</p>
                                <p className="mt-1 text-xs sm:text-sm text-muted-foreground">{text}</p>
                            </Card>
                        </Link>
                    ) })}
                </div>

                <div className="grid lg:grid-cols-[1fr_1.3fr] gap-8">
                    <DailyCheckin />

                    <div className="space-y-6">
                        <h2 className="text-2xl font-semibold text-foreground">My Appointments</h2>
                        {error && <Notice type="error">{error}</Notice>}
                        {loading ? (
                            <LoadingState label="Loading appointments..." />
                        ) : appointments.length === 0 ? (
                            <Card>
                                <EmptyState icon={AlertCircle} title="No appointments booked yet." action={<Button asChild variant="outline"><Link to="/counseling">Book Now</Link></Button>} />
                            </Card>
                        ) : (
                            <div className="grid gap-4">
                                {appointments.map((apt) => (
                                    <Card key={apt._id} className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 surface-hover">
                                        <div className="flex gap-4 items-start">
                                            <span className="icon-tile h-12 w-12 rounded-2xl">
                                                <Calendar className="w-6 h-6" aria-hidden="true" />
                                            </span>
                                            <div>
                                                <h3 className="font-display text-lg font-semibold text-foreground">{apt.counselorId?.name || "Counselor"}</h3>
                                                <p className="text-sm text-muted-foreground">{apt.counselorId?.email}</p>
                                                <div className="flex items-center gap-2 mt-1 text-sm">
                                                    <span>{new Date(apt.date).toLocaleDateString()}</span>
                                                    <span>•</span>
                                                    <span>{apt.time}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`px-3 py-1 rounded-full text-xs font-medium uppercase tracking-wide ${getStatusColor(apt.status)}`}>
                                            {apt.status}
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    )
}
