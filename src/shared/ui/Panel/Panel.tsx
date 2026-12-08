import type { ReactNode } from 'react';
import { Scroll } from '../Scroll/Scroll';

export interface PanelProps {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Лист растягивается на высоту колонки, содержимое прокручивается внутри. */
  scroll?: boolean;
  footer?: ReactNode;
  defaultOpen?: boolean;
}

/**
 * Панель страницы. Во всём приложении панели выглядят как свитки — единый
 * стиль с листом персонажа.
 */
export function Panel({
  title,
  actions,
  children,
  className,
  bodyClassName,
  scroll = false,
  footer,
  defaultOpen,
}: PanelProps) {
  return (
    <Scroll
      title={title}
      actions={actions}
      footer={footer}
      fill={scroll}
      defaultOpen={defaultOpen}
      className={className}
      bodyClassName={bodyClassName}
    >
      {children}
    </Scroll>
  );
}
