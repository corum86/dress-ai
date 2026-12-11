import type { ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { STATUS_LABEL, STATUS_STYLE } from '../lib/labels'
import { useSession } from '../lib/session'
import { BackIcon, CalendarIcon, HangerIcon, LayersIcon, PersonIcon, PlusIcon } from './Icons'

/** The DressAI wordmark. */
export function Brand({ className = '' }: { className?: string }) {
  return (
    <span className={`font-display font-semibold tracking-tight ${className}`}>
      Dress<span className="text-plum">AI</span>
    </span>
  )
}

/**
 * Page shell. Inside the app (signed in, in a wardrobe) it adds the navigation:
 * a bottom tab bar on phones (tab pages only) and a sidebar from tablet width up.
 * Sign-in, setup and the ChatGPT consent screen stay a centred column.
 */
export function Screen({ children, tabs = false }: { children: ReactNode; tabs?: boolean }) {
  const { household } = useSession()
  const { pathname } = useLocation()
  const inApp = !!household && !pathname.startsWith('/oauth') && pathname !== '/setup' && pathname !== '/login'

  if (!inApp) {
    return (
      <div className="flex min-h-dvh w-full justify-center bg-ground md:items-center md:py-10">
        <main className="flex w-full max-w-md flex-col pb-10 md:min-h-0 md:rounded-[28px] md:bg-surface md:px-4 md:py-10 md:shadow-[var(--shadow-card)]">
          {children}
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-dvh w-full bg-ground">
      <SideNav />
      <main className={`mx-auto flex w-full max-w-md flex-col md:max-w-none md:pl-64 ${tabs ? 'pb-28 md:pb-12' : 'pb-10 md:pb-12'}`}>
        <div className="flex w-full flex-1 flex-col md:mx-auto md:max-w-6xl md:px-6 md:pt-4 md:*:px-0 lg:px-10">{children}</div>
      </main>
      {tabs && <TabBar />}
    </div>
  )
}

function SideLink({ to, label, icon }: { to: string; label: string; icon: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] no-underline transition-colors ${
          isActive ? 'bg-plum-soft font-semibold text-plum' : 'font-medium text-ink hover:bg-chip'
        }`
      }
    >
      {icon}
      {label}
    </NavLink>
  )
}

function SideNav() {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col gap-8 border-r border-line bg-surface px-5 py-7 md:flex">
      <Link to="/" className="px-3 text-ink no-underline" aria-label="DressAI, αρχική">
        <Brand className="text-[28px]" />
      </Link>
      <nav aria-label="Κύρια πλοήγηση" className="flex flex-col gap-1">
        <SideLink to="/" label="Γκαρνταρόμπα" icon={<HangerIcon className="h-5 w-5" />} />
        <SideLink to="/outfits" label="Σύνολα" icon={<LayersIcon className="h-5 w-5" />} />
        <SideLink to="/calendar" label="Εβδομάδα" icon={<CalendarIcon className="h-5 w-5" />} />
        <SideLink to="/profile" label="Προφίλ" icon={<PersonIcon className="h-5 w-5" />} />
      </nav>
      <Link
        to="/add"
        className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-plum text-[15px] font-semibold text-white no-underline shadow-[var(--shadow-card)] hover:bg-plum-dark"
      >
        <PlusIcon className="h-5 w-5" />
        Νέο κομμάτι
      </Link>
      <p className="mt-auto px-3 text-xs leading-5 text-muted">Η κοινή σας γκαρνταρόμπα, με το ChatGPT για στυλίστα.</p>
    </aside>
  )
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between">
      <h1 className="m-0 font-display text-[32px] font-semibold leading-none tracking-tight md:text-[40px]">{children}</h1>
      {action}
    </div>
  )
}

export function TopBar({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="flex h-15 items-center justify-between px-3 md:px-0 md:pb-2">
      <button
        type="button"
        aria-label="Πίσω"
        onClick={() => (back ? navigate(back) : navigate(-1))}
        className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-chip"
      >
        <BackIcon className="h-6 w-6" />
      </button>
      <span className="text-base font-semibold md:font-display md:text-2xl">{title}</span>
      <div className="flex h-11 w-11 items-center justify-center">{action}</div>
    </div>
  )
}

function Tab({ to, label, icon }: { to: string; label: string; icon: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex h-13 min-w-0 flex-col items-center justify-center gap-1 whitespace-nowrap text-[11px] tracking-tight no-underline ${
          isActive ? 'font-semibold text-plum' : 'font-medium text-muted'
        }`
      }
    >
      {icon}
      {label}
    </NavLink>
  )
}

export function TabBar() {
  return (
    <nav
      aria-label="Κύρια πλοήγηση"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto grid max-w-md grid-cols-5 items-start border-t border-line bg-white/95 px-1 pt-2 backdrop-blur md:hidden"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 12px)' }}
    >
      <Tab to="/" label="Γκαρνταρόμπα" icon={<HangerIcon className="h-6 w-6" />} />
      <Tab to="/outfits" label="Σύνολα" icon={<LayersIcon className="h-6 w-6" />} />
      <div className="flex h-13 items-center justify-center">
        <Link
          to="/add"
          aria-label="Προσθήκη κομματιού"
          className="flex h-13 w-13 items-center justify-center rounded-full bg-plum text-white hover:bg-plum-dark"
        >
          <PlusIcon className="h-6 w-6" />
        </Link>
      </div>
      <Tab to="/calendar" label="Εβδομάδα" icon={<CalendarIcon className="h-6 w-6" />} />
      <Tab to="/profile" label="Προφίλ" icon={<PersonIcon className="h-6 w-6" />} />
    </nav>
  )
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid h-13 gap-1 rounded-2xl bg-chip p-1 md:max-w-md"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-11 truncate rounded-xl px-2 text-[15px] ${
            o.value === value ? 'bg-white font-semibold text-ink shadow-sm' : 'font-medium text-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-11 flex-none rounded-full border px-4 text-sm font-medium transition-colors md:h-10 ${
            o.value === value ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:border-[#CFCAC2]'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-chip px-3 py-1.5 text-[13px] font-medium leading-[18px]">{children}</span>
}

export function ChatGptBadge({ children = 'Από το ChatGPT' }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-plum-soft px-2 py-0.5 text-xs font-semibold text-plum">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor">
        <path d="M12 3L13.8 10.2L21 12L13.8 13.8L12 21L10.2 13.8L3 12L10.2 10.2Z" />
      </svg>
      {children}
    </span>
  )
}

export function Field({
  id,
  label,
  ...input
}: { id: string; label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        {...input}
        className={`h-13 w-full rounded-xl border border-[#DDD9D3] bg-white px-3.5 text-base outline-none focus:border-plum ${input.className ?? ''}`}
      />
    </div>
  )
}

export function PrimaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`h-13 rounded-2xl bg-plum px-5 text-[15px] font-semibold text-white hover:bg-plum-dark disabled:opacity-50 ${props.className ?? ''}`}
    />
  )
}

export function SecondaryButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`h-13 rounded-2xl border border-[#DDD9D3] bg-white px-5 text-[15px] font-semibold text-ink hover:bg-chip disabled:opacity-50 ${props.className ?? ''}`}
    />
  )
}

export function Loading() {
  return <div className="flex flex-1 items-center justify-center p-10 text-sm text-muted">Φόρτωση…</div>
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="m-0 rounded-xl bg-[#FBEAEA] px-3.5 py-2.5 text-sm text-[#8A1F1F]">
      {children}
    </p>
  )
}

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold leading-4 ${STATUS_STYLE[status] ?? STATUS_STYLE.out} ${className}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  )
}
