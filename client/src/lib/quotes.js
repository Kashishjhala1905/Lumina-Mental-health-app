// Curated wellbeing quotes for the homepage hero.
// - Quotations are limited to ones with a known published source (noted in `source`).
//   Popular quotes with disputed or misattributed origins were deliberately left out.
// - Entries by "Lumina" are original messages written for this app.
// - Nothing here suggests positivity alone can treat a mental-health condition; several entries
//   encourage reaching out for support.

export const QUOTES = [
    // Hope
    { text: "Hope is the thing with feathers that perches in the soul.", author: "Emily Dickinson", source: "“Hope” is the thing with feathers", topic: "Hope" },
    { text: "Although the world is full of suffering, it is full also of the overcoming of it.", author: "Helen Keller", source: "Optimism (1903)", topic: "Resilience" },
    { text: "There is a crack, a crack in everything. That's how the light gets in.", author: "Leonard Cohen", source: "Anthem (1992)", topic: "Hope" },
    { text: "Let everything happen to you: beauty and terror. Just keep going. No feeling is final.", author: "Rainer Maria Rilke", source: "Book of Hours (trans. Barrows & Macy)", topic: "Spirituality" },

    // Courage & resilience
    { text: "Courage doesn't always roar. Sometimes courage is the quiet voice at the end of the day saying, “I will try again tomorrow.”", author: "Mary Anne Radmacher", topic: "Courage" },
    { text: "You gain strength, courage and confidence by every experience in which you really stop to look fear in the face.", author: "Eleanor Roosevelt", source: "You Learn by Living (1960)", topic: "Courage" },
    { text: "You may not control all the events that happen to you, but you can decide not to be reduced by them.", author: "Maya Angelou", source: "Letter to My Daughter (2008)", topic: "Resilience" },
    { text: "I am not afraid of storms, for I am learning how to sail my ship.", author: "Louisa May Alcott", source: "Little Women", topic: "Personal growth" },
    { text: "The best way out is always through.", author: "Robert Frost", source: "A Servant to Servants (1914)", topic: "Resilience" },
    { text: "Not everything that is faced can be changed, but nothing can be changed until it is faced.", author: "James Baldwin", source: "As Much Truth As One Can Bear (1962)", topic: "Courage" },

    // Self-acceptance & growth
    { text: "The curious paradox is that when I accept myself just as I am, then I can change.", author: "Carl Rogers", source: "On Becoming a Person (1961)", topic: "Self-acceptance" },

    // Freedom
    { text: "Everything can be taken from a man but one thing: the last of the human freedoms — to choose one's attitude in any given set of circumstances, to choose one's own way.", author: "Viktor E. Frankl", source: "Man's Search for Meaning", topic: "Freedom" },
    { text: "I am no bird; and no net ensnares me: I am a free human being with an independent will.", author: "Charlotte Brontë", source: "Jane Eyre", topic: "Freedom" },

    // Love
    { text: "Darkness cannot drive out darkness; only light can do that. Hate cannot drive out hate; only love can do that.", author: "Martin Luther King Jr.", source: "Strength to Love (1963)", topic: "Love" },

    // Mindfulness
    { text: "You can't stop the waves, but you can learn to surf.", author: "Jon Kabat-Zinn", source: "Wherever You Go, There You Are (1994)", topic: "Mindfulness" },
    { text: "Feelings come and go like clouds in a windy sky. Conscious breathing is my anchor.", author: "Thich Nhat Hanh", source: "Stepping into Freedom", topic: "Mindfulness" },

    // Mental-health awareness
    { text: "Anything that's human is mentionable, and anything that is mentionable can be more manageable.", author: "Fred Rogers", source: "The World According to Mister Rogers", topic: "Mental-health awareness" },

    // Original Lumina messages
    { text: "You don't have to have it all figured out to take one gentle next step.", author: "Lumina", topic: "Motivation" },
    { text: "Rest is not a reward you have to earn. It's something you're allowed.", author: "Lumina", topic: "Emotional wellbeing" },
    { text: "Asking for help is a sign of strength, never of weakness.", author: "Lumina", topic: "Mental-health awareness" },
    { text: "Your feelings are valid, even the ones that are hard to name.", author: "Lumina", topic: "Emotional wellbeing" },
    { text: "Healing isn't a straight line. A hard day doesn't erase the progress you've made.", author: "Lumina", topic: "Resilience" },
    { text: "Be as kind to yourself as you would be to someone you love.", author: "Lumina", topic: "Love" },
    { text: "Joy is often small: warm tea, a favourite song, a slow breath. Notice it when it visits.", author: "Lumina", topic: "Happiness" },
    { text: "Progress, not perfection. Every small step you take for your mind matters.", author: "Lumina", topic: "Personal growth" },
    { text: "It's okay not to be okay, and it's okay to reach out when you're not.", author: "Lumina", topic: "Mental-health awareness" },
    { text: "You are so much more than your hardest day.", author: "Lumina", topic: "Self-acceptance" },
    { text: "Look for one good thing today. It doesn't have to be big to be real.", author: "Lumina", topic: "Positivity" },
]

// One quote per page load: stays the same while you move around the app (and across re-renders),
// and a fresh one is chosen on the next visit / full refresh.
let sessionPick = null

export function pickQuoteIndex() {
    if (sessionPick === null) sessionPick = Math.floor(Math.random() * QUOTES.length)
    return sessionPick
}

/** Next random quote, never the same as the current one (used by the "Another thought" button). */
export function nextQuoteIndex(current) {
    if (QUOTES.length < 2) return current
    let next = current
    while (next === current) next = Math.floor(Math.random() * QUOTES.length)
    sessionPick = next
    return next
}
