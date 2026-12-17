/**
 * Compatibility layer: exposes the small react-router-dom API surface this app
 * was built against, implemented on top of @tanstack/react-router (the project's
 * fixed router). New code should use @tanstack/react-router directly.
 */
import {
  Link as TanLink,
  Outlet,
  useLocation as useTanLocation,
  useMatchRoute,
  useNavigate as useTanNavigate,
  useParams as useTanParams,
  useRouterState,
} from '@tanstack/react-router';
import { forwardRef, useEffect, type CSSProperties, type ReactNode } from 'react';

/* ---------- Link ---------- */
export interface LinkProps {
  to: string;
  replace?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onFocus?: (e: React.FocusEvent<HTMLAnchorElement>) => void;
  onBlur?: (e: React.FocusEvent<HTMLAnchorElement>) => void;
  onMouseEnter?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onMouseLeave?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  'aria-label'?: string;
  'aria-current'?: 'page' | undefined;
  title?: string;
  id?: string;
  role?: string;
  target?: string;
  rel?: string;
  download?: boolean;
  tabIndex?: number;
}

function splitTo(to: string): { to: string; search?: Record<string, string>; hash?: string } {
  const [pathAndSearch, hash] = to.split('#');
  const qIndex = pathAndSearch.indexOf('?');
  if (qIndex === -1) return { to: pathAndSearch, hash };
  const path = pathAndSearch.slice(0, qIndex);
  const search = Object.fromEntries(new URLSearchParams(pathAndSearch.slice(qIndex + 1)));
  return { to: path, search, hash };
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ to, replace, children, ...rest }, ref) {
  const parsed = splitTo(to);
  return (
    <TanLink
      ref={ref}
      to={parsed.to as never}
      search={parsed.search as never}
      hash={parsed.hash}
      replace={replace}
      {...(rest as object)}
    >
      {children}
    </TanLink>
  );
});

/* ---------- NavLink (function className / children with isActive) ---------- */
type NavLinkRender = { isActive: boolean; isPending: boolean; isTransitioning: boolean };

interface NavLinkProps extends Omit<LinkProps, 'className' | 'children'> {
  end?: boolean;
  className?: string | ((state: NavLinkRender) => string | undefined);
  children?: ReactNode | ((state: NavLinkRender) => ReactNode);
}

export function NavLink({ to, end, className, children, ...rest }: NavLinkProps) {
  const matchRoute = useMatchRoute();
  // Re-render on every location change so isActive stays current.
  useRouterState({ select: (s) => s.location.href });
  const parsed = splitTo(to);
  const match = matchRoute({ to: parsed.to as never, fuzzy: !end });
  const state: NavLinkRender = { isActive: !!match, isPending: false, isTransitioning: false };
  const cls = typeof className === 'function' ? className(state) : className;
  const kids = typeof children === 'function' ? children(state) : children;
  return (
    <TanLink ref={undefined} to={parsed.to as never} search={parsed.search as never} hash={parsed.hash} className={cls} aria-current={state.isActive ? 'page' : undefined} {...rest}>
      {kids}
    </TanLink>
  );
}

/* ---------- Navigate (declarative redirect) ---------- */
export function Navigate({ to, replace }: { to: string; replace?: boolean; state?: unknown }) {
  const navigate = useTanNavigate();
  // Navigate once per target; TanStack's <Navigate> re-fires when `search` is a fresh object.
  useEffect(() => {
    const parsed = splitTo(to);
    void navigate({ to: parsed.to as never, search: parsed.search as never, hash: parsed.hash, replace });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return null;
}

// `state` is accepted on Link/Navigate for API compatibility but dropped:
// TanStack Router types history state strictly and this app never reads it.

/* ---------- useNavigate ---------- */
export function useNavigate() {
  const navigate = useTanNavigate();
  return (to: string | number, options?: { replace?: boolean; state?: unknown }) => {
    if (typeof to === 'number') {
      window.history.go(to);
      return;
    }
    const parsed = splitTo(to);
    void navigate({
      to: parsed.to as never,
      search: parsed.search as never,
      hash: parsed.hash,
      replace: options?.replace,
      state: options?.state as never,
    });
  };
}

/* ---------- useLocation ---------- */
export function useLocation() {
  const loc = useTanLocation();
  return {
    pathname: loc.pathname,
    search: loc.searchStr,
    hash: loc.hash ? `#${loc.hash}` : '',
    state: loc.state,
    key: loc.href,
  };
}

/* ---------- useParams ---------- */
export function useParams<T extends Record<string, string> = Record<string, string>>(): Partial<T> {
  return useTanParams({ strict: false } as never) as Partial<T>;
}

/* ---------- useSearchParams ---------- */
type SearchInit = URLSearchParams | Record<string, string> | ((prev: URLSearchParams) => URLSearchParams | Record<string, string>);

export function useSearchParams(): [URLSearchParams, (next: SearchInit, opts?: { replace?: boolean }) => void] {
  const loc = useTanLocation();
  const navigate = useTanNavigate();
  const params = new URLSearchParams(loc.searchStr);
  const setParams = (next: SearchInit, opts?: { replace?: boolean }) => {
    const resolved = typeof next === 'function' ? next(new URLSearchParams(loc.searchStr)) : next;
    const entries = resolved instanceof URLSearchParams ? Object.fromEntries(resolved) : resolved;
    void navigate({ to: '.', search: entries as never, replace: opts?.replace });
  };
  return [params, setParams];
}

export { Outlet };
