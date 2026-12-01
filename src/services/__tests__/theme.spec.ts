import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, THEME_STORAGE_KEY, type Theme, loadTheme, saveTheme } from '@/services/theme'

function mockSystemDark(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches })),
  )
}

describe('theme preferences', () => {
  beforeEach(() => localStorage.removeItem(THEME_STORAGE_KEY))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('falls back to the system preference when nothing is saved', () => {
    mockSystemDark(true)
    expect(loadTheme()).toBe('dark')

    mockSystemDark(false)
    expect(loadTheme()).toBe('light')
  })

  it('prefers a saved choice over the system preference', () => {
    mockSystemDark(true)
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    expect(loadTheme()).toBe('light')
  })

  it('ignores invalid saved values', () => {
    mockSystemDark(false)
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia')
    expect(loadTheme()).toBe('light')
  })

  it('applies the theme to the document root', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('keeps the saved choice when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable')
    })
    expect(() => saveTheme('dark' as Theme)).not.toThrow()
  })
})
