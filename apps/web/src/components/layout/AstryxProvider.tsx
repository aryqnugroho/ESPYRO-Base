import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { LinkProvider } from '@astryxdesign/core/Link';
import { Theme } from '@astryxdesign/core/theme';
import { espyroTheme } from '../../styles/espyroTheme';

// Astryx renders links with href; React Router needs `to`, otherwise every click reloads the app
const RouterLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(
  ({ href = '', ...props }, ref) => <Link ref={ref} to={href} {...props} />,
);

export function AstryxProvider({ children }: { children: ReactNode }) {
  return (
    <Theme theme={espyroTheme} mode="light">
      <LinkProvider component={RouterLink}>{children}</LinkProvider>
    </Theme>
  );
}
