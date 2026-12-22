/** Shared navigation types used by the navbar, footer and routes. */

export interface NavItem {
  /** Human readable label shown in the UI. */
  label: string;
  /** Route the item points at. */
  to: string;
  /** Optional emphasis style for the primary call to action. */
  emphasis?: 'default' | 'accent';
}

export interface FooterColumn {
  title: string;
  links: NavItem[];
}
