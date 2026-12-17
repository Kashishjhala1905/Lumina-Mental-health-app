// Non-component chart helpers (kept separate from ChartKit.jsx for fast refresh).
import { useContext } from "react"
import { ThemeContext } from "@/context/ThemeContext"
import { CATEGORY_STYLE } from "@/components/victim-support/vsConstants"

export { CATEGORY_STYLE }
export const CATEGORY_BANDS = [
    { name: "Low Concern", y1: 0, y2: 25 },
    { name: "Moderate Concern", y1: 25, y2: 50 },
    { name: "High Concern", y1: 50, y2: 70 },
    { name: "Urgent Support Needed", y1: 70, y2: 100 },
]

// Navy + lavender chart themes matching the mascot: lilac + muted pink series. Max 2 series per chart.
export const THEMES = {
    light: {
        surface: "#ffffff",
        series: ["#7c4dd6", "#c2457f"],
        grid: "#eee8f6",
        axis: "#d6cce6",
        muted: "#5e5577",
        text: "#1e1a33",
        tooltipBg: "#ffffff",
        tooltipBorder: "rgba(30,26,51,0.12)",
    },
    dark: {
        surface: "#161329",
        series: ["#b69cf0", "#e8a0c4"],
        grid: "#2a2445",
        axis: "#3a3260",
        muted: "#c9bedb",
        text: "#f5f0fa",
        tooltipBg: "#1c1735",
        tooltipBorder: "rgba(245,240,250,0.12)",
    },
}

export function useChartTheme() {
    const { darkMode } = useContext(ThemeContext)
    return THEMES[darkMode ? "dark" : "light"]
}

export const formatDay = (d) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" })
export const formatMonth = (m) => {
    const [y, mo] = String(m).split("-").map(Number)
    return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" })
}

