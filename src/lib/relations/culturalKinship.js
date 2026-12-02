import { formatLifespan, getFullName } from '../format'
import { getBloodRelationLabel } from './kinship'

function compareBirthDates(a, b) {
  if (!a?.birth_date || !b?.birth_date) return null
  if (a.birth_date < b.birth_date) return -1
  if (a.birth_date > b.birth_date) return 1
  return 0
}

function makeRelation(key, category, roman, en, hi, ur) {
  return { key, category, roman, en, hi, ur }
}

/**
 * Classifies a canonical `(P, C, S)` shortest family graph path from `viewer`
 * to `target` into English, Hindi (Devanagari), and Urdu (Nastaliq) kinship titles.
 */
function classifySteps(steps, viewer, target, graph, fallbackBloodLabel) {
  const isFemale = target?.gender === 'female'
  const codes = steps.map((s) => s.kind).join('>')

  // 1 step
  if (codes === 'P') {
    const linkKind = steps[0].linkKind
    const prefixEn = linkKind && linkKind !== 'biological' ? `${linkKind[0].toUpperCase()}${linkKind.slice(1)} ` : ''
    return isFemale
      ? makeRelation('mother', 'immediate', 'Ammi / Mata', `${prefixEn}Mother`, 'अम्मी / माता', 'والدہ / امی')
      : makeRelation('father', 'immediate', 'Abbu / Pita', `${prefixEn}Father`, 'अब्बू / पिता', 'والد / ابو')
  }

  if (codes === 'C') {
    const linkKind = steps[0].linkKind
    const prefixEn = linkKind && linkKind !== 'biological' ? `${linkKind[0].toUpperCase()}${linkKind.slice(1)} ` : ''
    return isFemale
      ? makeRelation('daughter', 'immediate', 'Beti', `${prefixEn}Daughter`, 'बेटी', 'بیٹی')
      : makeRelation('son', 'immediate', 'Beta', `${prefixEn}Son`, 'बेटा', 'بیٹا')
  }

  if (codes === 'S') {
    if (steps[0].unionStatus === 'divorced' || steps[0].unionStatus === 'separated') {
      return isFemale
        ? makeRelation('former_wife', 'immediate', 'Sabiqa Biwi', 'Former Wife', 'पूर्व पत्नी', 'سابقہ بیوی')
        : makeRelation('former_husband', 'immediate', 'Sabiq Shauhar', 'Former Husband', 'पूर्व पति', 'سابق شوہر')
    }
    return isFemale
      ? makeRelation('wife', 'immediate', 'Biwi / Patni', 'Wife', 'बीवी / पत्नी', 'بیوی')
      : makeRelation('husband', 'immediate', 'Shauhar / Pati', 'Husband', 'शौहर / पति', 'شوہر')
  }

  // 2 steps: Grandparents, Siblings, Grandchildren, In-laws
  if (codes === 'P>P') {
    const viaParent = steps[0].toPerson
    const paternal = viaParent?.gender !== 'female'
    if (paternal) {
      return isFemale
        ? makeRelation('dadi', 'grandparents', 'Dadi', 'Paternal Grandmother', 'दादी', 'دادی')
        : makeRelation('dada', 'grandparents', 'Dada', 'Paternal Grandfather', 'दादा', 'دادا')
    }
    return isFemale
      ? makeRelation('nani', 'grandparents', 'Nani', 'Maternal Grandmother', 'नानी', 'نانی')
      : makeRelation('nana', 'grandparents', 'Nana', 'Maternal Grandfather', 'नाना', 'نانا')
  }

  if (codes === 'P>C') {
    const cmp = compareBirthDates(target, viewer)
    if (isFemale) {
      if (cmp === -1) {
        return makeRelation('baji', 'immediate', 'Baji / Didi', 'Older Sister', 'बाजी', 'باجی')
      }
      if (cmp === 1) {
        return makeRelation('behen', 'immediate', 'Behen', 'Younger Sister', 'बहन', 'بہن')
      }
      return makeRelation('behen', 'immediate', 'Behen', 'Sister', 'बहन', 'بہن')
    }
    if (cmp === -1) {
      return makeRelation('bade_bhai', 'immediate', 'Bade Bhai', 'Older Brother', 'बड़े भाई', 'بڑے بھائی')
    }
    if (cmp === 1) {
      return makeRelation('chhote_bhai', 'immediate', 'Bhai', 'Younger Brother', 'भाई', 'بھائی')
    }
    return makeRelation('bhai', 'immediate', 'Bhai', 'Brother', 'भाई', 'بھائی')
  }

  if (codes === 'C>C') {
    const viaChild = steps[0].toPerson
    const viaSon = viaChild?.gender !== 'female'
    if (viaSon) {
      return isFemale
        ? makeRelation('poti', 'descendants', 'Poti', "Son's Daughter", 'पोती', 'پوتی')
        : makeRelation('pota', 'descendants', 'Pota', "Son's Son", 'पोता', 'پوتا')
    }
    return isFemale
      ? makeRelation('nawasi', 'descendants', 'Nawasi', "Daughter's Daughter", 'नवासी', 'نواسی')
      : makeRelation('nawasa', 'descendants', 'Nawasa', "Daughter's Son", 'नवासा', 'نواسا')
  }

  if (codes === 'S>P') {
    return isFemale
      ? makeRelation('saas', 'inLaws', 'Saas', 'Mother-in-Law', 'सास', 'ساس')
      : makeRelation('sasur', 'inLaws', 'Sasur', 'Father-in-Law', 'ससुर', 'سسر')
  }

  if (codes === 'C>S') {
    return isFemale
      ? makeRelation('bahu', 'inLaws', 'Bahu', 'Daughter-in-Law', 'बहू', 'بہو')
      : makeRelation('damad', 'inLaws', 'Damad', 'Son-in-Law', 'दामाद', 'داماد')
  }

  // 3 steps: Great-grandparents, Uncles/Aunts, Nephews/Nieces, Siblings-in-law
  if (codes === 'P>P>P') {
    const rootSide = steps[0].toPerson
    const paternal = rootSide?.gender !== 'female'
    if (paternal) {
      return isFemale
        ? makeRelation('pardadi', 'grandparents', 'Pardadi', 'Great-Grandmother', 'परदादी', 'پردادی')
        : makeRelation('pardada', 'grandparents', 'Pardada', 'Great-Grandfather', 'परदादा', 'پردادا')
    }
    return isFemale
      ? makeRelation('parnani', 'grandparents', 'Parnani', 'Maternal Great-Grandmother', 'परनानी', 'پرنانی')
      : makeRelation('parnana', 'grandparents', 'Parnana', 'Maternal Great-Grandfather', 'परनाना', 'پرنانا')
  }

  if (codes === 'C>C>C') {
    return isFemale
      ? makeRelation('parpoti', 'descendants', 'Parpoti', 'Great-Granddaughter', 'परपोती', 'پرپوتی')
      : makeRelation('parpota', 'descendants', 'Parpota', 'Great-Grandson', 'परपोता', 'پرپوتا')
  }

  if (codes === 'P>P>C') {
    const parent = steps[0].toPerson
    const paternal = parent?.gender !== 'female'
    if (paternal) {
      if (isFemale) {
        return makeRelation('bua_phuphi', 'unclesAunts', 'Bua / Phuphi', "Father's Sister", 'बुआ / फूफी', 'پھوپھی')
      }
      const cmp = compareBirthDates(target, parent)
      if (cmp === -1) {
        return makeRelation('taya', 'unclesAunts', 'Taya', "Father's Older Brother", 'ताया', 'تایا')
      }
      return makeRelation('chacha', 'unclesAunts', 'Chacha', "Father's Brother", 'चाचा', 'چچا')
    }
    if (isFemale) {
      return makeRelation('mausi_khala', 'unclesAunts', 'Mausi / Khala', "Mother's Sister", 'मौसी / ख़ाला', 'خالہ')
    }
    return makeRelation('mama', 'unclesAunts', 'Mama / Mamu', "Mother's Brother", 'मामा', 'ماموں')
  }

  if (codes === 'P>C>C') {
    const sibling = steps[1].toPerson
    const viaBrother = sibling?.gender !== 'female'
    if (viaBrother) {
      return isFemale
        ? makeRelation('bhatiji', 'descendants', 'Bhatiji', "Brother's Daughter", 'भतीजी', 'بھتیجی')
        : makeRelation('bhatija', 'descendants', 'Bhatija', "Brother's Son", 'भतीजा', 'بھتیجا')
    }
    return isFemale
      ? makeRelation('bhanji', 'descendants', 'Bhanji', "Sister's Daughter", 'भांजी', 'بھانجی')
      : makeRelation('bhanja', 'descendants', 'Bhanja', "Sister's Son", 'भांजा', 'بھانجا')
  }

  if (codes === 'P>C>S') {
    const sibling = steps[1].toPerson
    if (sibling?.gender !== 'female') {
      return makeRelation('bhabhi', 'inLaws', 'Bhabhi', "Brother's Wife", 'भाभी', 'بھابھی')
    }
    return makeRelation('jija_behnoi', 'inLaws', 'Jija / Behnoi', "Sister's Husband", 'जीजा / बहनोई', 'بہنوئی')
  }

  if (codes === 'S>P>C') {
    const spouse = steps[0].toPerson
    if (spouse?.gender === 'female') {
      return isFemale
        ? makeRelation('sali', 'inLaws', 'Sali', "Wife's Sister", 'साली', 'سالی')
        : makeRelation('sala', 'inLaws', 'Sala', "Wife's Brother", 'साला', 'سالا')
    }
    if (isFemale) {
      return makeRelation('nanad', 'inLaws', 'Nanad', "Husband's Sister", 'ननद', 'نند')
    }
    const cmp = compareBirthDates(target, spouse)
    if (cmp === -1) {
      return makeRelation('jeth', 'inLaws', 'Jeth', "Husband's Older Brother", 'जेठ', 'جیٹھ')
    }
    return makeRelation('devar', 'inLaws', 'Devar', "Husband's Brother", 'देवर', 'دیور')
  }

  // 4 steps: Uncles'/Aunts' spouses, First cousins
  if (codes === 'P>P>C>S') {
    const parent = steps[0].toPerson
    const uncleAunt = steps[2].toPerson
    const paternal = parent?.gender !== 'female'
    if (paternal) {
      if (uncleAunt?.gender === 'female') {
        return makeRelation('phupha', 'unclesAunts', 'Phupha', "Father's Sister's Husband", 'फूफा', 'پھوپھا')
      }
      const cmp = compareBirthDates(uncleAunt, parent)
      if (cmp === -1) {
        return makeRelation('tai', 'unclesAunts', 'Tai', "Father's Older Brother's Wife", 'ताई', 'تائی')
      }
      return makeRelation('chachi', 'unclesAunts', 'Chachi', "Father's Brother's Wife", 'चाची', 'چچی')
    }
    if (uncleAunt?.gender === 'female') {
      return makeRelation('khalu_mausa', 'unclesAunts', 'Khalu / Mausa', "Mother's Sister's Husband", 'ख़ालू / मौसा', 'خالو')
    }
    return makeRelation('mami', 'unclesAunts', 'Mami / Mumani', "Mother's Brother's Wife", 'मामी', 'ممانی')
  }

  if (codes === 'P>P>C>C') {
    const parent = steps[0].toPerson
    const uncleAunt = steps[2].toPerson
    const paternal = parent?.gender !== 'female'
    const uncleSide = uncleAunt?.gender !== 'female'
    if (paternal && uncleSide) {
      return isFemale
        ? makeRelation('chacheri_behen', 'cousins', 'Chacheri Behen', 'Paternal Cousin (Sister)', 'चचेरी बहन', 'چچا زاد بہن')
        : makeRelation('chachera_bhai', 'cousins', 'Chachera Bhai', 'Paternal Cousin (Brother)', 'चचेरा भाई', 'چچا زاد بھائی')
    }
    if (paternal && !uncleSide) {
      return isFemale
        ? makeRelation('phupheri_behen', 'cousins', 'Phupheri Behen', 'Paternal Cousin (Sister)', 'फुफेरी बहन', 'پھوپھی زاد بہن')
        : makeRelation('phuphera_bhai', 'cousins', 'Phuphera Bhai', 'Paternal Cousin (Brother)', 'फुफेरा भाई', 'پھوپھی زاد بھائی')
    }
    if (!paternal && uncleSide) {
      return isFemale
        ? makeRelation('mameri_behen', 'cousins', 'Mameri Behen', 'Maternal Cousin (Sister)', 'ममेरी बहन', 'ماموں زاد بہن')
        : makeRelation('mamera_bhai', 'cousins', 'Mamera Bhai', 'Maternal Cousin (Brother)', 'ममेरा भाई', 'ماموں زاد بھائی')
    }
    return isFemale
      ? makeRelation('mauseri_behen', 'cousins', 'Khalazad Behen', 'Maternal Cousin (Sister)', 'मौसेरी / ख़ालाज़ाद बहन', 'خالہ زاد بہن')
      : makeRelation('mausera_bhai', 'cousins', 'Khalazad Bhai', 'Maternal Cousin (Brother)', 'मौसेरा / ख़ालाज़ाद भाई', 'خالہ زاد بھائی')
  }

  if (codes === 'P>P>P>C') {
    return isFemale
      ? makeRelation('great_aunt', 'unclesAunts', 'Dadi / Nani (Aunt)', 'Great-Aunt', 'दादी / नानी (बुआ-मौसी)', 'بڑی پھوپھی / خالہ')
      : makeRelation('great_uncle', 'unclesAunts', 'Dada / Nana (Uncle)', 'Great-Uncle', 'दादा / नाना (चाचा-मामा)', 'بڑے چچا / ماموں')
  }

  if (codes === 'C>S>P') {
    return isFemale
      ? makeRelation('samdhan', 'inLaws', 'Samdhan', "Child's Mother-in-Law", 'समधन', 'سمدھن')
      : makeRelation('samdhi', 'inLaws', 'Samdhi', "Child's Father-in-Law", 'समधी', 'سمدھی')
  }

  if (fallbackBloodLabel) {
    return makeRelation(
      'blood_relative',
      fallbackBloodLabel.toLowerCase().includes('cousin') ? 'cousins' : 'extended',
      'Rishtedar',
      fallbackBloodLabel,
      'ख़ूनी रिश्तेदार',
      'خونی رشتہ دار',
    )
  }

  return makeRelation(
    'extended_relative',
    'inLaws',
    'Rishtedar',
    'Family Relative (by Marriage)',
    'पारिवारिक संबंधी',
    'خاندانی رشتہ دار',
  )
}

