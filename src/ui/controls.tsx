import type { CSSProperties, ReactNode } from 'react'
import { Glide } from './Glide'

type SliderProps = { label: string; value: number; min: number; max: number; step?: number; display: string; onChange: (value: number) => void }

export function Slider({ label, value, min, max, step = 1, display, onChange }: SliderProps) {
  return (
    <label className="slider">
      <span>{label}</span>
      <output>{display}</output>
      <input
        type="range" min={min} max={max} step={step} value={value} aria-valuetext={display}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  )
}

type ChoiceProps<T> = { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (value: T) => void; big?: boolean }

export function Choice<T extends string | number>({ label, value, options, onChange, big }: ChoiceProps<T>) {
  return (
    <div className="labelled" data-big={big}>
      <span aria-hidden="true">{label}</span>
      <div className="choice" role="group" aria-label={label}>
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>{option.label}</button>
        ))}
        <Glide />
      </div>
    </div>
  )
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  )
}
