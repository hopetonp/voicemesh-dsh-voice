/** Shared voice discovery dialog with provider-specific isolated previews. */
import { useEffect, useId, useRef, useState } from 'react'
import { IconRefreshOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
/** Voice indicators the compact carousel shows at once. */
const DOT_WINDOW = 9
const AVATAR_CLASSES = ['avatar0', 'avatar1', 'avatar2', 'avatar3', 'avatar4', 'avatar5'] as const

/** Return a stable palette position for a voice identifier. */
function avatarClass(id: string): typeof AVATAR_CLASSES[number] {
  let hash = 0
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return AVATAR_CLASSES[hash % AVATAR_CLASSES.length] ?? AVATAR_CLASSES[0]
}

/**
 * The discovered catalog, plus the saved voice when the source does not list it. Voice ids are matched
 * exactly first and without case second, because a provider may list `marin` for a saved `Marin`.
 * @param discovered - voices the discovery source reported.
 * @param selectedVoice - voice the configuration saved.
 * @param placeholder - localized description for a saved voice the source does not list.
 * @returns the entries the picker shows.
 */
export function savedVoiceEntry(discovered: VoiceCatalog['voices'], selectedVoice: string,
  placeholder: string): VoiceCatalog['voices'] {
  const saved = selectedVoice.trim()
  if (saved === '' || discovered.length === 0) return discovered
  const inner = saved.toLocaleLowerCase()
  const match = discovered.find(voice => voice.id === saved)
    ?? discovered.find(voice => voice.id.toLocaleLowerCase() === inner)
  if (match !== undefined) return discovered
  return [...discovered, { id: saved, name: saved, description: placeholder, languages: [], gender: '', region: '' }]
}
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { voiceDisplayName } from './voice-catalog.ts'
import { quickVoiceList } from './quick-voice-list.ts'
import { normalizeVoicePickerFilters } from './voice-picker-filters.ts'
import type { VoicePickerFilters } from './voice-picker-filters.ts'
import type { VoiceCatalog, VoiceCatalogActions, VoiceSelection } from './voice-catalog.ts'
import css from './VoicePicker.module.css'
import { VoicePreviewIcon } from './VoicePreviewIcon.tsx'
import { useVoicePreview } from './use-voice-preview.ts'

/** Configuration and persistence owned by the voice settings plugin. */
export interface VoicePickerProps extends VoiceCatalogActions, PropsLocale<'voice'> {
  /** Start with a single-voice carousel; the full catalog remains available. */
  readonly compact?: boolean
  readonly selection: VoiceSelection
  readonly selectedVoice: string
  readonly favorites: readonly string[]
  readonly quickFavoritesOnly: boolean
  readonly onQuickFavoritesOnly: (enabled: boolean) => void
  readonly locale: string
  readonly filterSelections: Readonly<Record<string, VoicePickerFilters>>
  readonly onFilterSelections: (scope: string, filters: VoicePickerFilters) => void
  readonly onFavorites: (favorites: string[]) => void
  readonly onSelect: (voice: string) => void
  readonly onClose: () => void
}

/** Render a fresh catalog each time the picker opens. */
export function VoicePicker({ selection, selectedVoice, favorites, onFavorites, onSelect, onClose,
  quickFavoritesOnly, onQuickFavoritesOnly, locale, filterSelections, onFilterSelections, listVoices, previewVoice, compact = false, t }: VoicePickerProps): JSX.Element {
  const [browsing, setBrowsing] = useState(!compact)
  const [candidate, setCandidate] = useState(selectedVoice)
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [catalog, setCatalog] = useState<VoiceCatalog | null>(null)
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [refresh, setRefresh] = useState(0)
  const [search, setSearch] = useState('')
  const [manual, setManual] = useState('')
  const { loading, playing, sampleError, preview, stop } = useVoicePreview(selection, previewVoice)
  const manualSection = useRef<HTMLDetailsElement>(null)
  const { provider, mode, model } = selection
  const filterScope = `${provider}:${mode}`
  const scope = `${filterScope}:`
  const filters = normalizeVoicePickerFilters(filterSelections[filterScope], provider)
  const { family, pack, onlyFavorites, language, gender, region } = filters
  const fishLanguage = filters.fishLanguage ?? selection.language
  const updateFilters = (patch: Partial<VoicePickerFilters>): void => {
    onFilterSelections(filterScope, { ...filters, ...patch })
  }
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  useEffect(() => {
    const request = new AbortController()
    setCatalog(null)
    setLoadState('loading')
    void listVoices({ provider, mode, model, ...(provider === 'fish' && fishLanguage !== undefined ? { language: fishLanguage } : {}) }, request.signal).then((value) => {
      if (request.signal.aborted) return
      setCatalog(value)
      setLoadState('ready')
    }, () => { if (!request.signal.aborted) setLoadState('error') })
    return () => { request.abort() }
  }, [provider, mode, model, refresh, listVoices, fishLanguage])

  // A failed discovery leaves manual entry as the only way to choose a voice, so
  // the disclosure opens itself. It is never closed again from here: folding it
  // is the user's own choice.
  useEffect(() => {
    if (loadState === 'error' && manualSection.current !== null) manualSection.current.open = true
  }, [loadState])

  const choose = (voice: string): void => { stop(); onSelect(voice); onClose() }
  const packId = (id: string): string => id.slice(0, id.lastIndexOf(':'))
  const packs = provider === 'kokoro' ? [...new Map((catalog?.voices ?? []).map(voice =>
    [packId(voice.id), { id: packId(voice.id), name: voice.description }])).values()] : []
  const preferredPack = packs.find(item => /\bFP32\b/i.test(item.name)) ?? packs[0]
  const selectedPack = packs.find(item => item.id === packId(selectedVoice))
  const activePack = packs.find(item => item.id === pack)?.id ?? (browsing ? preferredPack : selectedPack ?? preferredPack)?.id
  // A saved voice the discovery source does not list is still the voice in use: it is shown as its own
  // entry, so the carousel opens on it and its indicator is the one marked as selected.
  const discovered = catalog?.voices ?? []
  const listed = savedVoiceEntry(discovered, selectedVoice, t('picker.savedNotListed'))
  const unfilteredVoices = listed.map(voice => ({ ...voice, name: voiceDisplayName(voice.name) })).filter(voice => provider !== 'kokoro' || packId(voice.id) === activePack).filter(voice => provider !== 'deepgram' || family === 'all'
    || (family === 'flux' ? voice.id.startsWith('flux-')
      : family === 'aura2' ? voice.id.startsWith('aura-2-') : voice.id.startsWith('aura-') && !voice.id.startsWith('aura-2-')))
  const voices = unfilteredVoices
  const activeLanguage = provider === 'fish' ? fishLanguage ?? catalog?.filterLanguage ?? '' : language
  const languages = [...new Set([...voices.flatMap(voice => voice.languages), ...(activeLanguage ? [activeLanguage] : [])])].sort()
  const genders = [...new Set(voices.map(voice => voice.gender).filter(Boolean))].sort()
  const regions = [...new Set(voices.map(voice => voice.region).filter(Boolean))].sort()
  const query = search.trim().toLocaleLowerCase()
  const filtered = voices.filter(voice => (!onlyFavorites || favorites.includes(scope + voice.id))
    && (provider === 'fish' || language === '' || voice.languages.includes(language)) && (gender === '' || gender === voice.gender)
    && (region === '' || region === voice.region)
    && `${voice.id} ${voice.name} ${voice.description} ${voice.languages.join(' ')} ${voice.gender} ${voice.region}`.toLocaleLowerCase().includes(query))
    .sort((left, right) => left.name.localeCompare(right.name))
  // A provider may list `marin` for a saved `Marin`, so the saved voice is recognized by case too.
  const sameVoice = (id: string): boolean => id === selectedVoice || (selectedVoice.trim() !== ''
    && id.toLocaleLowerCase() === selectedVoice.trim().toLocaleLowerCase())
  const quickVoices = quickVoiceList(voices, favorites, scope, locale, quickFavoritesOnly)
  const candidateIndex = Math.max(0, quickVoices.findIndex(voice => voice.id === candidate
    || (candidate.trim() !== '' && voice.id.toLocaleLowerCase() === candidate.trim().toLocaleLowerCase())))
  const current = quickVoices[candidateIndex]
  // The indicator window holds still while the carousel moves inside it, so the dot a user taps is the
  // dot that lights up; it shifts a whole window at a time when the carousel leaves it.
  const pageStart = Math.max(0, Math.min(Math.floor(candidateIndex / DOT_WINDOW) * DOT_WINDOW,
    Math.max(0, quickVoices.length - DOT_WINDOW)))
  const navigate = (index: number): void => {
    const next = quickVoices[(index + quickVoices.length) % quickVoices.length]
    if (next === undefined) return
    setCandidate(next.id)
    void preview(next.id)
  }
  return <dialog ref={dialog} className={`${css.dialog}${browsing ? '' : ` ${css.compact}`}`} aria-labelledby={titleId}
    onKeyDown={(event) => { if (event.key === 'Escape') event.stopPropagation() }}
    onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose() }}>
    <header className={css.header}>
      <div><div className={css.titleRow}>
          <h2 id={titleId}>{browsing ? `${t('picker.title')} · ${provider} · ${mode.toUpperCase()}` : t('picker.quick')}</h2>
          {browsing && <button type="button" className={css.refreshIconButton} aria-label={t('picker.refresh')}
            title={t('picker.refresh')} disabled={loadState === 'loading'}
            onClick={() => setRefresh(value => value + 1)}><IconRefreshOutlineRegular size={16} /></button>}
        </div>
        {browsing && <p>{t(selection.provider === 'kokoro' ? 'local.hint' : 'picker.hint')}</p>}</div>
      <button type="button" onClick={onClose} aria-label={t('picker.close')}>×</button>
    </header>
    {browsing ? <>
      <div className={css.controls}>
        <input autoFocus aria-label={t('picker.search')} placeholder={t('picker.search')} value={search}
          onChange={event => setSearch(event.target.value)} />
        <div className={css.filters}>
          <label><input type="checkbox" checked={onlyFavorites} onChange={event => updateFilters({ onlyFavorites: event.target.checked })} />
            {t('picker.favorites')}</label>
          {provider === 'deepgram' && <select aria-label={t('picker.family')} value={family} onChange={(event) => {
            stop(); updateFilters({ family: event.target.value as VoicePickerFilters['family'], language: '', gender: '', region: '' })
          }}>
            <option value="flux">{t('picker.flux')}</option>
            <option value="aura2">{t('picker.aura2')}</option>
            <option value="aura">{t('picker.aura')}</option>
            <option value="all">{t('picker.allFamilies')}</option>
          </select>}
          {packs.length > 0 && <select aria-label={t('picker.pack')} value={activePack} onChange={(event) => {
            stop(); updateFilters({ pack: event.target.value, language: '', gender: '', region: '' }); setSearch('')
          }}>
            {packs.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>}
          {provider !== 'gemini' && (languages.length > 0 || provider === 'fish') && <select aria-label={t('picker.languages')} value={activeLanguage} onChange={(event) => {
            if (provider === 'fish') { stop(); updateFilters({ fishLanguage: event.target.value }) }
            else updateFilters({ language: event.target.value })
          }}>
            <option value="">{t('picker.languages')}</option>{languages.map(value => <option key={value}>{value}</option>)}
          </select>}
          {genders.length > 0 && <select aria-label={t('picker.genders')} value={gender} onChange={event => updateFilters({ gender: event.target.value })}>
            <option value="">{t('picker.genders')}</option>{genders.map(value => <option key={value}>{value}</option>)}
          </select>}
          {provider !== 'gemini' && regions.length > 0 && <select aria-label={t('picker.regions')} value={region} onChange={event => updateFilters({ region: event.target.value })}>
            <option value="">{t('picker.regions')}</option>{regions.map(value => <option key={value}>{value}</option>)}
          </select>}
        </div>
        {loadState !== 'ready' && <div role="status">{t(loadState === 'loading' ? 'picker.loading' : 'picker.unavailable')}</div>}
        {sampleError && <p role="alert">{t('picker.previewFailed')}</p>}
      </div>
      <div className={css.list}>
        {loadState === 'ready' && filtered.length === 0 && <p>{t('picker.empty')}</p>}
        {filtered.map(voice => <article className={`${css.row}${sameVoice(voice.id) ? ` ${css.selectedRow}` : ''}`} key={voice.id}>
          <div className={`${css.avatar} ${css[avatarClass(voice.id)]}`} aria-hidden="true">{voice.name.slice(0, 1).toUpperCase()}</div>
          <div className={css.metadata}><strong>{voice.name}</strong>
            <p>{[...new Set([voice.gender, voice.description, ...voice.languages, voice.region].filter(Boolean))].join(' · ')}</p></div>
          <button type="button" className={css.action} aria-label={`${t('picker.favorite')} ${voice.name}`} aria-pressed={favorites.includes(scope + voice.id)}
            onClick={() => onFavorites(favorites.includes(scope + voice.id)
              ? favorites.filter(value => value !== scope + voice.id) : [...favorites, scope + voice.id])}>
            {favorites.includes(scope + voice.id) ? '★' : '☆'}</button>
          <button type="button" className={css.action} aria-label={`${t(playing === voice.id || loading === voice.id ? 'picker.stop' : 'picker.preview')} ${voice.name}`}
            aria-busy={loading === voice.id} onClick={() => { void preview(voice.id) }}>
            <VoicePreviewIcon loading={loading === voice.id} playing={playing === voice.id} /></button>
          <button type="button" className={css.select} onClick={() => choose(voice.id)}>
            {t(sameVoice(voice.id) ? 'picker.selected' : 'picker.select')}</button>
        </article>)}
      </div>
      <footer className={css.footer}>
        {/* A provider may not list the voice you want, so manual entry stays folded
            until it is asked for — and opens itself when discovery fails, because
            then it is the only way to choose. The field and its two buttons share
            one row: the buttons line up with the input, as the prompt input's own
            controls line up with theirs. */}
        <details ref={manualSection} className={css.manual}>
          <summary>{t('picker.manual')}</summary>
          <div className={css.manualRow}>
            <input aria-label={t('picker.manual')} placeholder={t('picker.manual')} value={manual} maxLength={128}
              onChange={event => setManual(event.target.value)} />
            <button type="button" disabled={manual.trim() === ''} aria-busy={loading === manual.trim()}
              onClick={() => { void preview(manual.trim()) }}>
              {loading === manual.trim() && <VoicePreviewIcon loading playing={false} />}
              {t(playing === manual.trim() || loading === manual.trim() ? 'picker.stop' : 'picker.preview')}</button>
            <button type="button" disabled={manual.trim() === ''} onClick={() => choose(manual.trim())}>{t('picker.select')}</button>
          </div>
        </details>
      </footer>
    </> : <>
      <section className={css.carousel}>
        <button type="button" className={`${css.voiceOrb}${playing === current?.id ? ` ${css.voiceOrbPlaying}` : ''}`}
          disabled={current === undefined} aria-busy={loading === current?.id}
          aria-label={t(playing === current?.id || loading === current?.id ? 'picker.stop' : 'picker.preview')}
          onClick={() => { if (current !== undefined) void preview(current.id) }} />
        <div className={css.voiceSlide}>
          <button type="button" disabled={quickVoices.length < 2} aria-label={t('picker.previous')}
            onClick={() => navigate(candidateIndex - 1)}>‹</button>
          <div aria-live="polite"><h3>{current?.name ?? t(loadState === 'loading' ? 'picker.loading' : 'picker.empty')}</h3>
            {current !== undefined && sameVoice(current.id) && <small className={css.selectedMark}>{t('picker.selected')}</small>}
            <p>{current?.description || current?.id}</p></div>
          <button type="button" disabled={quickVoices.length < 2} aria-label={t('picker.next')}
            onClick={() => navigate(candidateIndex + 1)}>›</button>
        </div>
        <div className={css.dots}>{quickVoices.slice(pageStart, pageStart + DOT_WINDOW).map((voice, offset) =>
          <button type="button" key={voice.id} aria-label={`${t('picker.select')} ${voice.name}`}
            aria-pressed={voice.id === current?.id} aria-current={sameVoice(voice.id) ? 'true' : undefined}
            onClick={() => navigate(pageStart + offset)} />)}</div>
        {loadState === 'error' && <p role="status">{t('picker.unavailable')}</p>}
        {sampleError && <p role="alert">{t('picker.previewFailed')}</p>}
      </section>
      <footer className={css.quickFooter}>
        <label className={css.quickFilter}><input type="checkbox" checked={quickFavoritesOnly} onChange={event => { stop(); onQuickFavoritesOnly(event.target.checked) }} />
          {t('picker.favorites')}</label>
        <button type="button" className={css.browse} onClick={() => { stop(); setBrowsing(true) }}>{t('picker.browse')}</button>
        <button type="button" onClick={onClose}>{t('picker.cancel')}</button>
        <button type="button" className={css.done} disabled={current === undefined}
          onClick={() => { if (current !== undefined) choose(current.id) }}>{t('picker.done')}</button>
      </footer>
    </>}
  </dialog>
}
