import type { ElementType, ReactNode } from 'react';

interface ContainerProps {
  children: ReactNode;
  /** Element to render — keeps semantics flexible (div, section, header…). */
  as?: ElementType;
  className?: string;
}

/**
 * Centres content on the shared measure and applies the page gutter.
 * Uses the `.page` class so the navbar lines up with the body copy.
 */
export default function Container({
  children,
  as: Tag = 'div',
  className = '',
}: ContainerProps) {
  return <Tag className={['page', className].filter(Boolean).join(' ')}>{children}</Tag>;
}
