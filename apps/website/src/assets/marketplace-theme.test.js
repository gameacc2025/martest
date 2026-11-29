import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()
const website = (path) => readFileSync(resolve(root, 'apps/website', path), 'utf8')
const shared = (path) => readFileSync(resolve(root, 'packages/shared-ui', path), 'utf8')

const theme = website('src/assets/marketplace-theme.scss')
const sharedTheme = shared('assets/design-system/newtemp-reference.scss')
const primevueTheme = shared('theme.js')
const entry = website('src/main.js')
const loader = website('index.html')
const home = website('src/pages/public/Home.vue')
const layout = website('src/layouts/PublicLayout.vue')
const inquiries = website('src/pages/public/MyInquiries.vue')
const notifications = website('src/pages/public/Notifications.vue')
const productDetails = website('src/pages/public/ProductDetails.vue')


function relativeLuminance(hex) {
  const channels = hex.slice(1).match(/.{2}/g).map((part) => parseInt(part, 16) / 255)
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

function contrastRatio(foreground, background) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

describe('Website visual system — latest owner-supplied prototype', () => {
  it('keeps muted and placeholder text at WCAG AA contrast in both themes', () => {
    expect(contrastRatio('#536B83', '#F0F7FA')).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio('#64748B', '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio('#8FA6BC', '#122438')).toBeGreaterThanOrEqual(4.5)
  })
  it('uses the shared Website-approved light/dark tokens as the only root palette source', () => {
    expect(entry).toContain("import './assets/marketplace-theme.scss'")
    expect(entry).toContain("import '@telecom/shared-ui/assets/design-system/newtemp-reference.scss'")
    expect(entry.indexOf("marketplace-theme.scss")).toBeLessThan(entry.indexOf("newtemp-reference.scss"))
    for (const color of [
      '#22D3EE', '#06B6D4', '#0891B2', '#0E7490', '#155E75', '#164E63', '#6366F1', '#4F46E5', '#4338CA', '#818CF8', '#A5B4FC', '#8B5CF6', '#7C3AED', '#A78BFA',
      '#0A1625', '#122438', '#F0F7FA', '#F0FDFF', '#F1F5F9', '#DCE8EF',
      '#102A43', '#536B83', '#94A3B8', '#0D1B2A', '#193149', '#172B40',
      '#24394D', '#F0F9FF', '#9FB3C8', '#71869B'
    ]) expect(sharedTheme).toContain(color)
    expect(sharedTheme).toContain(':root.app-dark')
    expect(sharedTheme).toContain('--p-primary-color: #0E7490 !important')
    expect(sharedTheme).toContain('--p-primary-color: #22D3EE !important')
    expect(sharedTheme).toContain('--p-red-500: #EF4444 !important')
    expect(primevueTheme).toContain("color:'#0E7490',contrastColor:'#FFFFFF',hoverColor:'#155E75',activeColor:'#164E63'")
    expect(primevueTheme).toContain("color:'#22D3EE',contrastColor:'#083344',hoverColor:'#06B6D4',activeColor:'#06B6D4'")
    expect(theme).not.toMatch(/^\s*:root(?:\.app-dark)?\s*\{/m)
  })

  it('styles the real public header and all public page surfaces with the prototype tokens', () => {
    expect(layout).toContain('class="public-header"')
    expect(layout).toContain('public-theme-toggle')
    expect(layout).toContain('class="tm-btn tm-btn--accent public-rfq-link"')
    expect(sharedTheme).toContain('--primary-color: #0E7490')
    expect(sharedTheme).toContain('--surface-ground: #F0F7FA')
    expect(sharedTheme).toContain('--p-red-500: #EF4444 !important')
    expect(theme).toContain('.public-shell .public-utility-bar')
    expect(theme).toContain('.public-shell .public-header')
    expect(theme).toContain('.public-shell .public-logo-symbol')
    expect(theme).toContain('.public-shell .public-nav-link-active')
    expect(theme).toContain('.public-shell .public-footer')
    expect(theme).toContain('.public-notification-badge { background: var(--ds-primary-button); color: var(--ds-primary-button-text)')
    expect(theme).toContain('.public-footer-link:hover { color: var(--ds-color-primary); }')
    expect(theme).toContain('.reference-home .hero .ha:hover { background: var(--ds-primary-button); color: var(--ds-primary-button-text); }')
    expect(theme).toContain('.reference-home .stats .st b { color: var(--ds-color-primary-text); }')
    expect(theme).toContain('.reference-home')
    expect(theme).toContain('.reference-products')
    expect(theme).toContain('.reference-categories')
  })

  it('uses valid CSS color-mix declarations for translucent brand tokens', () => {
    expect(theme).not.toMatch(/rgba\(var\(--ds-/)
    expect(theme).toContain('color-mix(in srgb, var(--ds-brand-primary) 16%, transparent)')
    expect(theme).toContain('color-mix(in srgb, var(--ds-color-brand-dark) 76%, transparent)')
    expect(theme).toContain('color-mix(in srgb, var(--ds-color-primary) 52%, transparent)')
  })

  it('removes legacy teal and fixed white surfaces from public operational pages', () => {
    expect(inquiries).not.toContain('#01bec2')
    expect(inquiries).not.toContain('#01BEC2')
    expect(notifications).not.toContain('#087f7818')
    expect(notifications).not.toContain('background:#fff')
    expect(notifications).toContain('var(--ds-color-primary-soft)')
    expect(productDetails).not.toContain('#0c8a6e')
    expect(productDetails).not.toContain('#a72727')
    expect(productDetails).toContain('background: var(--ds-card-bg)')
  })

  it('uses the network-transmission loader and animated cyan/violet fiber hero from the prototype', () => {
    expect(loader).toContain('background: #060D17')
    expect(loader).toContain('fiber-loader-svg')
    expect(loader).toContain('fiber-flow--cyan')
    expect(loader).toContain('fiber-flow--violet')
    expect(loader).toContain('stroke-dasharray: 12 42')
    expect(loader).toContain('animation-duration: 4.8s !important')
    expect(loader).not.toContain('wait-text')
    expect(loader).not.toContain('لطفا منتظر بمانید...')
    expect(loader).toContain('aria-label="در حال بارگذاری"')
    expect(loader).toContain('#22D3EE')
    expect(loader).toContain('#8B5CF6')
    expect(home).toContain('class="hero-bg-network"')
    expect(home).toContain('class="fiber-wave fiber-wave--cyan"')
    expect(home).toContain('class="fiber-wave fiber-wave--violet"')
    expect(theme).toContain('@media (prefers-reduced-motion: reduce)')
    expect(theme).toContain('fiber-network-glow 4.8s')
    expect(theme).toContain('hero-copy-enter .65s')
    expect(theme).toContain('hero-feature-float 7s')
    expect(theme).not.toContain('.public-shell *,')
  })
})
