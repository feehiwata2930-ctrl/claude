import {
  ASPECT_RATIOS,
  AVOID_OPTIONS,
  FRAMINGS,
  LIGHTING,
  MOODS,
  PLACEMENTS,
  REALISM_STYLES,
  SECONDARY_ELEMENTS,
  SHADING_TECHNIQUES,
  SUBJECTS,
  TONAL_PRESETS,
  type PromptOption,
} from './promptData'

export interface PromptSelections {
  subjectId: string | null
  subjectCustom: string
  elementIds: string[]
  elementsCustom: string
  placementId: string
  placementCustom: string
  aspectId: string | null // null = usa o padrão do local do corpo
  framingId: string
  framingCustom: string
  styleId: string
  styleCustom: string
  lightingId: string
  lightingCustom: string
  tonalId: string
  tonalCustom: string
  moodId: string
  moodCustom: string
  shadingId: string
  shadingCustom: string
  avoidIds: string[]
  avoidCustom: string
  extra: string
}

export function defaultSelections(): PromptSelections {
  return {
    subjectId: null,
    subjectCustom: '',
    elementIds: [],
    elementsCustom: '',
    placementId: PLACEMENTS[0].id,
    placementCustom: '',
    aspectId: null,
    framingId: FRAMINGS[1].id,
    framingCustom: '',
    styleId: REALISM_STYLES[1].id,
    styleCustom: '',
    lightingId: LIGHTING[0].id,
    lightingCustom: '',
    tonalId: TONAL_PRESETS[0].id,
    tonalCustom: '',
    moodId: MOODS[0].id,
    moodCustom: '',
    shadingId: SHADING_TECHNIQUES[0].id,
    shadingCustom: '',
    avoidIds: AVOID_OPTIONS.filter((a) => a.defaultOn).map((a) => a.id),
    avoidCustom: '',
    extra: '',
  }
}

function findById<T extends { id: string }>(list: T[], id: string | null): T | undefined {
  return list.find((item) => item.id === id)
}

/** Resolve um campo de escolha única: texto digitado pelo usuário tem prioridade sobre o chip escolhido. */
function resolveOption(list: PromptOption[], id: string | null, custom: string): { pt: string; en: string } | null {
  const trimmed = custom.trim()
  if (trimmed) return { pt: trimmed, en: trimmed }
  const found = findById(list, id)
  return found ? { pt: found.pt, en: found.en } : null
}

function resolvePlacement(sel: PromptSelections): { pt: string; en: string; preposition: string; aspectId: string } {
  const trimmed = sel.placementCustom.trim()
  if (trimmed) {
    return { pt: trimmed, en: trimmed, preposition: `em ${trimmed}`, aspectId: sel.aspectId ?? ASPECT_RATIOS[0].id }
  }
  const found = findById(PLACEMENTS, sel.placementId) ?? PLACEMENTS[0]
  return { pt: found.pt, en: found.en, preposition: found.preposition, aspectId: sel.aspectId ?? found.aspectId }
}

function resolveTonal(sel: PromptSelections): { pt: string; ptDetail: string; enDetail: string } {
  const trimmed = sel.tonalCustom.trim()
  if (trimmed) return { pt: 'Tonalidade personalizada', ptDetail: trimmed, enDetail: trimmed }
  const found = findById(TONAL_PRESETS, sel.tonalId) ?? TONAL_PRESETS[0]
  return { pt: found.pt, ptDetail: found.ptDetail, enDetail: found.enDetail }
}

