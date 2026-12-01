export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'dmv-ca-quiz.theme'

export function loadTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Fall back to the system preference when storage is unavailable.
  }
  return prefersDark() ? 'dark' : 'light'
}

function prefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    // Environments without matchMedia (such as jsdom) get the light theme.
    return false
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
}

export function saveTheme(theme: Theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Keep the choice for this visit when browser storage is unavailable.
  }
}
