// Single source of truth for Lumina navigation (rail, feature launcher, mobile bottom nav).
// Every destination is an EXISTING route — no duplicate pages were created:
//   Mood Space   → /dashboard (daily mood check-in + recent check-ins; members only)
//   Meditation   → /resources?tab=meditation   (tab of the existing Resources page)
//   Exercises    → /resources?tab=exercises
//   Resources    → /resources?tab=strategies   (coping guides)
import {
    Home, MessageCircleHeart, Smile, ClipboardCheck, Route, BookOpen, Flower2, Dumbbell, Users, HeartHandshake,
    LifeBuoy, ShieldCheck, MessageSquareHeart, LayoutDashboard, UserRound,
} from "lucide-react"
import { normalizeRole, ROLE_HOME } from "@/lib/roles"

export const RESOURCE_TABS = ["meditation", "exercises", "strategies"]

/** Which resources tab the current URL shows (the page defaults to meditation). */
export const resourceTabOf = (search) => {
    const tab = new URLSearchParams(search).get("tab")
    return RESOURCE_TABS.includes(tab) ? tab : "meditation"
}

const NAV = {
    home: { key: "home", to: "/", label: "Home", short: "Home", icon: Home, hint: "Today's quote and everything Lumina offers" },
    chat: { key: "chat", to: "/chatbot", label: "Chat with Lumina", short: "Chat", icon: MessageCircleHeart, hint: "Your supportive AI companion" },
    mood: { key: "mood", to: "/dashboard", label: "Mood Space", short: "Mood", icon: Smile, hint: "Daily check-in and your recent moods", roles: ["user"] },
    assessments: { key: "assessments", to: "/assessment", label: "Assessments", short: "Assess", icon: ClipboardCheck, hint: "Guided wellbeing self-assessment" },
    journey: { key: "journey", to: "/history", label: "My Journey", short: "Journey", icon: Route, hint: "Your history, trends and past activity", auth: true },
    resources: { key: "resources", to: "/resources?tab=strategies", label: "Resources", short: "Resources", icon: BookOpen, hint: "Coping guides and strategies" },
    meditation: { key: "meditation", to: "/resources?tab=meditation", label: "Meditation", short: "Meditate", icon: Flower2, hint: "Calming audio sessions" },
    exercises: { key: "exercises", to: "/resources?tab=exercises", label: "Exercises", short: "Exercises", icon: Dumbbell, hint: "Guided, timed wellbeing exercises" },
    community: { key: "community", to: "/community", label: "Community", short: "Community", icon: Users, hint: "Share and connect, anonymously if you like" },
    counselling: { key: "counselling", to: "/counseling", label: "Counselling", short: "Counsel", icon: HeartHandshake, hint: "Find a counsellor and request a session" },
    emergency: { key: "emergency", to: "/emergency", label: "Emergency help", short: "SOS", icon: LifeBuoy, hint: "Crisis lines and urgent support", tone: "urgent" },
    victim: { key: "victim", to: "/victim-support", label: "Victim Support", short: "Support", icon: ShieldCheck, hint: "Confidential, consent-based support" },
    feedback: { key: "feedback", to: "/feedback", label: "Give feedback", short: "Feedback", icon: MessageSquareHeart, hint: "Tell us how Lumina could be better", auth: true },
    profile: { key: "profile", to: "/profile", label: "Profile & security", short: "Profile", icon: UserRound, hint: "Account details and settings", auth: true },
}

const visibleFor = (user) => (item) => {
    if (item.roles) return !!user && item.roles.includes(normalizeRole(user.role))
    return true
}

/** Role dashboard entry for counselors/admins (members reach theirs via Mood Space). */
const roleDashboard = (user) => {
    const role = normalizeRole(user?.role)
    if (!user || role === "user" || !ROLE_HOME[role]) return null
    return { key: "role-dashboard", to: ROLE_HOME[role], label: role === "admin" ? "Admin dashboard" : "Counselor dashboard", short: "Dashboard", icon: LayoutDashboard, hint: "Your workspace" }
}

/** Primary rail destinations, in the order requested for the redesign. */
export function primaryNav(user) {
    const list = [NAV.home, NAV.chat, NAV.mood, NAV.assessments, NAV.journey, NAV.resources, NAV.meditation, NAV.exercises, NAV.community, NAV.counselling]
        .filter(visibleFor(user))
    const dash = roleDashboard(user)
    if (dash) list.splice(1, 0, dash)
    return list
}

export const emergencyNav = NAV.emergency

/** Grouped feature launcher. */
export function launcherGroups(user) {
    const v = visibleFor(user)
    const dash = roleDashboard(user)
    return [
        { title: "Your wellbeing", items: [NAV.mood, NAV.assessments, NAV.journey, ...(dash ? [dash] : [])].filter(v) },
        { title: "AI support", items: [NAV.chat] },
        { title: "Self care", items: [NAV.meditation, NAV.exercises, NAV.resources] },
        { title: "Connect", items: [NAV.community, NAV.counselling] },
        { title: "Help & safety", items: [NAV.emergency, NAV.victim, ...(user ? [NAV.feedback] : [])] },
    ].filter((g) => g.items.length)
}

/** Mobile bottom bar: the four most-used destinations (+ "More"). */
export function mobilePrimaryNav(user) {
    return [NAV.home, NAV.chat, user && normalizeRole(user.role) === "user" ? NAV.mood : NAV.assessments, NAV.meditation]
}

/** Is a nav item the current page? (query-aware for the Resources tabs) */
export function isActive(item, location) {
    const [path, query] = item.to.split("?")
    if (path === "/") return location.pathname === "/"
    if (path === "/resources") {
        if (location.pathname !== "/resources") return false
        const want = new URLSearchParams(query || "").get("tab")
        return resourceTabOf(location.search) === want
    }
    return location.pathname === path || location.pathname.startsWith(`${path}/`)
}

export { NAV }
