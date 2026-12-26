import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import type { HintKind } from '../logic/progression'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

// ---------- Icons ----------

const paths = {
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
  chevron: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  check: 'M5 13l5 5L19 7',
  up: 'M12 19V5M5 12l7-7 7 7',
  dropArrow: 'M12 5v14M5 12l7 7 7-7',
  equal: 'M5 9h14M5 15h14',
  home: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z',
  history: 'M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5M12 8v4.5l3 2',
  list: 'M4 6h16M4 12h16M4 18h10',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  sheet: 'M5 3h14v18H5zM5 9h14M5 15h14M11 9v12',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  trash: 'M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  swap: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  sync: 'M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  spark: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  send: 'M5 12h13M13 6l6 6-6 6',
  scale: 'M5 4h14v16H5zM9 9a3 3 0 0 1 6 0M12 9l1.5-1.5',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
} as const

export type IconName = keyof typeof paths

export function Icon({ name, size = 24, stroke = 2.5, className }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'grip' ? 3.5 : stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx('flex-none', className)}
    >
      <path d={paths[name]} />
    </svg>
  )
}

// ---------- Buttons ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'light'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent font-extrabold',
  secondary: 'bg-control text-ink font-bold',
  ghost: 'border border-line-strong text-ink-soft font-bold bg-transparent',
  light: 'bg-ink-soft text-bg font-bold',
}

export function Button({
  variant = 'primary',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={cx(
        'min-h-[58px] px-[18px] rounded-2xl flex items-center justify-center gap-2.5 text-[17px] disabled:bg-raised disabled:text-faint disabled:border-0',
        'active:opacity-80 transition-opacity',
        variants[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function ButtonLink({ to, variant = 'primary', className, children }: { to: string; variant?: Variant; className?: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className={cx('min-h-[58px] px-[18px] rounded-2xl flex items-center justify-center gap-2.5 text-[17px] no-underline active:opacity-80', variants[variant], className)}
    >
      {children}
    </Link>
  )
}

// ---------- Layout ----------

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx('flex-none rounded-[18px] bg-surface border border-line', className)}>{children}</section>
}

export function RowLink({ to, title, sub, last }: { to: string; title: ReactNode; sub?: ReactNode; last?: boolean }) {
  return (
    <Link to={to} className={cx('w-full min-h-[66px] py-2.5 pr-3.5 pl-4 flex items-center gap-3 text-ink no-underline', !last && 'border-b border-line')}>
      <div className="flex-1 min-w-0">
        <div className="text-[17px] leading-[23px] font-semibold truncate">{title}</div>
        {sub && <div className="mt-0.5 text-sm leading-[19px] text-muted">{sub}</div>}
      </div>
      <span className="text-muted flex">
        <Icon name="chevron" size={20} />
      </span>
    </Link>
  )
}

export function Row({ title, sub, right, last }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; last?: boolean }) {
  return (
    <div className={cx('w-full min-h-[60px] py-2.5 pr-3.5 pl-4 flex items-center gap-3', !last && 'border-b border-line')}>
      <div className="flex-1 min-w-0">
        <div className="text-[17px] leading-[23px] font-semibold">{title}</div>
        {sub && <div className="mt-0.5 text-sm leading-[19px] text-muted">{sub}</div>}
      </div>
      {right}
    </div>
  )
}

/** Big title header used on tab screens. */
export function TabHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <header className="flex-none px-4 pt-3.5 pb-1.5 flex items-center justify-between">
      <h1 className="m-0 text-[34px] leading-[42px] font-extrabold tracking-[-0.8px]">{title}</h1>
      {right && <span className="text-base font-medium text-muted">{right}</span>}
    </header>
  )
}

/** Small header with a back or close button. */
export function BackHeader({ title, sub, to, icon = 'back', onBack }: { title: ReactNode; sub?: ReactNode; to?: string; icon?: 'back' | 'close'; onBack?: () => void }) {
  const navigate = useNavigate()
  return (
    <header className="flex-none flex items-center h-[52px] pr-4 pl-1">
      <button
        type="button"
        aria-label={icon === 'close' ? 'Close' : 'Back'}
        onClick={() => (onBack ? onBack() : to ? navigate(to) : navigate(-1))}
        className="w-12 h-12 flex items-center justify-center text-muted"
      >
        <Icon name={icon} />
      </button>
      <h1 className="m-0 flex-1 text-xl font-bold truncate">{title}</h1>
      {sub && <span className="text-base font-medium text-muted">{sub}</span>}
    </header>
  )
}

