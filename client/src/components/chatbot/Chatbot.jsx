import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Send, Loader, AlertCircle, MessageSquarePlus, Trash2, Lock, Sparkles } from "lucide-react"
import api, { errorMessage } from "@/lib/api"
import { useAuth } from "@/context/AuthContext"

const GREETING = { role: "assistant", content: "Hello! I'm Lumina, Your mental Health Companion😊 How can I help you today?" }
const quickSuggestions = ["I'm feeling anxious", "How do I manage stress?", "I'm having trouble sleeping", "Tell me about mindfulness"]
const shortDate = (d) => new Date(d).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })

/** Saved conversations of the signed-in user (owner-only on the server). */
function ConversationList({ items, activeId, onOpen, onNew, onDelete, loading }) {
    return (
        <Card className="p-3 md:h-[620px] flex flex-col bg-background-alt">
            <Button onClick={onNew} className="mb-4 w-full"><MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> New chat</Button>
            <p className="eyebrow px-2 pb-2">Your conversations</p>
            <div className="flex-1 overflow-y-auto space-y-1 max-h-60 md:max-h-none -mx-1 px-1">
                {loading && <p className="px-2 py-3 text-sm text-muted-foreground">Loading…</p>}
                {!loading && items.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">No saved conversations yet. Your chats are saved here automatically.</p>}
                {items.map((c) => (
                    <div key={c._id} className={`group flex items-center gap-1 rounded-2xl border transition-colors ${c._id === activeId ? "border-primary/25 bg-card shadow-soft" : "border-transparent hover:bg-card"}`}>
                        <button onClick={() => onOpen(c._id)} className="min-w-0 flex-1 px-3 py-2.5 text-left" aria-current={c._id === activeId ? "true" : undefined}>
                            <p className="truncate text-sm font-bold text-foreground">{c.title}</p>
                            <p className="text-xs text-muted-foreground">{shortDate(c.lastMessageAt || c.updatedAt)} · {c.messageCount} messages</p>
                        </button>
                        <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-muted-foreground opacity-70 hover:opacity-100 hover:text-destructive" onClick={() => onDelete(c)} aria-label={`Delete conversation ${c.title}`}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                ))}
            </div>
        </Card>
    )
}

export default function ChatbotComponent() {
    const { user } = useAuth()
    const [params, setParams] = useSearchParams()
    const activeId = user ? params.get("c") : null
    const [messages, setMessages] = useState([GREETING])
    const [input, setInput] = useState("")
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState(null)
    const [conversations, setConversations] = useState([])
    const [listLoading, setListLoading] = useState(false)
    const [opening, setOpening] = useState(false)
    const scroller = useRef(null)

    const loadList = useCallback(async () => {
        if (!user) return
        setListLoading(true)
        try {
            const { data } = await api.get("/chatbot/conversations?limit=50")
            setConversations(data.data || [])
        } catch { /* list is optional */ } finally { setListLoading(false) }
    }, [user])
    useEffect(() => { loadList() }, [loadList])

    // Open a saved conversation (?c=<id>) – only the owner can load it
    useEffect(() => {
        if (!activeId) { setMessages([GREETING]); return }
        let cancelled = false
        setOpening(true)
        setError(null)
        api.get(`/chatbot/conversations/${activeId}`)
            .then(({ data }) => { if (!cancelled) setMessages([GREETING, ...data.data.messages]) })
            .catch((err) => { if (!cancelled) { setError(errorMessage(err, "This conversation could not be opened.")); setMessages([GREETING]) } })
            .finally(() => { if (!cancelled) setOpening(false) })
        return () => { cancelled = true }
    }, [activeId])

    useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }) }, [messages, isLoading])

    const handleSendMessage = async (text) => {
        if (!text.trim() || isLoading) return
        const userMessage = text.trim()
        setMessages((prev) => [...prev, { role: "user", content: userMessage }])
        setInput("")
        setIsLoading(true)
        setError(null)
        try {
            if (user) {
                // Signed in: the message is stored in the user's own conversation (encrypted at rest)
                let id = activeId
                if (!id) {
                    const { data } = await api.post("/chatbot/conversations", {})
                    id = data.data._id
                    setParams({ c: id }, { replace: true })
                }
                try {
                    const { data } = await api.post(`/chatbot/conversations/${id}/messages`, { message: userMessage })
                    setMessages((prev) => [...prev, { role: "assistant", content: data.message }])
                } catch (err) {
                    const saved = err.response?.data?.data?.userMessageSaved
                    throw Object.assign(err, { savedNote: saved ? " Your message was saved – you can try again later." : "" })
                } finally {
                    loadList()
                }
            } else {
                const conversationHistory = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content }))
                const { data } = await api.post("/chatbot/message", { message: userMessage, conversationHistory })
                if (!data.success) throw new Error(data.message || "Failed to get response")
                setMessages((prev) => [...prev, { role: "assistant", content: data.message }])
            }
        } catch (err) {
            setError(errorMessage(err, "Failed to get AI response. Please try again.") + (err.savedNote || ""))
            setMessages((prev) => [...prev, { role: "assistant", content: "I'm sorry, I'm having trouble connecting right now. Please try again in a moment." }])
        } finally {
            setIsLoading(false)
        }
    }

    const newChat = () => { setParams({}); setMessages([GREETING]); setError(null) }
    const openChat = (id) => setParams({ c: id })
    const deleteChat = async (c) => {
        if (!window.confirm(`Delete "${c.title}"? This removes the conversation permanently.`)) return
        try {
            await api.delete(`/chatbot/conversations/${c._id}`)
            if (c._id === activeId) newChat()
            loadList()
        } catch (err) { setError(errorMessage(err, "Could not delete the conversation.")) }
    }

    const showSuggestions = messages.length <= 1 && !opening
    const chat = (
        <div className="space-y-4 min-w-0">
            {error && (
                <div role="alert" className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-2xl flex items-center gap-2 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                </div>
            )}
            <Card className="flex h-[min(620px,calc(100dvh-14rem))] min-h-[420px] flex-col overflow-hidden p-0">
                {/* Chat header */}
                <div className="flex items-center gap-3 border-b border-border bg-background-alt px-5 py-3.5">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-soft">
                        <Sparkles className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <p className="font-display text-lg font-semibold leading-tight text-foreground">Lumina</p>
                        <p className="text-xs text-muted-foreground">Your supportive AI companion</p>
                    </div>
                </div>

                <div ref={scroller} className="flex-1 overflow-y-auto space-y-5 px-4 py-6 sm:px-6" aria-live="polite">
                    {opening && <p className="text-sm text-muted-foreground">Opening conversation…</p>}
                    {messages.map((msg, i) => (
                        <div key={msg._id || i} className={`flex animate-fade-up ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                            <div className={`flex items-end gap-2.5 max-w-[88%] sm:max-w-[78%] ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                                {msg.role === "assistant" && (
                                    <div className="w-8 h-8 rounded-full bg-gradient-primary flex items-center justify-center shrink-0 shadow-soft" aria-hidden="true">
                                        <Sparkles className="w-4 h-4 text-primary-foreground" />
                                    </div>
                                )}
                                <div className={`px-4 py-3 rounded-3xl whitespace-pre-wrap leading-relaxed text-[0.95rem] ${msg.role === "user" ? "bg-gradient-primary text-primary-foreground rounded-br-md shadow-soft" : "bg-card-alt text-foreground rounded-bl-md border border-border/60"}`}>
                                    <span className="sr-only">{msg.role === "user" ? "You: " : "Lumina: "}</span>
                                    {msg.content}
                                </div>
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex justify-start">
                            <div className="flex items-end gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-gradient-primary flex items-center justify-center shrink-0" aria-hidden="true"><Sparkles className="w-4 h-4 text-primary-foreground" /></div>
                                <div className="bg-card-alt border border-border/60 text-foreground px-4 py-3.5 rounded-3xl rounded-bl-md flex gap-1.5 items-center" role="status">
                                    <span className="sr-only">Lumina is thinking…</span>
                                    {[0, 1, 2].map((d) => (
                                        <span key={d} aria-hidden="true" className="h-2 w-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: `${d * 0.15}s` }} />
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Composer */}
                <div className="border-t border-border bg-background-alt p-3 sm:p-4">
                    {showSuggestions && (
                        <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Suggested messages">
                            {quickSuggestions.map((suggestion) => (
                                <button key={suggestion} type="button" onClick={() => handleSendMessage(suggestion)} disabled={isLoading} className="chip shrink-0 py-2">
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                    )}
                    <form className="flex items-center gap-2 rounded-full border border-input bg-card p-1.5 pl-5 shadow-soft focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-ring/20" onSubmit={(e) => { e.preventDefault(); handleSendMessage(input) }}>
                        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Share what's on your mind…" disabled={isLoading} maxLength={2000} aria-label="Message"
                            className="h-10 min-w-0 flex-1 bg-transparent text-[0.95rem] text-foreground outline-none placeholder:text-faint focus-visible:outline-none" />
                        <Button type="submit" size="icon" disabled={isLoading || !input.trim()} aria-label="Send message" className="h-11 w-11 shrink-0">
                            {isLoading ? <Loader className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="w-5 h-5" aria-hidden="true" />}
                        </Button>
                    </form>
                </div>
            </Card>

            {!showSuggestions && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested messages">
                    {quickSuggestions.map((suggestion) => (
                        <button key={suggestion} type="button" onClick={() => handleSendMessage(suggestion)} disabled={isLoading} className="chip">
                            {suggestion}
                        </button>
                    ))}
                </div>
            )}
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                {user ? "Your conversations are private to your account and stored encrypted. Counselors and administrators cannot read them." : <>Guest chats are not saved. <Link to="/login" className="font-bold text-primary underline">Sign in</Link> to keep and continue your conversations.</>}
            </p>
        </div>
    )

    if (!user) return chat
    return (
        <div className="grid gap-5 md:grid-cols-[17rem_1fr]">
            <ConversationList items={conversations} activeId={activeId} onOpen={openChat} onNew={newChat} onDelete={deleteChat} loading={listLoading} />
            {chat}
        </div>
    )
}

