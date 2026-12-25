import { defineTheme } from '@astryxdesign/core/theme';

// ESPYRO Ground Control tokens mapped onto Astryx. The values live in index.css. Light mode only.
export const espyroTheme = defineTheme({
  name: 'espyro',
  tokens: {
    '--color-accent': 'var(--color-navy)',
    '--color-on-accent': 'var(--color-surface)',
    '--color-text-accent': 'var(--color-navy)',
    '--color-icon-accent': 'var(--color-navy)',
    '--color-accent-muted': 'var(--color-strip)',
    '--color-background-body': 'var(--color-paper)',
    '--color-background-surface': 'var(--color-surface)',
    '--color-background-card': 'var(--color-surface)',
    '--color-background-popover': 'var(--color-surface)',
    '--color-background-muted': 'var(--color-strip)',
    // SegmentedControl track and other neutral fills
    '--color-neutral': 'var(--color-strip)',
    '--color-track': 'var(--color-strip)',
    '--color-text-primary': 'var(--color-ink)',
    '--color-text-secondary': 'var(--color-muted)',
    '--color-icon-primary': 'var(--color-hangar)',
    '--color-icon-secondary': 'var(--color-muted)',
    '--color-border': 'var(--color-chart)',
    '--color-border-emphasized': 'var(--color-navy)',
    '--color-border-control': 'var(--color-field)',
    '--color-success': 'var(--color-ready)',
    '--color-warning': 'var(--color-warn)',
    '--color-error': 'var(--color-danger)',
    '--shadow-low': 'var(--shadow-rest)',
    '--shadow-med': 'var(--shadow-raised)',
    '--shadow-high': 'var(--shadow-overlay)',
    '--radius-inner': '10px',
    '--radius-element': 'var(--radius-field)',
    '--radius-container': 'var(--radius-panel)',
    '--radius-page': 'var(--radius-tile)',
    // 44px minimum touch target, every size
    '--size-element-sm': '44px',
    '--size-element-md': '44px',
    '--size-element-lg': '48px',
    '--font-family-body': '"Inter", system-ui, sans-serif',
    '--font-family-heading': '"Sora", "Inter", system-ui, sans-serif',
    '--font-family-code': '"IBM Plex Mono", ui-monospace, monospace',
  },
  components: {
    // Signal yellow marks the one main action; navy stays the accent for links and focus
    button: {
      'variant:secondary': {
        backgroundColor: 'var(--color-surface)',
        color: 'var(--color-hangar)',
        border: '1.5px solid var(--color-chart)',
      },
      'variant:primary': {
        backgroundColor: 'var(--color-signal)',
        color: 'var(--color-ink)',
        border: '0',
      },
    },
  },
});
