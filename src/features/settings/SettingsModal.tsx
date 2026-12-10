import type { CSSProperties } from 'react';
import { useSettings } from './useSettings';
import { THEMES } from './themes';
import { CodexAdminSection } from '@/features/codex/CodexAdminSection';
import { Modal } from '@/shared/ui/Modal/Modal';
import { Tabs } from '@/shared/ui/Tabs/Tabs';
import { Button } from '@/shared/ui/Button/Button';
import styles from './SettingsModal.module.css';

export function SettingsModal() {
  const { settingsOpen, closeSettings, theme, setTheme, motion, setMotion, scale, setScale } =
    useSettings();

  return (
    <Modal open={settingsOpen} onClose={closeSettings} title="Настройки" size="md">
      <div className={styles.section}>
        <h3 className={styles.heading}>Тема деревни</h3>
        <div className={styles.themeGrid} role="radiogroup" aria-label="Тема оформления">
          {THEMES.map((item) => (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={theme === item.value}
              className={styles.themeCard}
              data-active={theme === item.value}
              onClick={() => setTheme(item.value)}
              style={{
                '--swatch-bg': item.colors[0],
                '--swatch-rod': item.colors[1],
                '--swatch-accent': item.colors[2],
              } as CSSProperties}
            >
              <span className={styles.themeSwatch} aria-hidden="true">
                <span className={styles.themeKanji}>{item.kanji}</span>
              </span>
              <span className={styles.themeLabel}>{item.label}</span>
              <span className={styles.themeNote}>{item.note}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.heading}>Анимации</h3>
        <Tabs
          ariaLabel="Анимации"
          value={motion}
          onChange={setMotion}
          items={[
            { value: 'on', label: 'Включены' },
            { value: 'off', label: 'Выключены' },
          ]}
        />
      </div>

      <div className={styles.section}>
        <h3 className={styles.heading}>Масштаб интерфейса</h3>
        <div className={styles.scaleRow}>
          <Button size="sm" variant="ghost" onClick={() => setScale(scale - 0.1)} aria-label="Уменьшить">
            −
          </Button>
          <input
            type="range"
            min={0.8}
            max={1.2}
            step={0.05}
            value={scale}
            onChange={(event) => setScale(Number(event.target.value))}
            aria-label="Масштаб интерфейса"
            className={styles.range}
          />
          <Button size="sm" variant="ghost" onClick={() => setScale(scale + 0.1)} aria-label="Увеличить">
            +
          </Button>
          <span className={styles.scaleValue}>{Math.round(scale * 100)}%</span>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.heading}>Админ Кодекса</h3>
        <CodexAdminSection />
      </div>
    </Modal>
  );
}
