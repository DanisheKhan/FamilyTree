import { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { Button } from '../../components/ui/Button'
import { Field, Input, Select, Textarea } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { getFullName, getYearFromDate, toPascalWords, toPascalWordsLive } from '../../lib/format'
import { wouldCreateCycle } from '../../lib/relations/graph'
import { usePersonMutations } from '../people/usePersonMutations'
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
      <label className="flex items-center gap-2 text-xs text-text-muted">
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

function SoftWarningBanner({ message }) {
  if (!message) return null
  return (
    <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  )
}

export function AddParentModal({ open, onClose, person, persons, graph }) {
  const { toast } = useToast()
  const { createPerson } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()

  const [mode, setMode] = useState('pick')
  const [selectedParentId, setSelectedParentId] = useState('')
  const [kind, setKind] = useState('biological')
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: person?.last_name || 'Khan',
    gender: 'male',
    birth_year: '',
    is_living: true,
  })
  const [saving, setSaving] = useState(false)

  const existingParents = useMemo(
    () => graph.parentsOf.get(person?.id) || [],
    [graph.parentsOf, person?.id],
  )
  const bioAdoptedCount = existingParents.filter(
    (p) => p.kind === 'biological' || p.kind === 'adopted',
  ).length
  const excludeIds = useMemo(
    () => [person?.id, ...existingParents.map((p) => p.parentId)].filter(Boolean),
    [person?.id, existingParents],
  )

  const softWarning = useMemo(() => {
    const warnings = []
    if ((kind === 'biological' || kind === 'adopted') && bioAdoptedCount >= 2) {
      warnings.push(
        'This person already has 2 biological/adopted parents. Only step or foster links can be added unless an existing parent is unlinked.',
      )
    }
    const childYear = Number(getYearFromDate(person?.birth_date))
    const parentYear =
      mode === 'pick'
        ? Number(getYearFromDate(graph.personById.get(selectedParentId)?.birth_date))
        : Number(draft.birth_year)
    if (childYear && parentYear && parentYear >= childYear) {
      warnings.push(`Parent birth year (${parentYear}) is not earlier than child (${childYear}).`)
    }
    if (mode === 'pick' && selectedParentId && wouldCreateCycle(graph, person.id, selectedParentId)) {
      warnings.push('Selecting this person would create an ancestor cycle and is blocked.')
    }
    return warnings.join(' ')
  }, [kind, bioAdoptedCount, person, mode, selectedParentId, draft.birth_year, graph])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      let parentId = selectedParentId
      if (mode === 'new') {
        if (!draft.first_name.trim()) {
          toast({ tone: 'error', title: 'Enter a first name for the parent' })
          setSaving(false)
          return
        }
        const created = await createPerson.mutateAsync(buildQuickPersonPayload(draft))
        parentId = created.id
      }
      if (!parentId) {
        toast({ tone: 'error', title: 'Select a parent first' })
        setSaving(false)
        return
      }
      if (wouldCreateCycle(graph, person.id, parentId)) {
        toast({
          tone: 'error',
          title: 'Cycle blocked',
          description: 'A person cannot become their own ancestor.',
        })
        setSaving(false)
        return
      }

      await addParentChildLink.mutateAsync({
        child_id: person.id,
        parent_id: parentId,
        kind,
      })
      toast({ title: 'Parent linked' })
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

        <SoftWarningBanner message={softWarning} />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Add Parent'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function SpouseUnionModal({ open, onClose, person, persons, graph, editingUnion = null }) {
  const { toast } = useToast()
  const { createPerson } = usePersonMutations()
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
  const [startDate, setStartDate] = useState(editingUnion?.start_date || '')
  const [endDate, setEndDate] = useState(editingUnion?.end_date || '')
  const [notes, setNotes] = useState(editingUnion?.notes || '')
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: '',
    gender: person?.gender === 'male' ? 'female' : 'male',
    birth_year: '',
    is_living: true,
  })
  const [saving, setSaving] = useState(false)

  const softWarning = useMemo(() => {
    const startYear = Number((startDate || '').slice(0, 4))
    if (!startYear) return ''
    const p1Year = Number(getYearFromDate(person?.birth_date))
    const targetSpouseId = editingUnion
      ? editingUnion.partner1_id === person.id
        ? editingUnion.partner2_id
        : editingUnion.partner1_id
      : spouseId
    const p2Year =
      mode === 'new'
        ? Number(draft.birth_year)
        : Number(getYearFromDate(graph.personById.get(targetSpouseId)?.birth_date))

    if (p1Year && startYear - p1Year < 15) {
      return `Marriage start year (${startYear}) puts ${getFullName(person)} under age 15.`
    }
    if (p2Year && startYear - p2Year < 15) {
      return `Marriage start year (${startYear}) puts spouse under age 15.`
    }
    return ''
  }, [startDate, person, editingUnion, spouseId, mode, draft.birth_year, graph])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editingUnion) {
        await updateUnion.mutateAsync({
          id: editingUnion.id,
          values: {
            status,
            start_date: startDate || null,
            end_date: endDate || null,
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
        const created = await createPerson.mutateAsync(buildQuickPersonPayload(draft))
        targetSpouseId = created.id
      }

      if (!targetSpouseId) {
        toast({ tone: 'error', title: 'Select a spouse from existing people first' })
        setSaving(false)
        return
      }

      await createUnion.mutateAsync({
        partner1_id: person.id,
        partner2_id: targetSpouseId,
        status,
        start_date: startDate || null,
        end_date: endDate || null,
        notes: notes.trim() || null,
      })
      toast({ title: 'Marriage added' })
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
              <div className="space-y-2">
                <QuickNewPersonFields draft={draft} setDraft={setDraft} />
                <Button type="button" size="sm" variant="ghost" onClick={() => setMode('pick')}>
                  Back to searching existing people
                </Button>
              </div>
            )}
          </>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Status" required>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="married">Married</option>
              <option value="divorced">Divorced</option>
              <option value="widowed">Widowed</option>
              <option value="separated">Separated</option>
            </Select>
          </Field>

          <Field label="Start date">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>

          <Field label="End date">
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>

        <Field label="Notes">
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes..."
          />
        </Field>

        <SoftWarningBanner message={softWarning} />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : editingUnion ? 'Save Changes' : 'Add Spouse'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function AddChildModal({ open, onClose, person, persons, graph }) {
  const { toast } = useToast()
  const { createPerson } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()

  const spouses = graph.spousesOf.get(person?.id) || []
  const defaultOtherParent = spouses[0]?.spouseId || '__unknown__'

  const [mode, setMode] = useState('new')
  const [existingChildId, setExistingChildId] = useState('')
  const [otherParentId, setOtherParentId] = useState(defaultOtherParent)
  const [kind, setKind] = useState('biological')
  const [draft, setDraft] = useState({
    first_name: '',
    last_name: 'Khan',
    gender: 'male',
    birth_year: '',
    is_living: true,
  })
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      let childId = existingChildId
      if (mode === 'new') {
        if (!draft.first_name.trim()) {
          toast({ tone: 'error', title: 'Enter child first name' })
          setSaving(false)
          return
        }
        const created = await createPerson.mutateAsync(buildQuickPersonPayload(draft))
        childId = created.id
      }

      if (!childId) {
        toast({ tone: 'error', title: 'Select or create a child' })
        setSaving(false)
        return
      }

      if (wouldCreateCycle(graph, childId, person.id)) {
        toast({ tone: 'error', title: 'Cycle detected', description: 'Invalid parent link.' })
        setSaving(false)
        return
      }

      await addParentChildLink.mutateAsync({
        child_id: childId,
        parent_id: person.id,
        kind,
      })

      if (otherParentId && otherParentId !== '__unknown__' && otherParentId !== person.id) {
        await addParentChildLink.mutateAsync({
          child_id: childId,
          parent_id: otherParentId,
          kind,
        })
      }

      toast({ title: 'Child added' })
      onClose()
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
      subtitle="Pick the other parent (or Unknown). New children default to last name Khan."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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

        <Field label="Link kind" required>
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="biological">Biological</option>
            <option value="adopted">Adopted</option>
            <option value="step">Step-child</option>
            <option value="foster">Foster child</option>
          </Select>
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Add Child'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function AddSiblingModal({ open, onClose, person, persons, graph }) {
  const { toast } = useToast()
  const { createPerson } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()

  const parents = graph.parentsOf.get(person?.id) || []
  const [selectedParentIds, setSelectedParentIds] = useState(() =>
    parents.map((p) => p.parentId),
  )
  const [mode, setMode] = useState('new')
  const [existingSiblingId, setExistingSiblingId] = useState('')
  const [kind, setKind] = useState('biological')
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

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (selectedParentIds.length === 0) {
      toast({
        tone: 'error',
        title: 'Select at least one shared parent',
        description: 'Add a parent to this person first before linking siblings.',
      })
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
        const created = await createPerson.mutateAsync(buildQuickPersonPayload(draft))
        siblingId = created.id
      }

      if (!siblingId) {
        toast({ tone: 'error', title: 'Select a person first' })
        setSaving(false)
        return
      }

      for (const parentId of selectedParentIds) {
        await addParentChildLink.mutateAsync({
          child_id: siblingId,
          parent_id: parentId,
          kind,
        })
      }

      toast({ title: 'Sibling added' })
      onClose()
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
      <form onSubmit={handleSubmit} className="space-y-4">
        {parents.length === 0 ? (
          <SoftWarningBanner message="No parents are linked to this person yet. Add a parent first so siblings can share a parent link." />
        ) : (
          <Field label="Shared parent(s)" required>
            <div className="space-y-2 rounded-xl border border-border bg-surface-muted/50 p-3">
              {parents.map((p) => (
                <label key={p.parentId} className="flex items-center gap-2.5 text-sm text-text">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    checked={selectedParentIds.includes(p.parentId)}
                    onChange={() => toggleParent(p.parentId)}
                  />
                  <span>{getFullName(p.person)}</span>
                </label>
              ))}
            </div>
          </Field>
        )}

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

        <Field label="Parent link kind" required>
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="biological">Biological</option>
            <option value="adopted">Adopted</option>
            <option value="step">Step</option>
            <option value="foster">Foster</option>
          </Select>
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || parents.length === 0}>
            {saving ? 'Saving...' : 'Add Sibling'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
