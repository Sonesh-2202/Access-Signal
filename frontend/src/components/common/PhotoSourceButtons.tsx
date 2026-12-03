import type { ChangeEvent } from 'react'
import { Icon } from '@/components/common/Icon'
import { cx } from '@/utils/cx'

const ACCEPT = 'image/jpeg,image/png,image/webp'
const FOCUS = 'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-signal'

interface PhotoSourceButtonsProps {
  /** Receives the chosen files. Read them synchronously; the input is cleared right after. */
  onFiles: (files: FileList | null) => void
  /** `tile` fits a square grid cell, `inline` is a compact button row. */
  variant: 'tile' | 'inline'
  /** Allow several files from the library. The camera always takes one photo. */
  multiple?: boolean
}

/**
 * Two options for adding a photo on a phone: open the camera, or pick an existing image.
 * `capture="environment"` makes phones open the rear camera directly. Without it, the
 * library option lets people choose a saved photo.
 */
export function PhotoSourceButtons({ onFiles, variant, multiple = false }: PhotoSourceButtonsProps) {
  const tile = variant === 'tile'
  const base = tile
    ? 'flex aspect-square cursor-pointer flex-col items-center justify-center gap-0.5 border border-dashed border-rule text-sm text-muted hover:border-ink hover:text-ink'
    : 'inline-flex min-h-touch cursor-pointer items-center gap-1 rounded-sm border border-hair px-2 text-sm hover:border-rule'

  function handle(e: ChangeEvent<HTMLInputElement>) {
    onFiles(e.target.files)
    e.target.value = ''
  }

  return (
    <>
      <label className={cx(base, FOCUS)}>
        <Icon name="camera" size={tile ? undefined : 16} />
        Take photo
        <input type="file" accept={ACCEPT} capture="environment" className="sr-only" onChange={handle} />
      </label>
      <label className={cx(base, FOCUS)}>
        <Icon name="upload" size={tile ? undefined : 16} />
        Choose from library
        <input type="file" accept={ACCEPT} multiple={multiple} className="sr-only" onChange={handle} />
      </label>
    </>
  )
}
