import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ExternalLink } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { Button } from '../../components/ui/Button'
import { Field, Input, Select, Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { getFullName, getYearFromDate, toPascalWords, toPascalWordsLive } from '../../lib/format'
import {
  findPotentialDuplicates,
  validateParentChildLink,
  validatePersonChronology,
  validateUnionInput,
} from '../../lib/relations/validation'
import {
  extractInputValueByPrecision,
  normalizeDateByPrecision,
  usePersonMutations,
} from '../people/usePersonMutations'
import { useUnionMutations } from '../unions/useUnionMutations'
import { useLinkMutations } from './useLinkMutations'

function QuickNewPersonFields({ draft, setDraft }) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-surface-muted/50 p-4">
      <p className="eyebrow">NEW PERSON DETAILS</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="First name" required>
          <Input
            value={draft.first_name}
            onChange={(e) =>
              setDraft((d) => ({ ...d, first_name: toPascalWordsLive(e.target.value) }))
            }
            placeholder="First name"
          />
        </Field>
        <Field label="Last name" required>
          <Input
            value={draft.last_name}
            onChange={(e) =>
              setDraft((d) => ({ ...d, last_name: toPascalWordsLive(e.target.value) }))
            }
            placeholder="Khan"
          />
        </Field>
        <Field label="Gender" required>
          <Select
            value={draft.gender}
            onChange={(e) => setDraft((d) => ({ ...d, gender: e.target.value }))}
          >
            <option value="male">Male</option>
            <option value="female">Female</option>
          </Select>
        </Field>
        <Field label="Birth year (optional)">
          <Input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={draft.birth_year}
            onChange={(e) => setDraft((d) => ({ ...d, birth_year: e.target.value }))}
            placeholder="e.g. 1985"
          />
        </Field>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-xs text-text-muted">
        <input
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={draft.is_living}
          onChange={(e) => setDraft((d) => ({ ...d, is_living: e.target.checked }))}
        />
        <span>Currently living</span>
      </label>
    </div>
  )
}

function buildQuickPersonPayload(draft) {
  const year = (draft.birth_year || '').trim()
  const hasYear = /^\d{4}$/.test(year)
  return {
    first_name: toPascalWords(draft.first_name),
    last_name: toPascalWords(draft.last_name) || 'Khan',
    gender: draft.gender,
    birth_precision: hasYear ? 'year' : 'day',
    birth_date: hasYear ? `${year}-01-01` : null,
    is_living: draft.is_living,
  }
}

function ValidationBanner({ errors = [], warnings = [] }) {
  if (errors.length === 0 && warnings.length === 0) return null
  return (
    <div className="space-y-2">
      {errors.length > 0 ? (
        <div className="flex items-start gap-2 rounded-xl border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errors.join(' ')}</span>
        </div>
      ) : null}
      {warnings.length > 0 ? (
        <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{warnings.join(' ')}</span>
        </div>
      ) : null}
    </div>
  )
}

function PrecisionDateField({ label, precision, onPrecisionChange, value, onChange }) {
  return (
    <Field label={label}>
      <div className="flex gap-1.5">
        <Select
          value={precision}
          onChange={(e) => {
            onPrecisionChange(e.target.value)
            onChange('')
          }}
          className="w-24 shrink-0"
        >
          <option value="day">Day</option>
          <option value="month">Month</option>
          <option value="year">Year</option>
        </Select>
        {precision === 'year' ? (
          <Input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="YYYY"
          />
        ) : precision === 'month' ? (
          <Input type="month" value={value} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} />
        )}
      </div>
    </Field>
  )
}

function FullFormLink({ relation, personId, origin = 'tree', onClose }) {
  return (
    <Link
      to={`/people/new?relation=${relation}&relativeId=${personId}&from=${origin}`}
      onClick={onClose}
      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
    >
      <span>Full bio form</span>
      <ExternalLink className="h-3 w-3" />
    </Link>
  )
}

