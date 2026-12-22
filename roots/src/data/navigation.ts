import type { FooterColumn, NavItem } from '../types/navigation';

/** Right-hand side of the navigation bar. */
export const primaryNav: NavItem[] = [
  { label: 'Explore', to: '/explore' },
  { label: 'Search', to: '/search' },
  { label: 'Inventory', to: '/inventory' },
  { label: 'Corroborate', to: '/corroborate' },
  { label: 'Libraries', to: '/libraries' },
  { label: 'Contribute', to: '/contribute', emphasis: 'accent' },
  { label: 'Sign In', to: '/sign-in' },
];

/** Footer link groups. Kept separate from primaryNav so footer copy can evolve. */
export const footerColumns: FooterColumn[] = [
  {
    title: 'Platform',
    links: [
      { label: 'Explore', to: '/explore' },
      { label: 'Search', to: '/search' },
      { label: 'Inventory', to: '/inventory' },
      { label: 'Corroborate', to: '/corroborate' },
      { label: 'Libraries', to: '/libraries' },
    ],
  },
  {
    title: 'Community',
    links: [
      { label: 'Contribute', to: '/contribute' },
      { label: 'Sign In', to: '/sign-in' },
    ],
  },
];

/** Routes that are navigable from the nav but intentionally not built yet. */
export const upcomingRoutes: NavItem[] = [
  { label: 'Explore', to: '/explore' },
  { label: 'Search', to: '/search' },
  { label: 'Inventory', to: '/inventory' },
  { label: 'Corroborate', to: '/corroborate' },
  { label: 'Libraries', to: '/libraries' },
  { label: 'Contribute', to: '/contribute' },
  { label: 'Sign In', to: '/sign-in' },
];
