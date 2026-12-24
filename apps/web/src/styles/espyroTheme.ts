import { defineTheme } from '@astryxdesign/core/theme';

// ESPYRO Ground Control tokens (DESIGN.md) mapped onto Astryx. Light mode only.
export const espyroTheme = defineTheme({
  name: 'espyro',
  tokens: {
    '--color-accent': '#16497b',
    '--color-on-accent': '#ffffff',
    '--color-text-accent': '#16497b',
    '--color-icon-accent': '#16497b',
    '--color-accent-muted': '#eaf0f6',
    '--color-background-body': '#f5f7fa',
    '--color-background-surface': '#ffffff',
    '--color-background-card': '#ffffff',
    '--color-background-popover': '#ffffff',
    '--color-background-muted': '#eaf0f6',
    // SegmentedControl track and other neutral fills
    '--color-neutral': '#eaf0f6',
    '--color-track': '#eaf0f6',
    '--color-text-primary': '#0e1621',
    '--color-text-secondary': '#4a6684',
    '--color-icon-primary': '#0a1e33',
    '--color-icon-secondary': '#4a6684',
    '--color-border': '#c9d4e0',
    '--color-border-emphasized': '#16497b',
    '--color-border-control': '#c9d4e0',
    '--color-success': '#13653f',
    '--color-warning': '#9a3d0a',
    '--color-error': '#9b1c1c',
    '--radius-inner': '2px',
    '--radius-element': '3px',
    '--radius-container': '3px',
    '--radius-page': '3px',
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
        backgroundColor: '#ffffff',
        color: '#16497b',
        border: '1px solid #c9d4e0',
      },
      'variant:primary': {
        backgroundColor: '#f2c900',
        color: '#0e1621',
        border: '1px solid #d4b000',
      },
    },
  },
});