function splitCustomList(custom: string): string[] {
  return custom
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function resolveMulti(list: PromptOption[], ids: string[], custom: string): { pt: string[]; en: string[] } {
  const chosen = ids.map((id) => findById(list, id)).filter((o): o is PromptOption => !!o)
  const extra = splitCustomList(custom)
  return { pt: [...chosen.map((o) => o.pt.toLowerCase()), ...extra], en: [...chosen.map((o) => o.en), ...extra] }
}

export function resolveAspect(sel: PromptSelections): string {
  if (sel.aspectId) return sel.aspectId
  return resolvePlacement(sel).aspectId
}

export interface PromptResult {
  title: string
  midjourney: string
  chatgpt: string
}

export function buildPrompt(sel: PromptSelections): PromptResult | null {
  const subject = resolveOption(SUBJECTS, sel.subjectId, sel.subjectCustom)
  if (!subject) return null

  const placement = resolvePlacement(sel)
  const framing = resolveOption(FRAMINGS, sel.framingId, sel.framingCustom) ?? FRAMINGS[0]
  const style = resolveOption(REALISM_STYLES, sel.styleId, sel.styleCustom) ?? REALISM_STYLES[0]
  const lighting = resolveOption(LIGHTING, sel.lightingId, sel.lightingCustom) ?? LIGHTING[0]
  const tonal = resolveTonal(sel)
  const mood = resolveOption(MOODS, sel.moodId, sel.moodCustom) ?? MOODS[0]
  const shading = resolveOption(SHADING_TECHNIQUES, sel.shadingId, sel.shadingCustom) ?? SHADING_TECHNIQUES[0]
  const elements = resolveMulti(SECONDARY_ELEMENTS, sel.elementIds, sel.elementsCustom)
  const avoids = resolveMulti(AVOID_OPTIONS, sel.avoidIds, sel.avoidCustom)
  const aspect = findById(ASPECT_RATIOS, resolveAspect(sel)) ?? ASPECT_RATIOS[0]

  const mjParts = [
    'black and grey realism tattoo design',
    subject.en,
    ...elements.en,
    framing.en,
    style.en,
    lighting.en,
    shading.en,
    mood.en,
    tonal.enDetail,
    `designed for ${placement.en} placement, clean composition suitable for tattooing`,
  ]
  if (sel.extra.trim()) mjParts.push(sel.extra.trim())
  const noList = avoids.en.join(', ')
  const midjourney = `${mjParts.join(', ')} --ar ${aspect.mj} --style raw --v 6.1${noList ? ` --no ${noList}` : ''}`

  const chatgptParts: string[] = []
  chatgptParts.push(
    `Crie uma imagem de referência para tatuagem realista em preto e cinza (sem nenhuma cor), com o seguinte conceito: ${subject.pt.toLowerCase()}${
      elements.pt.length ? `, combinando elementos como ${elements.pt.join(', ')}` : ''
    }.`,
  )
  chatgptParts.push(`Composição: ${framing.pt.toLowerCase()}, pensada para aplicação ${placement.preposition}.`)
  chatgptParts.push(`Estilo: ${style.pt.toLowerCase()}.`)
  chatgptParts.push(`Iluminação: ${lighting.pt.toLowerCase()}.`)
  chatgptParts.push(`Sombreamento: ${shading.pt.toLowerCase()}.`)
  chatgptParts.push(`Atmosfera: ${mood.pt.toLowerCase()}.`)
  chatgptParts.push(`Tonalidade: ${tonal.ptDetail}`)
  if (avoids.pt.length) chatgptParts.push(`Evite: ${avoids.pt.join(', ')}.`)
  if (sel.extra.trim()) chatgptParts.push(sel.extra.trim())
  chatgptParts.push(
    'A imagem deve funcionar como referência técnica para um tatuador reproduzir com agulha: priorize contornos definidos e transições de sombra realistas, sem elementos que a técnica de tatuagem em preto e cinza não consiga reproduzir.',
  )
  const chatgpt = chatgptParts.join(' ')

  const title = [subject.pt, placement.pt].join(' · ')

  return { title, midjourney, chatgpt }
}

function pickRandom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)]
}

function pickRandomSubset<T>(list: T[], min: number, max: number): T[] {
  const count = min + Math.floor(Math.random() * (max - min + 1))
  const pool = [...list]
  const picked: T[] = []
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length)
    picked.push(pool.splice(idx, 1)[0])
  }
  return picked
}

/** Sorteia uma combinação inteira, evitando repetir exatamente a anterior. Limpa os campos digitados. */
export function randomSelections(previous: PromptSelections | null): PromptSelections {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate: PromptSelections = {
      ...defaultSelections(),
      subjectId: pickRandom(SUBJECTS).id,
      elementIds: pickRandomSubset(SECONDARY_ELEMENTS, 0, 3).map((e) => e.id),
      placementId: pickRandom(PLACEMENTS).id,
      aspectId: null,
      framingId: pickRandom(FRAMINGS).id,
      styleId: pickRandom(REALISM_STYLES).id,
      lightingId: pickRandom(LIGHTING).id,
      tonalId: pickRandom(TONAL_PRESETS).id,
      moodId: pickRandom(MOODS).id,
      shadingId: pickRandom(SHADING_TECHNIQUES).id,
      extra: previous?.extra ?? '',
    }
    const signature = (s: PromptSelections) => `${s.subjectId}|${s.placementId}|${s.styleId}|${s.tonalId}|${s.moodId}`
    if (!previous || signature(candidate) !== signature(previous)) return candidate
  }
  return { ...defaultSelections(), subjectId: pickRandom(SUBJECTS).id }
}

/** Sorteia só um campo específico, mantendo o resto da combinação e limpando o texto digitado nesse campo. */
export function randomizeField(sel: PromptSelections, field: keyof PromptSelections): PromptSelections {
  switch (field) {
    case 'subjectId':
      return { ...sel, subjectId: pickRandom(SUBJECTS).id, subjectCustom: '' }
    case 'elementIds':
      return { ...sel, elementIds: pickRandomSubset(SECONDARY_ELEMENTS, 1, 3).map((e) => e.id), elementsCustom: '' }
    case 'placementId':
      return { ...sel, placementId: pickRandom(PLACEMENTS).id, placementCustom: '' }
    case 'framingId':
      return { ...sel, framingId: pickRandom(FRAMINGS).id, framingCustom: '' }
    case 'styleId':
      return { ...sel, styleId: pickRandom(REALISM_STYLES).id, styleCustom: '' }
    case 'lightingId':
      return { ...sel, lightingId: pickRandom(LIGHTING).id, lightingCustom: '' }
    case 'tonalId':
      return { ...sel, tonalId: pickRandom(TONAL_PRESETS).id, tonalCustom: '' }
    case 'moodId':
      return { ...sel, moodId: pickRandom(MOODS).id, moodCustom: '' }
    case 'shadingId':
      return { ...sel, shadingId: pickRandom(SHADING_TECHNIQUES).id, shadingCustom: '' }
    default:
      return sel
  }
}
