import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { STATUS_LABEL, STATUS_STYLE } from '../lib/labels'
import { BackIcon, HangerIcon, LayersIcon, PersonIcon, PlusIcon } from './Icons'

export function Screen({ children, tabs = false }: { children: ReactNode; tabs?: boolean }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-ground">
      <main className={`flex flex-1 flex-col ${tabs ? 'pb-28' : 'pb-10'}`}>{children}</main>
      {tabs && <TabBar />}
    </div>
  )
}

export function PageTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between">
      <h1 className="m-0 font-display text-3xl font-semibold tracking-tight">{children}</h1>
      {action}
    </div>
  )
}

export function TopBar({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="flex h-15 items-center justify-between px-3">
      <button
        type="button"
        aria-label="Πίσω"
        onClick={() => (back ? navigate(back) : navigate(-1))}
        className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-chip"
      >
        <BackIcon className="h-6 w-6" />
      </button>
      <span className="text-base font-semibold">{title}</span>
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
        `flex h-13 flex-col items-center justify-center gap-1 text-xs no-underline ${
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
      className="fixed inset-x-0 bottom-0 z-10 mx-auto grid max-w-md grid-cols-4 items-start border-t border-line bg-white px-3 pt-2"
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
      className="grid h-13 gap-1 rounded-2xl bg-chip p-1"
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
    <div role="group" aria-label={label} className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-11 flex-none rounded-full border px-4 text-sm font-medium ${
            o.value === value ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'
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