export function Steps({ step, of }: { step: number; of: number }) {
  return (
    <div role="img" aria-label={`Step ${step} of ${of}`} className="flex-none flex gap-1 px-4 pb-1.5">
      {Array.from({ length: of }, (_, i) => (
        <div key={i} className={cx('flex-1 h-1 rounded-sm', i < step ? 'bg-accent' : 'bg-control')} />
      ))}
    </div>
  )
}

export function Footer({ children }: { children: ReactNode }) {
  return <footer className="flex-none pt-2 px-4 flex flex-col gap-2 pb-safe">{children}</footer>
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cx('m-0 text-[15px] leading-5 font-semibold text-muted', className)}>{children}</h2>
}

export function TabBar() {
  const tabs: { to: string; label: string; icon: IconName }[] = [
    { to: '/', label: 'Home', icon: 'home' },
    { to: '/history', label: 'History', icon: 'history' },
    { to: '/program', label: 'Program', icon: 'list' },
    { to: '/you', label: 'You', icon: 'user' },
    { to: '/settings', label: 'Settings', icon: 'sliders' },
  ]
  return (
    <nav className="flex-none flex border-t border-line bg-surface px-2 pb-safe">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.to === '/'}
          className={({ isActive }) =>
            cx('flex-1 h-[60px] flex flex-col items-center justify-center gap-1 no-underline text-xs font-semibold', isActive ? 'text-accent' : 'text-muted')
          }
        >
          <Icon name={t.icon} size={25} stroke={2.2} />
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}

// ---------- Controls ----------

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="flex-none w-16 h-12 flex items-center justify-center">
      <span className={cx('relative w-[52px] h-8 rounded-full transition-colors', on ? 'bg-accent' : 'bg-control')}>
        <span className={cx('absolute top-1 w-6 h-6 rounded-full transition-all', on ? 'left-6 bg-on-accent' : 'left-1 bg-ink-soft')} />
      </span>
    </button>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex p-1 gap-1 rounded-[14px] bg-surface border border-line">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx('flex-1 h-12 rounded-[11px] text-base font-bold', o.value === value ? 'bg-control text-ink' : 'text-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Stepper({
  value,
  unit,
  onDown,
  onUp,
  lessLabel,
  moreLabel,
  size = 'big',
}: {
  value: ReactNode
  unit?: string
  onDown: () => void
  onUp: () => void
  lessLabel: string
  moreLabel: string
  size?: 'big' | 'small'
}) {
  const h = size === 'big' ? 'h-16' : 'h-[52px]'
  return (
    <div className="flex-1 min-w-0 flex items-center rounded-[14px] bg-raised">
      <button type="button" onClick={onDown} aria-label={lessLabel} className={cx('flex-none w-[54px] flex items-center justify-center text-ink', h)}>
        <Icon name="minus" stroke={3} />
      </button>
      <div className="flex-1 min-w-0 text-center">
        <div className={cx('font-extrabold', size === 'big' ? 'text-[34px] leading-9 tracking-[-1px]' : 'text-2xl')}>{value}</div>
        {unit && <div className="text-xs leading-[15px] font-semibold text-muted">{unit}</div>}
      </div>
      <button type="button" onClick={onUp} aria-label={moreLabel} className={cx('flex-none w-[54px] flex items-center justify-center text-ink', h)}>
        <Icon name="plus" stroke={3} />
      </button>
    </div>
  )
}

const hintStyle: Record<HintKind, { box: string; icon: IconName }> = {
  up: { box: 'bg-up-bg border-up-line text-up', icon: 'up' },
  keep: { box: 'bg-raised border-line-strong text-ink-soft', icon: 'equal' },
  drop: { box: 'bg-drop-bg border-drop-line text-drop', icon: 'dropArrow' },
}

export function HintBanner({ kind, text }: { kind: HintKind; text: string }) {
  const s = hintStyle[kind]
  return (
    <div className={cx('flex-none flex items-center gap-3 py-3 px-3.5 rounded-[14px] border', s.box)}>
      <Icon name={s.icon} stroke={3} />
      <div className="text-base leading-[21px] font-bold">{text}</div>
    </div>
  )
}

export function Notice({ children, tone = 'alert' }: { children: ReactNode; tone?: 'alert' | 'muted' }) {
  return (
    <div className={cx('flex gap-2.5 items-start py-3 px-3.5 rounded-[14px] border text-[15px] leading-[21px] font-semibold', tone === 'alert' ? 'bg-drop-bg border-drop-line text-drop' : 'bg-surface border-line text-muted')}>
      {tone === 'alert' && <Icon name="alert" size={20} className="mt-px" />}
      <div>{children}</div>
    </div>
  )
}

export function Spinner() {
  return <span aria-hidden="true" className="inline-block w-12 h-12 rounded-full border-4 border-control border-t-accent" style={{ animation: 'spin 0.9s linear infinite' }} />
}

export { cx }