/**
 * Computes canonical shortest relationship chains from `viewerId` to every
 * reachable member in the family graph, prioritizing direct blood chains over
 * roundabout spouse hops when both exist (e.g. cousin-marriages).
 */
export function listPersonRelativesWithRelations(graph, viewerId) {
  const viewer = graph?.personById?.get(viewerId)
  if (!viewer) return []

  // BFS collecting shortest P/C/S chains. Prioritize blood moves (P/C) before spouse moves (S)
  // and prevent multiple spouse hops back-to-back or >1 spouse hop before reaching blood ties.
  const bestByPersonId = new Map()
  const queue = [{ id: viewerId, steps: [], score: 0 }]

  // Dijkstra-like priority queue using simple sorted array (graphs have tens/hundreds of nodes)
  while (queue.length > 0) {
    queue.sort((a, b) => a.score - b.score || a.steps.length - b.steps.length)
    const current = queue.shift()

    if (current.id !== viewerId) {
      const existing = bestByPersonId.get(current.id)
      if (existing && (existing.score < current.score || (existing.score === current.score && existing.steps.length <= current.steps.length))) {
        continue
      }
      bestByPersonId.set(current.id, current)
    }

    if (current.steps.length >= 6) continue

    const neighbors = []
    for (const p of graph.parentsOf.get(current.id) || []) {
      neighbors.push({
        id: p.parentId,
        kind: 'P',
        linkKind: p.kind,
        toPerson: p.person,
        stepScore: 10,
      })
    }
    for (const c of graph.childrenOf.get(current.id) || []) {
      neighbors.push({
        id: c.childId,
        kind: 'C',
        linkKind: c.kind,
        toPerson: c.person,
        stepScore: 10,
      })
    }
    for (const sp of graph.spousesOf.get(current.id) || []) {
      // Avoid S -> S loops across multiple marriages
      if (current.steps[current.steps.length - 1]?.kind === 'S') continue
      neighbors.push({
        id: sp.spouseId,
        kind: 'S',
        unionStatus: sp.union?.status,
        toPerson: sp.person,
        stepScore: 11,
      })
    }

    for (const next of neighbors) {
      if (next.id === viewerId) continue
      if (current.steps.some((s) => s.toPerson?.id === next.id)) continue
      // Prioritize blood ties up to 4 hops before walking through a spouse edge (e.g. Chacha over Sasur)
      const inLawPenalty = current.steps[0]?.kind === 'S' ? 35 : 0
      const nextScore = current.score + next.stepScore + inLawPenalty
      const existing = bestByPersonId.get(next.id)
      if (existing && existing.score <= nextScore) continue
      queue.push({
        id: next.id,
        steps: [...current.steps, { kind: next.kind, linkKind: next.linkKind, unionStatus: next.unionStatus, toPerson: next.toPerson }],
        score: nextScore,
      })
    }
  }

  const results = []
  for (const [targetId, entry] of bestByPersonId.entries()) {
    const person = graph.personById.get(targetId)
    if (!person) continue
    const bloodLabel = getBloodRelationLabel(graph, viewerId, targetId)
    const relation = classifySteps(entry.steps, viewer, person, graph, bloodLabel)
    results.push({
      person,
      relation,
      steps: entry.steps,
      distance: entry.steps.length,
      bloodLabel,
      searchText: `${getFullName(person)} ${person.nickname || ''} ${formatLifespan(person)} ${relation.en} ${relation.hi} ${relation.ur} ${relation.roman}`.toLowerCase(),
    })
  }

  const categoryRank = {
    immediate: 1,
    grandparents: 2,
    unclesAunts: 3,
    descendants: 4,
    cousins: 5,
    inLaws: 6,
    extended: 7,
  }

  results.sort((a, b) => {
    const rankDiff = (categoryRank[a.relation.category] || 9) - (categoryRank[b.relation.category] || 9)
    if (rankDiff !== 0) return rankDiff
    if (a.distance !== b.distance) return a.distance - b.distance
    return getFullName(a.person).localeCompare(getFullName(b.person))
  })

  return results
}

/**
 * Resolves the localized cultural relation of `targetId` with respect to `viewerId`
 * (reads naturally as: `target` is `viewer`'s `<relation>`).
 */
export function getCulturalRelation(graph, viewerId, targetId) {
  if (!graph || !viewerId || !targetId || viewerId === targetId) return null
  const all = listPersonRelativesWithRelations(graph, viewerId)
  return all.find((item) => item.person.id === targetId)?.relation || null
}

/**
 * Formats a short relative label badge for a chosen display language (`en` | `hi` | `ur`).
 */
export function formatRelationLabel(relation, language = 'en') {
  if (!relation) return ''
  if (language === 'ur') return relation.ur
  if (language === 'hi') return relation.hi
  return relation.en
}