export function AddParentModal({ open, onClose, person, persons, graph, origin = 'tree', onSuccess }) {
  const { toast } = useToast()
  const { createPersonWithLinks } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()
  const { createUnion } = useUnionMutations()

  const personId = person?.id
  const existingParents = useMemo(
    () => graph.parentsOf.get(personId) || [],
    [graph.parentsOf, personId],
  )
  const childBirthYear = Number(getYearFromDate(person?.birth_date))
  const [currentYear] = useState(() => new Date().getFullYear())
  const likelyDeceasedParent = Boolean(childBirthYear && currentYear - childBirthYear > 85)
  const defaultParentGender = useMemo(() => {
    const hasMale = existingParents.some((p) => p.person?.gender === 'male')
    const hasFemale = existingParents.some((p) => p.person?.gender === 'female')
    if (hasMale && !hasFemale) return 'female'
    return 'male'
  }, [existingParents])

  const [mode, setMode] = useState('pick')
  const [selectedParentId, setSelectedParentId] = useState('')
  const [kind, setKind] = useState('biological')
  const [unionWithParentId, setUnionWithParentId] = useState('')
  const [recordUnion, setRecordUnion] = useState(true)
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: person?.last_name || 'Khan',
    gender: defaultParentGender,
    birth_year: '',
    is_living: !likelyDeceasedParent,
  })
  const [saving, setSaving] = useState(false)

  const excludeIds = useMemo(
    () => [person?.id, ...existingParents.map((p) => p.parentId)].filter(Boolean),
    [person?.id, existingParents],
  )

  const candidateCoParents = useMemo(() => {
    if (kind !== 'biological' && kind !== 'adopted') return []
    const targetParentId = mode === 'pick' ? selectedParentId : null
    return existingParents.filter((ep) => {
      if (!targetParentId) return true
      const alreadyMarried = (graph.unionsOf.get(ep.parentId) || []).some(
        (u) => u.partner1_id === targetParentId || u.partner2_id === targetParentId,
      )
      return !alreadyMarried
    })
  }, [existingParents, kind, mode, selectedParentId, graph.unionsOf])

  const activeCoParentId =
    unionWithParentId && candidateCoParents.some((c) => c.parentId === unionWithParentId)
      ? unionWithParentId
      : candidateCoParents[0]?.parentId || ''

  const validation = useMemo(() => {
    const parentPerson =
      mode === 'pick'
        ? graph.personById.get(selectedParentId)
        : buildQuickPersonPayload(draft)
    const linkRes = validateParentChildLink(graph, {
      childId: person?.id,
      parentId: mode === 'pick' ? selectedParentId : null,
      kind,
      childPerson: person,
      parentPerson,
    })
    const warnings = [...linkRes.warnings]
    if (mode === 'new') {
      const chrono = validatePersonChronology(parentPerson)
      warnings.push(...chrono.warnings)
      const dups = findPotentialDuplicates(persons, parentPerson)
      if (dups.length > 0) {
        warnings.push(`Possible existing match: ${dups.map((d) => getFullName(d)).join(', ')}.`)
      }
    }
    return { errors: linkRes.errors, warnings }
  }, [mode, selectedParentId, draft, person, kind, graph, persons])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (validation.errors.length > 0) {
      toast({ tone: 'error', title: 'Cannot add parent', description: validation.errors[0] })
      return
    }
    setSaving(true)
    try {
      let resolvedParentId = selectedParentId
      if (mode === 'new') {
        if (!draft.first_name.trim()) {
          toast({ tone: 'error', title: 'Enter a first name for the parent' })
          setSaving(false)
          return
        }
        const payload = buildQuickPersonPayload(draft)
        const spouseLinks =
          recordUnion && activeCoParentId
            ? [{ partner2_id: activeCoParentId, status: 'married' }]
            : []
        const created = await createPersonWithLinks.mutateAsync({
          person: payload,
          parentLinks: [{ child_id: person.id, kind }],
          spouseLinks,
        })
        resolvedParentId = created.id
      } else {
        if (!resolvedParentId) {
          toast({ tone: 'error', title: 'Select a parent first' })
          setSaving(false)
          return
        }
        await addParentChildLink.mutateAsync({
          child_id: person.id,
          parent_id: resolvedParentId,
          kind,
        })
        if (recordUnion && activeCoParentId && activeCoParentId !== resolvedParentId) {
          await createUnion
            .mutateAsync({
              partner1_id: activeCoParentId,
              partner2_id: resolvedParentId,
              status: 'married',
            })
            .catch(() => {})
        }
      }

      toast({ title: 'Parent linked' })
      onSuccess?.(resolvedParentId)
      onClose()
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not add parent',
        description: err.message,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Add parent for ${getFullName(person)}`}
      subtitle="Link an existing person first to keep lineages connected."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === 'pick' ? 'primary' : 'secondary'}
              onClick={() => setMode('pick')}
            >
              Select existing person
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'new' ? 'primary' : 'secondary'}
              onClick={() => setMode('new')}
            >
              Create new person
            </Button>
          </div>
          <FullFormLink relation="parent" personId={person.id} origin={origin} onClose={onClose} />
        </div>

        {mode === 'pick' ? (
          <Field label="Parent" required>
            <PersonPicker
              persons={persons}
              graph={graph}
              value={selectedParentId}
              onChange={setSelectedParentId}
              excludeIds={excludeIds}
              onCreateNew={(text) => {
                setDraft((d) => ({ ...d, first_name: text }))
                setMode('new')
              }}
            />
          </Field>
        ) : (
          <QuickNewPersonFields draft={draft} setDraft={setDraft} />
        )}

        <Field label="Relationship kind" required>
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="biological">Biological</option>
            <option value="adopted">Adopted</option>
            <option value="step">Step-parent</option>
            <option value="foster">Foster parent</option>
          </Select>
        </Field>

        {candidateCoParents.length > 0 ? (
          <div className="space-y-2 rounded-xl border border-border bg-surface-muted/45 p-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-text">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={recordUnion}
                onChange={(e) => setRecordUnion(e.target.checked)}
              />
              <span>
                Also record marriage with{' '}
                {getFullName(
                  candidateCoParents.find((c) => c.parentId === activeCoParentId)?.person,
                )}
              </span>
            </label>
            {recordUnion && candidateCoParents.length > 1 ? (
              <Select value={activeCoParentId} onChange={(e) => setUnionWithParentId(e.target.value)}>
                {candidateCoParents.map((cp) => (
                  <option key={cp.parentId} value={cp.parentId}>
                    {getFullName(cp.person)}
                  </option>
                ))}
              </Select>
            ) : null}
          </div>
        ) : null}

        <ValidationBanner errors={validation.errors} warnings={validation.warnings} />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || validation.errors.length > 0}>
            {saving ? 'Saving...' : 'Add Parent'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function SpouseUnionModal({
  open,
  onClose,
  person,
  persons,
  graph,
  editingUnion = null,
  origin = 'tree',
  onSuccess,
}) {
  const { toast } = useToast()
  const { createPersonWithLinks } = usePersonMutations()
  const { createUnion, updateUnion } = useUnionMutations()

  const existingSpouses = useMemo(
    () => graph.spousesOf.get(person?.id) || [],
    [graph.spousesOf, person?.id],
  )
  const excludeIds = useMemo(
    () => [person?.id, ...existingSpouses.map((s) => s.spouseId)].filter(Boolean),
    [person?.id, existingSpouses],
  )

  const [mode, setMode] = useState('pick')
  const [spouseId, setSpouseId] = useState('')
  const [status, setStatus] = useState(editingUnion?.status || 'married')
  const [startPrecision, setStartPrecision] = useState(editingUnion?.start_precision || 'day')
  const [endPrecision, setEndPrecision] = useState(editingUnion?.end_precision || 'day')
  const [startDate, setStartDate] = useState(() =>
    extractInputValueByPrecision(editingUnion?.start_date || '', editingUnion?.start_precision || 'day'),
  )
  const [endDate, setEndDate] = useState(() =>
    extractInputValueByPrecision(editingUnion?.end_date || '', editingUnion?.end_precision || 'day'),
  )
  const [notes, setNotes] = useState(editingUnion?.notes || '')
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: '',
    gender: person?.gender === 'male' ? 'female' : 'male',
    birth_year: '',
    is_living: true,
  })
  const [saving, setSaving] = useState(false)

  const normalizedStart = normalizeDateByPrecision(startDate, startPrecision)
  const normalizedEnd = normalizeDateByPrecision(endDate, endPrecision)

  const validation = useMemo(() => {
    const targetSpouseId = editingUnion
      ? editingUnion.partner1_id === person?.id
        ? editingUnion.partner2_id
        : editingUnion.partner1_id
      : spouseId
    const partner2 =
      mode === 'new' && !editingUnion
        ? buildQuickPersonPayload(draft)
        : graph.personById.get(targetSpouseId)

    const res = validateUnionInput(graph, {
      partner1Id: person?.id,
      partner2Id: mode === 'pick' || editingUnion ? targetSpouseId : null,
      partner1: person,
      partner2,
      status,
      startDate: normalizedStart || '',
      endDate: normalizedEnd || '',
      editingUnionId: editingUnion?.id || null,
    })

    const warnings = [...res.warnings]
    if (mode === 'new' && !editingUnion) {
      const dups = findPotentialDuplicates(persons, partner2)
      if (dups.length > 0) {
        warnings.push(`Possible existing match: ${dups.map((d) => getFullName(d)).join(', ')}.`)
      }
    }
    return { errors: res.errors, warnings }
  }, [
    editingUnion,
    person,
    spouseId,
    mode,
    draft,
    graph,
    status,
    normalizedStart,
    normalizedEnd,
    persons,
  ])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (validation.errors.length > 0) {
      toast({ tone: 'error', title: 'Invalid union details', description: validation.errors[0] })
      return
    }
    setSaving(true)
    try {
      if (editingUnion) {
        await updateUnion.mutateAsync({
          id: editingUnion.id,
          values: {
            status,
            start_date: normalizedStart,
            start_precision: startPrecision,
            end_date: status === 'married' ? null : normalizedEnd,
            end_precision: status === 'married' ? 'day' : endPrecision,
            notes: notes.trim() || null,
          },
        })
        toast({ title: 'Marriage updated' })
        onClose()
        return
      }

      let targetSpouseId = spouseId
      if (mode === 'new') {
        if (!draft.first_name.trim()) {
          toast({ tone: 'error', title: 'Enter spouse first name' })
          setSaving(false)
          return
        }
        const created = await createPersonWithLinks.mutateAsync({
          person: buildQuickPersonPayload(draft),
          spouseLinks: [
            {
              partner1_id: person.id,
              status,
              start_date: normalizedStart,
              start_precision: startPrecision,
              end_date: status === 'married' ? null : normalizedEnd,
              end_precision: status === 'married' ? 'day' : endPrecision,
              notes: notes.trim() || null,
            },
          ],
        })
        targetSpouseId = created.id
      } else {
        if (!targetSpouseId) {
          toast({ tone: 'error', title: 'Select a spouse from existing people first' })
          setSaving(false)
          return
        }
        await createUnion.mutateAsync({
          partner1_id: person.id,
          partner2_id: targetSpouseId,
          status,
          start_date: normalizedStart,
          start_precision: startPrecision,
          end_date: status === 'married' ? null : normalizedEnd,
          end_precision: status === 'married' ? 'day' : endPrecision,
          notes: notes.trim() || null,
        })
      }

      toast({ title: 'Marriage added' })
      onSuccess?.(targetSpouseId)
      onClose()
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not save marriage',
        description: err.message,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingUnion ? 'Edit marriage' : `Add spouse for ${getFullName(person)}`}
      subtitle={
        editingUnion
          ? 'Update marriage status or dates.'
          : 'Always pick from existing people first (required for cousin marriages).'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editingUnion ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={mode === 'pick' ? 'primary' : 'secondary'}
                  onClick={() => setMode('pick')}
                >
                  Select existing person
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={mode === 'new' ? 'primary' : 'secondary'}
                  onClick={() => setMode('new')}
                >
                  Create new person
                </Button>
              </div>
              <FullFormLink relation="spouse" personId={person.id} origin={origin} onClose={onClose} />
            </div>
            {mode === 'pick' ? (
              <Field label="Spouse (search existing people first)" required>
                <PersonPicker
                  persons={persons}
                  graph={graph}
                  value={spouseId}
                  onChange={setSpouseId}
                  excludeIds={excludeIds}
                  placeholder="Search relatives or married-in people..."
                  onCreateNew={(text) => {
                    setDraft((d) => ({ ...d, first_name: text }))
                    setMode('new')
                  }}
                />
              </Field>
            ) : (
              <QuickNewPersonFields draft={draft} setDraft={setDraft} />
            )}
          </>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Status" required>
            <Select
              value={status}
              onChange={(e) => {
                const nextStatus = e.target.value
                setStatus(nextStatus)
                if (nextStatus === 'married') setEndDate('')
              }}
            >
              <option value="married">Married</option>
              <option value="divorced">Divorced</option>
              <option value="widowed">Widowed</option>
              <option value="separated">Separated</option>
            </Select>
          </Field>

          <PrecisionDateField
            label="Start date"
            precision={startPrecision}
            onPrecisionChange={setStartPrecision}
            value={startDate}
            onChange={setStartDate}
          />
        </div>

        {status !== 'married' ? (
          <PrecisionDateField
            label="End date"
            precision={endPrecision}
            onPrecisionChange={setEndPrecision}
            value={endDate}
            onChange={setEndDate}
          />
        ) : null}

        <Field label="Notes">
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes..."
          />
        </Field>

        <ValidationBanner errors={validation.errors} warnings={validation.warnings} />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || validation.errors.length > 0}>
            {saving ? 'Saving...' : editingUnion ? 'Save Changes' : 'Add Spouse'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function AddChildModal({ open, onClose, person, persons, graph, origin = 'tree', onSuccess }) {
  const { toast } = useToast()
  const { createPersonWithLinks } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()
  const { createUnion } = useUnionMutations()

  const spouses = graph.spousesOf.get(person?.id) || []
  const defaultOtherParent = spouses[0]?.spouseId || '__unknown__'

  const [mode, setMode] = useState('new')
  const [existingChildId, setExistingChildId] = useState('')
  const [otherParentId, setOtherParentId] = useState(defaultOtherParent)
  const [kind, setKind] = useState('biological')
  const [alsoRecordUnion, setAlsoRecordUnion] = useState(true)
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: person?.last_name || 'Khan',
    gender: 'male',
    birth_year: '',
    is_living: true,
  })
  const [saving, setSaving] = useState(false)

  const personId = person?.id
  const hasExplicitOtherParent =
    Boolean(otherParentId) && otherParentId !== '__unknown__' && otherParentId !== personId
  const existingUnionWithOther = useMemo(() => {
    if (!hasExplicitOtherParent) return false
    return (graph.unionsOf.get(personId) || []).some(
      (u) => u.partner1_id === otherParentId || u.partner2_id === otherParentId,
    )
  }, [hasExplicitOtherParent, graph.unionsOf, personId, otherParentId])

  const validation = useMemo(() => {
    const childPerson =
      mode === 'pick'
        ? graph.personById.get(existingChildId)
        : buildQuickPersonPayload(draft)
    const childId = mode === 'pick' ? existingChildId : null

    const res1 = validateParentChildLink(graph, {
      childId,
      parentId: person?.id,
      kind,
      childPerson,
      parentPerson: person,
    })
    const errors = [...res1.errors]
    const warnings = [...res1.warnings]

    if (hasExplicitOtherParent) {
      const otherParent = graph.personById.get(otherParentId)
      const res2 = validateParentChildLink(graph, {
        childId,
        parentId: otherParentId,
        kind,
        childPerson,
        parentPerson: otherParent,
      })
      errors.push(...res2.errors)
      warnings.push(...res2.warnings)
    }

    if (mode === 'new') {
      const dups = findPotentialDuplicates(persons, childPerson)
      if (dups.length > 0) {
        warnings.push(`Possible existing match: ${dups.map((d) => getFullName(d)).join(', ')}.`)
      }
    }

    return {
      errors: [...new Set(errors)],
      warnings: [...new Set(warnings)],
    }
  }, [mode, existingChildId, draft, graph, person, kind, hasExplicitOtherParent, otherParentId, persons])

  const submitChild = async (addAnother) => {
    if (validation.errors.length > 0) {
      toast({ tone: 'error', title: 'Cannot add child', description: validation.errors[0] })
      return
    }
    setSaving(true)
    try {
      let resolvedChildId = existingChildId
      if (mode === 'new') {
        if (!draft.first_name.trim()) {
          toast({ tone: 'error', title: 'Enter child first name' })
          setSaving(false)
          return
        }
        const parentLinks = [{ parent_id: person.id, kind }]
        if (hasExplicitOtherParent) {
          parentLinks.push({ parent_id: otherParentId, kind })
        }
        const spouseLinks =
          hasExplicitOtherParent && !existingUnionWithOther && alsoRecordUnion
            ? [{ partner1_id: person.id, partner2_id: otherParentId, status: 'married' }]
            : []

        const created = await createPersonWithLinks.mutateAsync({
          person: buildQuickPersonPayload(draft),
          parentLinks,
          spouseLinks,
        })
        resolvedChildId = created.id
      } else {
        if (!resolvedChildId) {
          toast({ tone: 'error', title: 'Select a child' })
          setSaving(false)
          return
        }
        await addParentChildLink.mutateAsync({
          child_id: resolvedChildId,
          parent_id: person.id,
          kind,
        })
        if (hasExplicitOtherParent && otherParentId !== resolvedChildId) {
          await addParentChildLink.mutateAsync({
            child_id: resolvedChildId,
            parent_id: otherParentId,
            kind,
          })
        }
        if (hasExplicitOtherParent && !existingUnionWithOther && alsoRecordUnion) {
          await createUnion
            .mutateAsync({
              partner1_id: person.id,
              partner2_id: otherParentId,
              status: 'married',
            })
            .catch(() => {})
        }
      }

      toast({ title: 'Child added' })
      onSuccess?.(resolvedChildId)
      if (addAnother) {
        setExistingChildId('')
        setDraft((d) => ({ ...d, first_name: '', birth_year: '' }))
      } else {
        onClose()
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not add child',
        description: err.message,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Add child of ${getFullName(person)}`}
      subtitle={`Pick the other parent (or Unknown). New children default to ${person?.last_name || 'Khan'}.`}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submitChild(false)
        }}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === 'new' ? 'primary' : 'secondary'}
              onClick={() => setMode('new')}
            >
              Create new child
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'pick' ? 'primary' : 'secondary'}
              onClick={() => setMode('pick')}
            >
              Link existing person
            </Button>
          </div>
          <FullFormLink relation="child" personId={person.id} origin={origin} onClose={onClose} />
        </div>

        {mode === 'new' ? (
          <QuickNewPersonFields draft={draft} setDraft={setDraft} />
        ) : (
          <Field label="Existing child" required>
            <PersonPicker
              persons={persons}
              graph={graph}
              value={existingChildId}
              onChange={setExistingChildId}
              excludeIds={[person?.id]}
            />
          </Field>
        )}

        <Field label="Other parent">
          <PersonPicker
            persons={persons}
            graph={graph}
            value={otherParentId}
            onChange={setOtherParentId}
            excludeIds={[person?.id, existingChildId].filter(Boolean)}
            allowUnknown
            unknownLabel="Unknown / single parent link"
          />
        </Field>

        {hasExplicitOtherParent && !existingUnionWithOther ? (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-muted/45 px-3.5 py-2.5 text-xs font-medium text-text">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={alsoRecordUnion}
              onChange={(e) => setAlsoRecordUnion(e.target.checked)}
            />
            <span>
              Also record marriage between {getFullName(person)} and{' '}
              {getFullName(graph.personById.get(otherParentId))}
            </span>
          </label>
        ) : null}

        <Field label="Link kind" required>
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="biological">Biological</option>
            <option value="adopted">Adopted</option>
            <option value="step">Step-child</option>
            <option value="foster">Foster child</option>
          </Select>
        </Field>

        <ValidationBanner errors={validation.errors} warnings={validation.warnings} />

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {mode === 'new' ? (
            <Button
              type="button"
              variant="secondary"
              disabled={saving || validation.errors.length > 0}
              onClick={() => submitChild(true)}
            >
              Save &amp; Add Another
            </Button>
          ) : null}
          <Button type="submit" disabled={saving || validation.errors.length > 0}>
            {saving ? 'Saving...' : 'Add Child'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function AddSiblingModal({
  open,
  onClose,
  person,
  persons,
  graph,
  origin = 'tree',
  onSuccess,
  onSwitchToAddParent,
}) {
  const { toast } = useToast()
  const { createPersonWithLinks } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()

  const parents = useMemo(
    () => graph.parentsOf.get(person?.id) || [],
    [graph.parentsOf, person?.id],
  )
  const [selectedParentIds, setSelectedParentIds] = useState(() =>
    parents.map((p) => p.parentId),
  )
  const [parentKindsById, setParentKindsById] = useState(() => {
    const map = {}
    for (const p of parents) {
      map[p.parentId] = p.kind || 'biological'
    }
    return map
  })
  const [mode, setMode] = useState('new')
  const [existingSiblingId, setExistingSiblingId] = useState('')
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: person?.last_name || 'Khan',
    gender: 'male',
    birth_year: '',
    is_living: true,
  })
  const [saving, setSaving] = useState(false)

  const toggleParent = (pid) => {
    setSelectedParentIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid],
    )
  }

  const validation = useMemo(() => {
    const errors = []
    const warnings = []
    const siblingPerson =
      mode === 'pick'
        ? graph.personById.get(existingSiblingId)
        : buildQuickPersonPayload(draft)
    const siblingId = mode === 'pick' ? existingSiblingId : null

    for (const pid of selectedParentIds) {
      const parentObj = graph.personById.get(pid)
      const res = validateParentChildLink(graph, {
        childId: siblingId,
        parentId: pid,
        kind: parentKindsById[pid] || 'biological',
        childPerson: siblingPerson,
        parentPerson: parentObj,
      })
      errors.push(...res.errors)
      warnings.push(...res.warnings)
    }

    if (mode === 'new') {
      const dups = findPotentialDuplicates(persons, siblingPerson)
      if (dups.length > 0) {
        warnings.push(`Possible existing match: ${dups.map((d) => getFullName(d)).join(', ')}.`)
      }
    }

    return {
      errors: [...new Set(errors)],
      warnings: [...new Set(warnings)],
    }
  }, [mode, existingSiblingId, draft, selectedParentIds, parentKindsById, graph, persons])

  const submitSibling = async (addAnother) => {
    if (selectedParentIds.length === 0) {
      toast({
        tone: 'error',
        title: 'Select at least one shared parent',
        description: 'Add a parent to this person first before linking siblings.',
      })
      return
    }
    if (validation.errors.length > 0) {
      toast({ tone: 'error', title: 'Cannot add sibling', description: validation.errors[0] })
      return
    }

    setSaving(true)
    try {
      let siblingId = existingSiblingId
      if (mode === 'new') {
        if (!draft.first_name.trim()) {
          toast({ tone: 'error', title: 'Enter sibling first name' })
          setSaving(false)
          return
        }
        const parentLinks = selectedParentIds.map((pid) => ({
          parent_id: pid,
          kind: parentKindsById[pid] || 'biological',
        }))
        const created = await createPersonWithLinks.mutateAsync({
          person: buildQuickPersonPayload(draft),
          parentLinks,
        })
        siblingId = created.id
      } else {
        if (!siblingId) {
          toast({ tone: 'error', title: 'Select a person first' })
          setSaving(false)
          return
        }
        for (const parentId of selectedParentIds) {
          await addParentChildLink.mutateAsync({
            child_id: siblingId,
            parent_id: parentId,
            kind: parentKindsById[parentId] || 'biological',
          })
        }
      }

      toast({ title: 'Sibling added' })
      onSuccess?.(siblingId)
      if (addAnother) {
        setExistingSiblingId('')
        setDraft((d) => ({ ...d, first_name: '', birth_year: '' }))
      } else {
        onClose()
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not add sibling',
        description: err.message,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Add sibling of ${getFullName(person)}`}
      subtitle="Select both parents for a full sibling, or one parent for a half-sibling."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submitSibling(false)
        }}
        className="space-y-4"
      >
        {parents.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
            <span>
              No parents are linked to {getFullName(person)} yet. Add a parent first so siblings can share a parent link.
            </span>
            {onSwitchToAddParent ? (
              <Button type="button" size="sm" variant="secondary" onClick={onSwitchToAddParent}>
                Add Parent First
              </Button>
            ) : null}
          </div>
        ) : (
          <Field label="Shared parent(s) & link kind" required>
            <div className="space-y-2 rounded-xl border border-border bg-surface-muted/50 p-3">
              {parents.map((p) => {
                const checked = selectedParentIds.includes(p.parentId)
                return (
                  <div key={p.parentId} className="flex items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-text">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-primary"
                        checked={checked}
                        onChange={() => toggleParent(p.parentId)}
                      />
                      <span>{getFullName(p.person)}</span>
                    </label>
                    {checked ? (
                      <Select
                        value={parentKindsById[p.parentId] || 'biological'}
                        onChange={(e) =>
                          setParentKindsById((prev) => ({
                            ...prev,
                            [p.parentId]: e.target.value,
                          }))
                        }
                        fullWidth={false}
                        className="h-8 w-32 text-xs"
                      >
                        <option value="biological">Biological</option>
                        <option value="adopted">Adopted</option>
                        <option value="step">Step</option>
                        <option value="foster">Foster</option>
                      </Select>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </Field>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === 'new' ? 'primary' : 'secondary'}
              onClick={() => setMode('new')}
            >
              Create new sibling
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'pick' ? 'primary' : 'secondary'}
              onClick={() => setMode('pick')}
            >
              Link existing person
            </Button>
          </div>
          <FullFormLink relation="sibling" personId={person.id} origin={origin} onClose={onClose} />
        </div>

        {mode === 'new' ? (
          <QuickNewPersonFields draft={draft} setDraft={setDraft} />
        ) : (
          <Field label="Existing person" required>
            <PersonPicker
              persons={persons}
              graph={graph}
              value={existingSiblingId}
              onChange={setExistingSiblingId}
              excludeIds={[person?.id]}
            />
          </Field>
        )}

        <ValidationBanner errors={validation.errors} warnings={validation.warnings} />

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {mode === 'new' ? (
            <Button
              type="button"
              variant="secondary"
              disabled={saving || parents.length === 0 || validation.errors.length > 0}
              onClick={() => submitSibling(true)}
            >
              Save &amp; Add Another
            </Button>
          ) : null}
          <Button
            type="submit"
            disabled={saving || parents.length === 0 || validation.errors.length > 0}
          >
            {saving ? 'Saving...' : 'Add Sibling'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
