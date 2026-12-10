import {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import clsx from 'clsx';
import styles from './Scroll.module.css';

export interface ScrollTab {
  label: ReactNode;
  onSelect: () => void;
}

export interface ScrollHandle {
  open: () => void;
  close: () => void;
  toggle: () => void;
  /** Сворачивает свиток, выполняет `change` и разворачивает его уже с новым содержимым. */
  reroll: (change: () => void) => void;
}

export interface ScrollProps {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  collapsible?: boolean;
  /** Растягивает лист на всю доступную высоту, контент скроллится внутри. */
  fill?: boolean;
  actions?: ReactNode;
  /** Ярлык под названием: сворачивает свиток и разворачивает его с другим содержимым. */
  tab?: ScrollTab;
  /** Закреплённая полоса внизу листа (не прокручивается вместе с содержимым). */
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  ref?: Ref<ScrollHandle>;
}

function scrollDuration(): number {
  if (typeof window === 'undefined') {
    return 0;
  }
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--motion-scroll');
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  // Токен задан в мс («560ms»), но после минификации может прийти в секундах.
  return raw.trim().endsWith('ms') ? value : value * 1000;
}

function canAnimate(element: HTMLElement | null): element is HTMLElement {
  return element !== null && typeof element.animate === 'function' && scrollDuration() > 0;
}

export function Scroll({
  title,
  children,
  defaultOpen = true,
  collapsible = true,
  fill = false,
  actions,
  tab,
  footer,
  className,
  bodyClassName,
  ref,
}: ScrollProps) {
  const [open, setOpen] = useState(defaultOpen);
  const rootRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const pendingRef = useRef<'open' | null>(null);
  const busyRef = useRef(false);
  const rerolledRef = useRef(false);
  const [rerollTick, setRerollTick] = useState(0);

  const setRolling = (rolling: boolean) => {
    if (rootRef.current) {
      rootRef.current.dataset.rolling = rolling ? 'true' : 'false';
    }
  };

  const unroll = useCallback(() => {
    const sheet = sheetRef.current;
    animationRef.current?.cancel();
    animationRef.current = null;
    // Мерить конечную высоту нужно в обычном (растянутом) состоянии листа.
    // Это layout-эффект, до отрисовки, — пользователь этого кадра не видит.
    sheet?.style.removeProperty('height');
    setRolling(false);
    if (!canAnimate(sheet)) {
      busyRef.current = false;
      return;
    }
    const height = sheet.getBoundingClientRect().height;
    setRolling(true);
    // Пока анимация не стартовала (первый кадр), высоту держит инлайн-стиль —
    // иначе лист мелькнул бы целиком.
    sheet.style.height = '0px';
    const animation = sheet.animate([{ height: '0px' }, { height: `${height}px` }], {
      duration: scrollDuration(),
      easing: 'cubic-bezier(0.3, 0.1, 0.2, 1)',
    });
    animationRef.current = animation;
    const finish = () => {
      sheet.style.removeProperty('height');
      setRolling(false);
    };
    animation.onfinish = () => {
      animationRef.current = null;
      busyRef.current = false;
      finish();
    };
    animation.oncancel = finish;
  }, []);

  useLayoutEffect(() => {
    if (open) {
      if (pendingRef.current === 'open') {
        pendingRef.current = null;
        unroll();
      }
    } else {
      // Свиток уже закрыт в DOM — теперь можно снять анимацию и флаг «катится».
      animationRef.current?.cancel();
      animationRef.current = null;
      sheetRef.current?.style.removeProperty('height');
      setRolling(false);
    }
  }, [open, unroll]);

  const rollUp = useCallback((done: () => void) => {
    const sheet = sheetRef.current;
    if (!canAnimate(sheet)) {
      done();
      return;
    }
    const height = sheet.getBoundingClientRect().height;
    setRolling(true);
    // Держим текущую высоту, пока анимация не стартовала (см. unroll).
    sheet.style.height = `${height}px`;
    const animation = sheet.animate([{ height: `${height}px` }, { height: '0px' }], {
      duration: scrollDuration() * 0.8,
      easing: 'cubic-bezier(0.5, 0, 0.7, 0.4)',
      fill: 'forwards',
    });
    animationRef.current = animation;
    // Флаг «катится» не снимаем здесь: у растянутого свитка лист сразу
    // растянулся бы обратно и мелькнул целиком до того, как React закроет
    // свиток. Его снимают уже после закрытия (или unroll при reroll).
    animation.onfinish = () => done();
  }, []);

  const openScroll = useCallback(() => {
    if (busyRef.current || open) {
      return;
    }
    busyRef.current = true;
    pendingRef.current = 'open';
    setOpen(true);
  }, [open]);

  const closeScroll = useCallback(() => {
    if (busyRef.current || !open) {
      return;
    }
    busyRef.current = true;
    rollUp(() => {
      busyRef.current = false;
      setOpen(false);
    });
  }, [open, rollUp]);

  const reroll = useCallback(
    (change: () => void) => {
      if (busyRef.current) {
        return;
      }
      busyRef.current = true;
      if (open) {
        rollUp(() => {
          change();
          rerolledRef.current = true;
          setRerollTick((tick) => tick + 1);
        });
      } else {
        change();
        pendingRef.current = 'open';
        setOpen(true);
      }
    },
    [open, rollUp],
  );

  useLayoutEffect(() => {
    if (rerolledRef.current) {
      rerolledRef.current = false;
      unroll();
    }
  }, [rerollTick, unroll]);

  const toggle = useCallback(() => (open ? closeScroll() : openScroll()), [open, closeScroll, openScroll]);

  useImperativeHandle(ref, () => ({ open: openScroll, close: closeScroll, toggle, reroll }), [
    openScroll,
    closeScroll,
    toggle,
    reroll,
  ]);

  return (
    <section
      ref={rootRef}
      className={clsx(styles.scroll, fill && styles.fill, className)}
      data-state={open ? 'open' : 'closed'}
      data-rolling="false"
    >
      <header className={styles.rod}>
        <span className={clsx(styles.knob, styles.knobLeft)} aria-hidden="true" />
        <div className={styles.rodPaper}>
          {collapsible ? (
            <button type="button" className={styles.titleButton} onClick={toggle} aria-expanded={open}>
              <h2 className={styles.title}>{title}</h2>
            </button>
          ) : (
            <h2 className={styles.title}>{title}</h2>
          )}
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
        <span className={clsx(styles.knob, styles.knobRight)} aria-hidden="true" />
      </header>

      {tab && (
        <button type="button" className={styles.tab} onClick={() => reroll(tab.onSelect)} disabled={!open}>
          {tab.label}
        </button>
      )}

      <div ref={sheetRef} className={styles.sheet} inert={!open}>
        <div className={clsx(styles.paper, bodyClassName)}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>

      <div className={styles.bottomRod} aria-hidden="true">
        <span className={clsx(styles.knob, styles.knobSmall, styles.knobLeft)} />
        <span className={styles.bottomRodPaper} />
        <span className={clsx(styles.knob, styles.knobSmall, styles.knobRight)} />
      </div>
    </section>
  );
}
