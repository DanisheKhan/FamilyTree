import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  Heart,
  ImagePlus,
  Link2,
  Plus,
  Save,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader } from '../../components/ui/Card'
import { Field, Input, Select, Textarea } from '../../components/ui/FormFields'
import { ConfirmDialog } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { getFullName, getYearFromDate, toPascalWords, toPascalWordsLive } from '../../lib/format'
import { wouldCreateCycle } from '../../lib/relations/graph'
import { removePersonPhoto, uploadPersonPhoto } from '../../lib/storage'
import { useSession } from '../auth/useSession'
import { translateLineageKind } from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'
import { useLinkMutations } from '../links/useLinkMutations'
import { useTreeView } from '../tree/treeSidebarContext'
import { useUnionMutations } from '../unions/useUnionMutations'
import { useFamilyData } from './useFamilyData'
import {
  extractInputValueByPrecision,
  normalizeDateByPrecision,
  usePersonMutations,
} from './usePersonMutations'

const personSchema = z
  .object({
    first_name: z.string().trim().min(1, 'First name is required'),
    last_name: z.string().trim().min(1, 'Last name is required'),
    nickname: z.string().trim().optional(),
    gender: z.enum(['male', 'female']),
    birth_precision: z.enum(['day', 'month', 'year']),
    birth_input: z.string().trim().optional(),
    is_living: z.boolean(),
    death_date: z.string().trim().optional(),
    birth_place: z.string().trim().optional(),
    current_city: z.string().trim().optional(),
    occupation: z.string().trim().optional(),
    notes: z.string().trim().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.birth_input) {
      if (values.birth_precision === 'year' && !/^\d{4}$/.test(values.birth_input)) {
        ctx.addIssue({
          code: 'custom',
          path: ['birth_input'],
          message: 'Enter a 4-digit year (e.g. 1954)',
        })
      }
      if (values.birth_precision === 'month' && !/^\d{4}-\d{2}$/.test(values.birth_input)) {
        ctx.addIssue({
          code: 'custom',
          path: ['birth_input'],
          message: 'Enter a valid year and month',
        })
      }
      if (values.birth_precision === 'day' && !/^\d{4}-\d{2}-\d{2}$/.test(values.birth_input)) {
        ctx.addIssue({
          code: 'custom',
          path: ['birth_input'],
          message: 'Enter a valid date',
        })
      }
    }

    if (!values.is_living && values.death_date && values.birth_input) {
      const normalizedBirth = normalizeDateByPrecision(values.birth_input, values.birth_precision)
      if (normalizedBirth && values.death_date < normalizedBirth) {
        ctx.addIssue({
          code: 'custom',
          path: ['death_date'],
          message: 'Death date cannot be earlier than birth date',
        })
      }
    }
  })

const QUICK_RELATIONS = [
  { id: 'child', labelKey: 'child', icon: UserPlus },
  { id: 'spouse', labelKey: 'spouse', icon: Heart },
  { id: 'parent', labelKey: 'parent', icon: Plus },
  { id: 'sibling', labelKey: 'sibling', icon: Users },
]

const VALID_QUICK_RELATION_IDS = new Set(QUICK_RELATIONS.map((r) => r.id))

export function PersonFormPage() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const isEditing = Boolean(id)
  const { isUrdu, t } = useLanguage()
  const { persons, graph, isLoading } = useFamilyData()

  const existingPerson = isEditing ? graph.personById.get(id) : null
  const rawRelation = searchParams.get('relation') || ''
  const quickRelation = !isEditing && VALID_QUICK_RELATION_IDS.has(rawRelation) ? rawRelation : ''
  const relativeId = !isEditing ? searchParams.get('relativeId') || '' : ''
  const originPage = !isEditing ? searchParams.get('from') || '' : ''
  const originFocusId = !isEditing ? searchParams.get('focus') || '' : ''
  const relativePerson = quickRelation && relativeId ? graph.personById.get(relativeId) : null

  if (isEditing && isLoading) {
    return (
      <div className={`rounded-2xl border border-border bg-surface p-8 text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
        {t('loadingPersonDetails')}
      </div>
    )
  }

  if (isEditing && !isLoading && !existingPerson) {
    return (
      <Card className="p-8">
        <h2 className={`text-lg font-semibold text-text ${isUrdu ? 'font-urdu text-xl' : ''}`}>
          {t('personNotFound')}
        </h2>
        <p className={`mt-1 text-sm text-text-muted ${isUrdu ? 'font-urdu text-base' : ''}`}>
          {t('personNotFoundDesc')}
        </p>
        <Link to="/people" className="mt-4 inline-block">
          <Button variant="secondary">
            <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
              {t('backToPeople')}
            </span>
          </Button>
        </Link>
      </Card>
    )
  }

  const formKey = isEditing
    ? `edit:${id}:${existingPerson?.id || 'wait'}`
    : `new:${quickRelation}:${relativeId}:${relativePerson ? 'ready' : 'wait'}`

  return (
    <PersonFormEditor
      key={formKey}
      id={id}
      isEditing={isEditing}
      existingPerson={existingPerson}
      quickRelation={quickRelation}
      relativeId={relativeId}
      relativePerson={relativePerson}
      originPage={originPage}
      originFocusId={originFocusId}
      searchParams={searchParams}
      setSearchParams={setSearchParams}
      persons={persons}
      graph={graph}
    />
  )
}

export function PersonFormEditor({
  id,
  isEditing,
  existingPerson,
  quickRelation,
  relativeId,
  relativePerson,
  originPage,
  originFocusId,
  searchParams,
  setSearchParams,
  persons,
  graph,
  embedded = false,
  onSwitchRelation,
  onCancel,
  onSaved,
  onDeleted,
}) {
  const navigate = useNavigate()
  const { isAdmin } = useSession()
  const { isUrdu, language, t } = useLanguage()
  const { selectReturnedPerson } = useTreeView()
  const { createPerson, updatePerson, deletePerson } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()
  const { createUnion } = useUnionMutations()
  const { toast } = useToast()

  const isQuickLinkMode = Boolean(quickRelation && relativePerson)

  const relativeParents = useMemo(
    () => (relativePerson ? graph.parentsOf.get(relativePerson.id) || [] : []),
    [graph.parentsOf, relativePerson],
  )
  const relativeSpouses = useMemo(
    () => (relativePerson ? graph.spousesOf.get(relativePerson.id) || [] : []),
    [graph.spousesOf, relativePerson],
  )
  const relativeChildren = useMemo(
    () => (relativePerson ? graph.childrenOf.get(relativePerson.id) || [] : []),
    [graph.childrenOf, relativePerson],
  )

  const [duplicateMatches, setDuplicateMatches] = useState([])
  const [pendingPayload, setPendingPayload] = useState(null)
  const [pendingSaveMode, setPendingSaveMode] = useState('finish')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [connectOpen, setConnectOpen] = useState(false)
  const [parent1Id, setParent1Id] = useState('')
  const [parent2Id, setParent2Id] = useState('')
  const [parentKind, setParentKind] = useState('biological')
  const [spouseId, setSpouseId] = useState('')
  const [unionStatus, setUnionStatus] = useState('married')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [removeExistingPhoto, setRemoveExistingPhoto] = useState(false)
  const photoInputRef = useRef(null)

  // Quick-link workflow state initialized cleanly per keyed mount
  const [quickMode, setQuickMode] = useState('create')
  const [existingMatchId, setExistingMatchId] = useState('')
  const [otherParentId, setOtherParentId] = useState(
    () => (quickRelation === 'child' ? relativeSpouses[0]?.spouseId || '__unknown__' : '__unknown__'),
  )
  const [sharedParentIds, setSharedParentIds] = useState(
    () => (quickRelation === 'sibling' ? relativeParents.map((p) => p.parentId) : []),
  )
  const [quickLinkKind, setQuickLinkKind] = useState('biological')
  const [quickUnionStatus, setQuickUnionStatus] = useState('married')
  const [quickStartDate, setQuickStartDate] = useState('')
  const [quickEndDate, setQuickEndDate] = useState('')
  const [quickUnionNotes, setQuickUnionNotes] = useState('')
  const [alsoRecordSpouse, setAlsoRecordSpouse] = useState(false)
  const [linkingExisting, setLinkingExisting] = useState(false)

  const defaultFormValues = useMemo(() => {
    if (isEditing && existingPerson) {
      return {
        first_name: existingPerson.first_name,
        last_name: existingPerson.last_name,
        nickname: existingPerson.nickname || '',
        gender: existingPerson.gender,
        birth_precision: existingPerson.birth_precision || 'day',
        birth_input: extractInputValueByPrecision(
          existingPerson.birth_date,
          existingPerson.birth_precision || 'day',
        ),
        is_living: existingPerson.is_living,
        death_date: existingPerson.death_date || '',
        birth_place: existingPerson.birth_place || '',
        current_city: existingPerson.current_city || '',
        occupation: existingPerson.occupation || '',
        notes: existingPerson.notes || '',
      }
    }

    let defaultLastName = 'Khan'
    let defaultGender = 'male'
    if (isQuickLinkMode && relativePerson) {
      defaultLastName =
        quickRelation === 'spouse' ? '' : toPascalWords(relativePerson.last_name) || 'Khan'
      if (quickRelation === 'spouse') {
        defaultGender = relativePerson.gender === 'male' ? 'female' : 'male'
      } else if (quickRelation === 'parent') {
        const hasMaleParent = relativeParents.some((p) => p.person?.gender === 'male')
        const hasFemaleParent = relativeParents.some((p) => p.person?.gender === 'female')
        if (hasMaleParent && !hasFemaleParent) defaultGender = 'female'
      }
    }

    return {
      first_name: '',
      last_name: defaultLastName,
      nickname: '',
      gender: defaultGender,
      birth_precision: 'day',
      birth_input: '',
      is_living: true,
      death_date: '',
      birth_place: '',
      current_city: '',
      occupation: '',
      notes: '',
    }
  }, [isEditing, existingPerson, isQuickLinkMode, relativePerson, quickRelation, relativeParents])

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(personSchema),
    defaultValues: defaultFormValues,
  })

  // Focus first name automatically when entering quick-link creation
  useEffect(() => {
    if (isQuickLinkMode && quickMode === 'create') {
      const timer = window.setTimeout(() => setFocus('first_name'), 40)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [isQuickLinkMode, quickMode, setFocus])

  const birthPrecision = useWatch({ control, name: 'birth_precision' })
  const genderValue = useWatch({ control, name: 'gender' })
  const isLiving = useWatch({ control, name: 'is_living' })
  const birthInput = useWatch({ control, name: 'birth_input' })
  const deathDate = useWatch({ control, name: 'death_date' })

  const firstNameValue = useWatch({ control, name: 'first_name' })
  const lastNameValue = useWatch({ control, name: 'last_name' })

  const backUrl = useMemo(() => {
    if (isEditing) return `/people/${id}`
    if (originPage === 'tree') {
      if (originFocusId) return `/?focus=${originFocusId}`
      if (relativeId) return `/?person=${relativeId}`
      return '/'
    }
    if (originPage === 'profile' && relativeId) return `/people/${relativeId}`
    return '/people'
  }, [isEditing, id, originPage, originFocusId, relativeId])

  const getSuccessRedirectUrl = useCallback(
    (targetPersonId, usedLinkExisting = false) => {
      if (originPage === 'tree') {
        if (originFocusId) return `/?focus=${originFocusId}&person=${targetPersonId}`
        return `/?person=${targetPersonId}`
      }
      if (originPage === 'profile' && usedLinkExisting && relativeId) {
        return `/people/${relativeId}`
      }
      return `/people/${targetPersonId}`
    },
    [originPage, originFocusId, relativeId],
  )

  // Soft warning check (does not block saving)
  const softWarning = useMemo(() => {
    const birthYear = Number((birthInput || '').slice(0, 4))
    const deathYear = Number((deathDate || '').slice(0, 4))
    if (birthYear && deathYear && deathYear - birthYear > 115) {
      return `Age between ${birthYear} and ${deathYear} exceeds 115 years — double-check dates.`
    }
    return ''
  }, [birthInput, deathDate])

  // Relation-specific validations & soft warnings in Quick Link mode
  const quickSoftWarning = useMemo(() => {
    if (!isQuickLinkMode || !relativePerson) return ''
    const warnings = []

    if (quickRelation === 'parent') {
      const bioAdoptedCount = relativeParents.filter(
        (p) => p.kind === 'biological' || p.kind === 'adopted',
      ).length
      if ((quickLinkKind === 'biological' || quickLinkKind === 'adopted') && bioAdoptedCount >= 2) {
        warnings.push(
          'This person already has 2 biological/adopted parents. Only step or foster links can be added unless an existing parent is unlinked.',
        )
      }
      const childYear = Number(getYearFromDate(relativePerson.birth_date))
      const parentYear =
        quickMode === 'link'
          ? Number(getYearFromDate(graph.personById.get(existingMatchId)?.birth_date))
          : Number((birthInput || '').slice(0, 4))
      if (childYear && parentYear && parentYear >= childYear) {
        warnings.push(`Parent birth year (${parentYear}) is not earlier than child (${childYear}).`)
      }
      if (quickMode === 'link' && existingMatchId && wouldCreateCycle(graph, relativePerson.id, existingMatchId)) {
        warnings.push('Selecting this person would create an ancestor cycle and is blocked.')
      }
    }

    if (quickRelation === 'child' && quickMode === 'link' && existingMatchId) {
      if (wouldCreateCycle(graph, existingMatchId, relativePerson.id)) {
        warnings.push('Selecting this person would create an ancestor cycle and is blocked.')
      }
    }

    if (quickRelation === 'spouse') {
      const startYear = Number((quickStartDate || '').slice(0, 4))
      if (startYear) {
        const p1Year = Number(getYearFromDate(relativePerson.birth_date))
        const p2Year =
          quickMode === 'link'
            ? Number(getYearFromDate(graph.personById.get(existingMatchId)?.birth_date))
            : Number((birthInput || '').slice(0, 4))
        if (p1Year && startYear - p1Year < 15) {
          warnings.push(
            `Marriage start year (${startYear}) puts ${getFullName(relativePerson)} under age 15.`,
          )
        }
        if (p2Year && startYear - p2Year < 15) {
          warnings.push(`Marriage start year (${startYear}) puts spouse under age 15.`)
        }
      }
    }

    return warnings.join(' ')
  }, [
    isQuickLinkMode,
    relativePerson,
    quickRelation,
    relativeParents,
    quickLinkKind,
    quickMode,
    existingMatchId,
    birthInput,
    quickStartDate,
    graph,
  ])

  const quickExcludeIds = useMemo(() => {
    if (!relativePerson) return []
    if (quickRelation === 'child') {
      return [relativePerson.id, ...relativeChildren.map((c) => c.childId)]
    }
    if (quickRelation === 'spouse') {
      return [relativePerson.id, ...relativeSpouses.map((s) => s.spouseId)]
    }
    if (quickRelation === 'parent') {
      return [relativePerson.id, ...relativeParents.map((p) => p.parentId)]
    }
    return [relativePerson.id]
  }, [relativePerson, quickRelation, relativeChildren, relativeSpouses, relativeParents])

  const soleExistingParentForSpousePrompt = useMemo(() => {
    if (quickRelation !== 'parent' || relativeParents.length !== 1) return null
    if (quickLinkKind !== 'biological' && quickLinkKind !== 'adopted') return null
    const sole = relativeParents[0]
    if ((graph.spousesOf.get(sole.parentId) || []).length > 0) return null
    return sole.person
  }, [quickRelation, relativeParents, quickLinkKind, graph.spousesOf])

  const switchQuickRelation = (nextRel) => {
    if (embedded && onSwitchRelation) {
      onSwitchRelation(nextRel)
      return
    }
    const next = new URLSearchParams(searchParams)
    if (nextRel) {
      next.set('relation', nextRel)
    } else {
      next.delete('relation')
      next.delete('relativeId')
    }
    setSearchParams(next, { replace: true })
  }

  // Linked relations check for safe deletion
  const linkedRelationsSummary = useMemo(() => {
    const targetId = id || existingPerson?.id
    if (!isEditing || !targetId) return []
    const items = []
    const parents = graph.parentsOf.get(targetId) || []
    const children = graph.childrenOf.get(targetId) || []
    const spouses = graph.spousesOf.get(targetId) || []

    if (parents.length > 0) {
      items.push(`Parents (${parents.map((p) => getFullName(p.person)).join(', ')})`)
    }
    if (spouses.length > 0) {
      items.push(`Marriages (${spouses.map((s) => getFullName(s.person)).join(', ')})`)
    }
    if (children.length > 0) {
      items.push(`Children (${children.map((c) => getFullName(c.person)).join(', ')})`)
    }
    return items
  }, [isEditing, id, existingPerson?.id, graph])

  function buildDbPayload(values) {
    const birthDate = normalizeDateByPrecision(values.birth_input, values.birth_precision)
    return {
      first_name: toPascalWords(values.first_name),
      last_name: toPascalWords(values.last_name) || 'Khan',
      nickname: toPascalWords(values.nickname) || null,
      gender: values.gender,
      birth_precision: values.birth_precision,
      birth_date: birthDate,
      is_living: values.is_living,
      death_date: values.is_living ? null : values.death_date?.trim() || null,
      birth_place: toPascalWords(values.birth_place) || null,
      current_city: toPascalWords(values.current_city) || null,
      occupation: toPascalWords(values.occupation) || null,
      notes: values.notes?.trim() || null,
    }
  }

  async function applyQuickRelationshipLinks(targetPersonId) {
    if (!isQuickLinkMode || !relativePerson) return
    if (quickRelation === 'child') {
      if (wouldCreateCycle(graph, targetPersonId, relativePerson.id)) {
        throw new Error('Selecting this person would create an ancestor cycle.')
      }
      await addParentChildLink.mutateAsync({
        child_id: targetPersonId,
        parent_id: relativePerson.id,
        kind: quickLinkKind,
      })
      if (
        otherParentId &&
        otherParentId !== '__unknown__' &&
        otherParentId !== relativePerson.id &&
        otherParentId !== targetPersonId
      ) {
        await addParentChildLink.mutateAsync({
          child_id: targetPersonId,
          parent_id: otherParentId,
          kind: quickLinkKind,
        })
      }
    } else if (quickRelation === 'spouse') {
      await createUnion.mutateAsync({
        partner1_id: relativePerson.id,
        partner2_id: targetPersonId,
        status: quickUnionStatus,
        start_date: quickStartDate || null,
        end_date: quickEndDate || null,
        notes: quickUnionNotes.trim() || null,
      })
    } else if (quickRelation === 'parent') {
      if (wouldCreateCycle(graph, relativePerson.id, targetPersonId)) {
        throw new Error('A person cannot become their own ancestor.')
      }
      await addParentChildLink.mutateAsync({
        child_id: relativePerson.id,
        parent_id: targetPersonId,
        kind: quickLinkKind,
      })
      if (alsoRecordSpouse && soleExistingParentForSpousePrompt && soleExistingParentForSpousePrompt.id !== targetPersonId) {
        await createUnion.mutateAsync({
          partner1_id: soleExistingParentForSpousePrompt.id,
          partner2_id: targetPersonId,
          status: 'married',
        })
      }
    } else if (quickRelation === 'sibling') {
      if (sharedParentIds.length === 0) {
        throw new Error('Select at least one shared parent.')
      }
      for (const pid of sharedParentIds) {
        await addParentChildLink.mutateAsync({
          child_id: targetPersonId,
          parent_id: pid,
          kind: quickLinkKind,
        })
      }
    }
  }

  function resetFormForAnother(lastUsedGender) {
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setPhotoFile(null)
    setPhotoPreview('')
    setRemoveExistingPhoto(false)
    setExistingMatchId('')
    setAlsoRecordSpouse(false)

    const preservedLastName =
      quickRelation === 'spouse' ? '' : toPascalWords(relativePerson?.last_name) || 'Khan'
    const nextGender =
      quickRelation === 'parent' && lastUsedGender === 'male'
        ? 'female'
        : quickRelation === 'spouse'
          ? relativePerson?.gender === 'male'
            ? 'female'
            : 'male'
          : lastUsedGender || 'male'

    reset({
      first_name: '',
      last_name: preservedLastName,
      nickname: '',
      gender: nextGender,
      birth_precision: 'day',
      birth_input: '',
      is_living: true,
      death_date: '',
      birth_place: '',
      current_city: '',
      occupation: '',
      notes: '',
    })
    window.setTimeout(() => setFocus('first_name'), 40)
  }

  async function savePayload(payload, saveMode = 'finish') {
    try {
      if (isEditing) {
        const targetId = id || existingPerson?.id
        let nextPhotoPath = existingPerson?.photo_path || null
        if (removeExistingPhoto) {
          nextPhotoPath = null
        }
        if (photoFile) {
          nextPhotoPath = await uploadPersonPhoto(targetId, photoFile)
        }
        const updated = await updatePerson.mutateAsync({
          id: targetId,
          values: { ...payload, photo_path: nextPhotoPath },
        })
        if (
          (removeExistingPhoto || photoFile) &&
          existingPerson?.photo_path &&
          existingPerson.photo_path !== nextPhotoPath
        ) {
          removePersonPhoto(existingPerson.photo_path).catch(() => {})
        }
        toast({ title: 'Person updated', description: getFullName(updated) })
        if (embedded && onSaved) {
          selectReturnedPerson(updated.id)
          onSaved(updated.id)
        } else {
          navigate(`/people/${updated.id}`)
        }
      } else {
        if (isQuickLinkMode && quickRelation === 'sibling' && sharedParentIds.length === 0) {
          toast({
            tone: 'error',
            title: 'Select at least one shared parent',
            description: 'Add a parent first before adding siblings.',
          })
          return
        }

        const created = await createPerson.mutateAsync(payload)
        if (photoFile) {
          const uploadedPath = await uploadPersonPhoto(created.id, photoFile)
          await updatePerson.mutateAsync({
            id: created.id,
            values: { photo_path: uploadedPath },
          })
        }

        if (isQuickLinkMode) {
          await applyQuickRelationshipLinks(created.id)
        } else {
          const parentIds = [parent1Id, parent2Id].filter(
            (pid, idx, arr) => pid && arr.indexOf(pid) === idx,
          )
          for (const pid of parentIds) {
            await addParentChildLink.mutateAsync({
              child_id: created.id,
              parent_id: pid,
              kind: parentKind,
            })
          }
          if (spouseId && !parentIds.includes(spouseId)) {
            await createUnion.mutateAsync({
              partner1_id: created.id,
              partner2_id: spouseId,
              status: unionStatus,
            })
          }
        }

        toast({ title: 'Person added', description: getFullName(created) })
        if (saveMode === 'another' && isQuickLinkMode) {
          resetFormForAnother(payload.gender)
        } else if (embedded && onSaved) {
          selectReturnedPerson(created.id)
          onSaved(created.id)
        } else {
          if (originPage === 'tree') selectReturnedPerson(created.id)
          navigate(getSuccessRedirectUrl(created.id, false))
        }
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not save person',
        description: err.message || 'Check your permissions and input values.',
      })
    }
  }

  async function handleLinkExisting(saveMode = 'finish') {
    if (!isQuickLinkMode || !relativePerson) return
    if (!existingMatchId) {
      toast({ tone: 'error', title: 'Select an existing person first' })
      return
    }
    if (quickRelation === 'sibling' && sharedParentIds.length === 0) {
      toast({ tone: 'error', title: 'Select at least one shared parent' })
      return
    }

    setLinkingExisting(true)
    try {
      await applyQuickRelationshipLinks(existingMatchId)
      const linkedPerson = graph.personById.get(existingMatchId)
      toast({
        title: 'Relationship linked',
        description: linkedPerson ? getFullName(linkedPerson) : undefined,
      })
      if (saveMode === 'another') {
        setExistingMatchId('')
        setAlsoRecordSpouse(false)
      } else if (embedded && onSaved) {
        selectReturnedPerson(existingMatchId)
        onSaved(existingMatchId)
      } else {
        if (originPage === 'tree') selectReturnedPerson(existingMatchId)
        navigate(getSuccessRedirectUrl(existingMatchId, true))
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not link person',
        description: err.message || 'Check relationship rules and cycles.',
      })
    } finally {
      setLinkingExisting(false)
    }
  }

  const submitWithMode = (saveMode) =>
    handleSubmit(async (values) => {
      const payload = buildDbPayload(values)

      // Duplicate check on create: same first name + same birth date/year
      if (!isEditing && payload.birth_date) {
        const targetYear = getYearFromDate(payload.birth_date)
        const matches = persons.filter((p) => {
          if (p.first_name.trim().toLowerCase() !== payload.first_name.toLowerCase()) return false
          if (!p.birth_date) return false
          if (p.birth_date === payload.birth_date) return true
          return (
            (payload.birth_precision === 'year' || p.birth_precision === 'year') &&
            getYearFromDate(p.birth_date) === targetYear
          )
        })
        if (matches.length > 0) {
          setDuplicateMatches(matches)
          setPendingPayload(payload)
          setPendingSaveMode(saveMode)
          return
        }
      }

      await savePayload(payload, saveMode)
    })

  const onSubmit = submitWithMode('finish')

  const handleConfirmDelete = async () => {
    try {
      const targetId = id || existingPerson?.id
      await deletePerson.mutateAsync(targetId)
      toast({ title: 'Person deleted' })
      if (embedded && onDeleted) {
        onDeleted(targetId)
      } else if (embedded && onCancel) {
        onCancel()
      } else {
        navigate('/people')
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Delete blocked',
        description: err.message || 'Unlink all relationships before deleting.',
      })
    } finally {
      setDeleteDialogOpen(false)
    }
  }

  const quickHeadingTitle = useMemo(() => {
    if (!isQuickLinkMode || !relativePerson) return ''
    const name = getFullName(relativePerson)
    if (quickRelation === 'child') return t('quickAddChildTitle', { name })
    if (quickRelation === 'spouse') return t('quickAddSpouseTitle', { name })
    if (quickRelation === 'parent') return t('quickAddParentTitle', { name })
    return t('quickAddSiblingTitle', { name })
  }, [isQuickLinkMode, relativePerson, quickRelation, t])

  const quickHeadingSubtitle = useMemo(() => {
    if (!isQuickLinkMode || !relativePerson) return ''
    const lastName = toPascalWords(relativePerson.last_name) || 'Khan'
    if (quickRelation === 'child') return t('quickAddChildSubtitle', { lastName })
    if (quickRelation === 'spouse') return t('quickAddSpouseSubtitle')
    if (quickRelation === 'parent') return t('quickAddParentSubtitle')
    return t('quickAddSiblingSubtitle')
  }, [isQuickLinkMode, relativePerson, quickRelation, t])

  return (
    <div className={embedded ? 'flex min-h-0 flex-1 flex-col' : 'space-y-6'}>
      {embedded ? (
        <>
          {/* Header matching SidePanel */}
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 pt-3 pb-3.5">
            <div className="flex min-w-0 items-center gap-3">
              {isEditing && existingPerson ? (
                <Avatar person={existingPerson} size="md" showStatusDot />
              ) : relativePerson ? (
                <Avatar person={relativePerson} size="md" showStatusDot />
              ) : null}
              <div className="min-w-0">
                <h2 className={`truncate text-base font-semibold text-text ${isUrdu ? 'font-urdu text-lg' : ''}`}>
                  {isEditing && existingPerson ? getFullName(existingPerson) : quickHeadingTitle}
                </h2>
                {(isEditing ? t('formEditSubtitle') : quickHeadingSubtitle) ? (
                  <p className={`mt-0.5 line-clamp-2 text-xs text-text-muted ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                    {isEditing ? t('formEditSubtitle') : quickHeadingSubtitle}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onCancel}
                title={
                  isEditing && existingPerson
                    ? getFullName(existingPerson)
                    : relativePerson
                      ? getFullName(relativePerson)
                      : t('backToTree')
                }
                aria-label={`Back to ${
                  isEditing && existingPerson
                    ? getFullName(existingPerson)
                    : relativePerson
                      ? getFullName(relativePerson)
                      : 'inspector'
                }`}
                className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-surface-muted hover:text-primary"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onCancel}
                aria-label={isEditing ? 'Close edit panel' : 'Close quick add panel'}
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-muted hover:text-text lg:h-8 lg:w-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isEditing && isQuickLinkMode ? (
            <>
              {/* Relation Switcher matching SidePanel Quick Link bar */}
              <div className="shrink-0 border-b border-border bg-surface-muted/35 px-4 py-2.5">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {QUICK_RELATIONS.map((rel) => {
                    const Icon = rel.icon
                    const active = quickRelation === rel.id
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => switchQuickRelation(rel.id)}
                        className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-lg border px-1.5 text-[11.5px] font-medium transition-colors ${
                          active
                            ? 'border-primary bg-primary text-white shadow-xs'
                            : 'border-border bg-surface text-text-muted hover:border-primary/40 hover:text-text'
                        } ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        <span className="truncate">{t(rel.labelKey)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Segmented Mode Tabs matching SidePanel Overview / Family tabs */}
              <div className="shrink-0 border-b border-border px-4 py-2" dir={isUrdu ? 'rtl' : 'ltr'}>
                <div className="grid grid-cols-2 rounded-xl border border-border bg-surface-muted/70 p-0.5">
                  <button
                    type="button"
                    onClick={() => setQuickMode('create')}
                    className={`h-7 cursor-pointer truncate rounded-lg px-2 text-xs font-medium transition-colors ${
                      isUrdu ? 'font-urdu text-sm leading-none' : ''
                    } ${
                      quickMode === 'create'
                        ? 'bg-surface font-semibold text-text shadow-xs'
                        : 'text-text-muted hover:text-text'
                    }`}
                  >
                    {t('quickAddModeCreate')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickMode('link')}
                    className={`h-7 cursor-pointer truncate rounded-lg px-2 text-xs font-medium transition-colors ${
                      isUrdu ? 'font-urdu text-sm leading-none' : ''
                    } ${
                      quickMode === 'link'
                        ? 'bg-surface font-semibold text-text shadow-xs'
                        : 'text-text-muted hover:text-text'
                    }`}
                  >
                    {t('quickAddModeLink')}
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </>
      ) : (
        <PageHeader
          eyebrow={
            <span className={isUrdu ? 'font-urdu text-xs normal-case' : ''}>
              {isEditing
                ? t('formEditEyebrow')
                : isQuickLinkMode
                  ? t('quickLink')
                  : t('formNewEyebrow')}
            </span>
          }
          title={
            <span className={isUrdu && !isEditing ? 'font-urdu text-3xl' : ''}>
              {isEditing
                ? getFullName(existingPerson)
                : isQuickLinkMode
                  ? quickHeadingTitle
                  : t('addPerson')}
            </span>
          }
          subtitle={
            <span className={isUrdu ? 'font-urdu text-base' : ''}>
              {isEditing
                ? t('formEditSubtitle')
                : isQuickLinkMode
                  ? quickHeadingSubtitle
                  : t('formAddSubtitle')}
            </span>
          }
          actions={
            <Link to={backUrl}>
              <Button variant="secondary">
                <ArrowLeft className="h-4 w-4" />
                <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                  {isEditing || originPage === 'profile'
                    ? t('backToProfile')
                    : originPage === 'tree'
                      ? t('backToTree')
                      : t('backToPeople')}
                </span>
              </Button>
            </Link>
          }
        />
      )}

      <div className={embedded ? 'min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3.5' : 'space-y-6'}>
      {isQuickLinkMode && relativePerson ? (
        embedded ? (
          <div className="space-y-3 border-b border-border pb-4" dir={isUrdu ? 'rtl' : 'ltr'}>
            {quickMode === 'link' ? (
              <Field
                label={
                  <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                    {t('existingPersonLabel')}
                  </span>
                }
                required
              >
                <PersonPicker
                  persons={persons}
                  graph={graph}
                  value={existingMatchId}
                  onChange={setExistingMatchId}
                  excludeIds={quickExcludeIds}
                  onCreateNew={(typedName) => {
                    setValue('first_name', toPascalWordsLive(typedName || ''))
                    setQuickMode('create')
                    window.setTimeout(() => setFocus('first_name'), 40)
                  }}
                />
              </Field>
            ) : null}

            {quickRelation === 'child' ? (
              <div className="grid grid-cols-1 gap-3">
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('otherParentLabel')}
                    </span>
                  }
                >
                  <PersonPicker
                    persons={persons}
                    graph={graph}
                    value={otherParentId}
                    onChange={setOtherParentId}
                    excludeIds={[relativePerson.id, existingMatchId].filter(Boolean)}
                    allowUnknown
                    unknownLabel={t('otherSingleParent')}
                  />
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('parentRelKind')}</span>
                  }
                >
                  <Select value={quickLinkKind} onChange={(e) => setQuickLinkKind(e.target.value)}>
                    <option value="biological">{translateLineageKind(language, 'biological')}</option>
                    <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                    <option value="step">{translateLineageKind(language, 'step')}</option>
                    <option value="foster">{translateLineageKind(language, 'foster')}</option>
                  </Select>
                </Field>
              </div>
            ) : null}

            {quickRelation === 'spouse' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('marriageStatus')}</span>
                  }
                >
                  <Select
                    value={quickUnionStatus}
                    onChange={(e) => setQuickUnionStatus(e.target.value)}
                  >
                    <option value="married">{t('guideMarriedTitle')}</option>
                    <option value="widowed">{t('guideWidowedTitle')}</option>
                    <option value="divorced">{t('guideDivorcedTitle')}</option>
                    <option value="separated">{t('guideDivorcedTitle')}</option>
                  </Select>
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('marriageStartDate')}
                    </span>
                  }
                >
                  <Input
                    type="date"
                    value={quickStartDate}
                    onChange={(e) => setQuickStartDate(e.target.value)}
                  />
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('marriageEndDate')}
                    </span>
                  }
                >
                  <Input
                    type="date"
                    value={quickEndDate}
                    onChange={(e) => setQuickEndDate(e.target.value)}
                  />
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('marriageNotesLabel')}
                    </span>
                  }
                >
                  <Input
                    value={quickUnionNotes}
                    onChange={(e) => setQuickUnionNotes(e.target.value)}
                    placeholder={t('optional')}
                  />
                </Field>
              </div>
            ) : null}

            {quickRelation === 'parent' ? (
              <div className="space-y-3">
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('parentRelKind')}</span>
                  }
                >
                  <Select
                    value={quickLinkKind}
                    onChange={(e) => setQuickLinkKind(e.target.value)}
                  >
                    <option value="biological">{translateLineageKind(language, 'biological')}</option>
                    <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                    <option value="step">{translateLineageKind(language, 'step')}</option>
                    <option value="foster">{translateLineageKind(language, 'foster')}</option>
                  </Select>
                </Field>

                {soleExistingParentForSpousePrompt ? (
                  <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-muted/50 px-3 py-2 text-xs">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={alsoRecordSpouse}
                      onChange={(e) => setAlsoRecordSpouse(e.target.checked)}
                    />
                    <span className={`font-medium text-text ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                      {t('alsoRecordSpouseWith', {
                        name: getFullName(soleExistingParentForSpousePrompt),
                      })}
                    </span>
                  </label>
                ) : null}
              </div>
            ) : null}

            {quickRelation === 'sibling' ? (
              <div className="space-y-3">
                {relativeParents.length === 0 ? (
                  <div className="flex flex-col gap-2.5 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                        {t('noSharedParentsHint', { name: getFullName(relativePerson) })}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => switchQuickRelation('parent')}
                    >
                      <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                        {t('switchToAddParent')}
                      </span>
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Field
                      label={
                        <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                          {t('sharedParentsLabel')}
                        </span>
                      }
                      required
                    >
                      <div className="space-y-2 rounded-xl border border-border bg-surface-muted/50 p-2.5">
                        {relativeParents.map((p) => (
                          <label
                            key={p.parentId}
                            className="flex cursor-pointer items-center gap-2.5 text-xs text-text"
                          >
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-primary"
                              checked={sharedParentIds.includes(p.parentId)}
                              onChange={() =>
                                setSharedParentIds((prev) =>
                                  prev.includes(p.parentId)
                                    ? prev.filter((item) => item !== p.parentId)
                                    : [...prev, p.parentId],
                                )
                              }
                            />
                            <span>{getFullName(p.person)}</span>
                          </label>
                        ))}
                      </div>
                    </Field>
                    <Field
                      label={
                        <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                          {t('parentRelKind')}
                        </span>
                      }
                    >
                      <Select
                        value={quickLinkKind}
                        onChange={(e) => setQuickLinkKind(e.target.value)}
                      >
                        <option value="biological">
                          {translateLineageKind(language, 'biological')}
                        </option>
                        <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                        <option value="step">{translateLineageKind(language, 'step')}</option>
                        <option value="foster">{translateLineageKind(language, 'foster')}</option>
                      </Select>
                    </Field>
                  </div>
                )}
              </div>
            ) : null}

            {quickSoftWarning ? (
              <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{quickSoftWarning}</span>
              </div>
            ) : null}
          </div>
        ) : (
        <Card className="border-primary/20 bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar person={relativePerson} size="md" showStatusDot />
              <div className="min-w-0">
                <p className={`eyebrow text-[10px] ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {t('quickLink')}
                </p>
                <p className="truncate text-sm font-semibold text-text">
                  {getFullName(relativePerson)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_RELATIONS.map((rel) => {
                const Icon = rel.icon
                const active = quickRelation === rel.id
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => switchQuickRelation(rel.id)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                      active
                        ? 'border-primary bg-primary text-white shadow-xs'
                        : 'border-border bg-surface-muted/50 text-text-muted hover:border-primary/35 hover:text-text'
                    } ${isUrdu ? 'font-urdu text-sm leading-none' : ''}`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{t(rel.labelKey)}</span>
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => switchQuickRelation('')}
                title={t('standaloneModeBtn')}
                className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs text-text-muted transition-colors hover:bg-surface-muted hover:text-text ${
                  isUrdu ? 'font-urdu text-xs' : ''
                }`}
              >
                <X className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('standaloneModeBtn')}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-4" dir={isUrdu ? 'rtl' : 'ltr'}>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={quickMode === 'create' ? 'primary' : 'secondary'}
                onClick={() => setQuickMode('create')}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                  {t('quickAddModeCreate')}
                </span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={quickMode === 'link' ? 'primary' : 'secondary'}
                onClick={() => setQuickMode('link')}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                  {t('quickAddModeLink')}
                </span>
              </Button>
            </div>

            {quickMode === 'link' ? (
              <Field
                label={
                  <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                    {t('existingPersonLabel')}
                  </span>
                }
                required
              >
                <PersonPicker
                  persons={persons}
                  graph={graph}
                  value={existingMatchId}
                  onChange={setExistingMatchId}
                  excludeIds={quickExcludeIds}
                  onCreateNew={(typedName) => {
                    setValue('first_name', toPascalWordsLive(typedName || ''))
                    setQuickMode('create')
                    window.setTimeout(() => setFocus('first_name'), 40)
                  }}
                />
              </Field>
            ) : null}

            {quickRelation === 'child' ? (
              <div className={embedded ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-4 md:grid-cols-2'}>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('otherParentLabel')}
                    </span>
                  }
                >
                  <PersonPicker
                    persons={persons}
                    graph={graph}
                    value={otherParentId}
                    onChange={setOtherParentId}
                    excludeIds={[relativePerson.id, existingMatchId].filter(Boolean)}
                    allowUnknown
                    unknownLabel={t('otherSingleParent')}
                  />
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('parentRelKind')}</span>
                  }
                >
                  <Select value={quickLinkKind} onChange={(e) => setQuickLinkKind(e.target.value)}>
                    <option value="biological">{translateLineageKind(language, 'biological')}</option>
                    <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                    <option value="step">{translateLineageKind(language, 'step')}</option>
                    <option value="foster">{translateLineageKind(language, 'foster')}</option>
                  </Select>
                </Field>
              </div>
            ) : null}

            {quickRelation === 'spouse' ? (
              <div className={embedded ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'}>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('marriageStatus')}</span>
                  }
                >
                  <Select
                    value={quickUnionStatus}
                    onChange={(e) => setQuickUnionStatus(e.target.value)}
                  >
                    <option value="married">{t('guideMarriedTitle')}</option>
                    <option value="widowed">{t('guideWidowedTitle')}</option>
                    <option value="divorced">{t('guideDivorcedTitle')}</option>
                    <option value="separated">{t('guideDivorcedTitle')}</option>
                  </Select>
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('marriageStartDate')}
                    </span>
                  }
                >
                  <Input
                    type="date"
                    value={quickStartDate}
                    onChange={(e) => setQuickStartDate(e.target.value)}
                  />
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('marriageEndDate')}
                    </span>
                  }
                >
                  <Input
                    type="date"
                    value={quickEndDate}
                    onChange={(e) => setQuickEndDate(e.target.value)}
                  />
                </Field>
                <Field
                  label={
                    <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                      {t('marriageNotesLabel')}
                    </span>
                  }
                >
                  <Input
                    value={quickUnionNotes}
                    onChange={(e) => setQuickUnionNotes(e.target.value)}
                    placeholder={t('optional')}
                  />
                </Field>
              </div>
            ) : null}

            {quickRelation === 'parent' ? (
              <div className={embedded ? 'space-y-3' : 'space-y-3'}>
                <div className={embedded ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-4 md:grid-cols-2'}>
                  <Field
                    label={
                      <span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('parentRelKind')}</span>
                    }
                  >
                    <Select
                      value={quickLinkKind}
                      onChange={(e) => setQuickLinkKind(e.target.value)}
                    >
                      <option value="biological">{translateLineageKind(language, 'biological')}</option>
                      <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                      <option value="step">{translateLineageKind(language, 'step')}</option>
                      <option value="foster">{translateLineageKind(language, 'foster')}</option>
                    </Select>
                  </Field>

                  {soleExistingParentForSpousePrompt ? (
                    <div className="flex items-end">
                      <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-muted/50 px-3.5 py-2.5 text-sm">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={alsoRecordSpouse}
                          onChange={(e) => setAlsoRecordSpouse(e.target.checked)}
                        />
                        <span className={`font-medium text-text ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                          {t('alsoRecordSpouseWith', {
                            name: getFullName(soleExistingParentForSpousePrompt),
                          })}
                        </span>
                      </label>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {quickRelation === 'sibling' ? (
              <div className="space-y-4">
                {relativeParents.length === 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                        {t('noSharedParentsHint', { name: getFullName(relativePerson) })}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => switchQuickRelation('parent')}
                    >
                      <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>
                        {t('switchToAddParent')}
                      </span>
                    </Button>
                  </div>
                ) : (
                  <div className={embedded ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-4 md:grid-cols-2'}>
                    <Field
                      label={
                        <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                          {t('sharedParentsLabel')}
                        </span>
                      }
                      required
                    >
                      <div className="space-y-2 rounded-xl border border-border bg-surface-muted/50 p-3">
                        {relativeParents.map((p) => (
                          <label
                            key={p.parentId}
                            className="flex cursor-pointer items-center gap-2.5 text-sm text-text"
                          >
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-primary"
                              checked={sharedParentIds.includes(p.parentId)}
                              onChange={() =>
                                setSharedParentIds((prev) =>
                                  prev.includes(p.parentId)
                                    ? prev.filter((item) => item !== p.parentId)
                                    : [...prev, p.parentId],
                                )
                              }
                            />
                            <span>{getFullName(p.person)}</span>
                          </label>
                        ))}
                      </div>
                    </Field>
                    <Field
                      label={
                        <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                          {t('parentRelKind')}
                        </span>
                      }
                    >
                      <Select
                        value={quickLinkKind}
                        onChange={(e) => setQuickLinkKind(e.target.value)}
                      >
                        <option value="biological">
                          {translateLineageKind(language, 'biological')}
                        </option>
                        <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                        <option value="step">{translateLineageKind(language, 'step')}</option>
                        <option value="foster">{translateLineageKind(language, 'foster')}</option>
                      </Select>
                    </Field>
                  </div>
                )}
              </div>
            ) : null}

            {quickSoftWarning ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{quickSoftWarning}</span>
              </div>
            ) : null}

            {quickMode === 'link' ? (
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">
                <Link to={backUrl}>
                  <Button variant="secondary" type="button">
                    <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                      {t('cancel')}
                    </span>
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={
                    linkingExisting ||
                    !existingMatchId ||
                    (quickRelation === 'sibling' && sharedParentIds.length === 0)
                  }
                  onClick={() => handleLinkExisting('another')}
                >
                  <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                    {t('linkAndAddAnother')}
                  </span>
                </Button>
                <Button
                  type="button"
                  disabled={
                    linkingExisting ||
                    !existingMatchId ||
                    (quickRelation === 'sibling' && sharedParentIds.length === 0)
                  }
                  onClick={() => handleLinkExisting('finish')}
                >
                  <Link2 className="h-4 w-4" />
                  <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                    {linkingExisting
                      ? t('saving')
                      : originPage === 'tree'
                        ? t('linkAndReturnToTree')
                        : t('linkPersonBtn')}
                  </span>
                </Button>
              </div>
            ) : null}
          </div>
        </Card>
        )
      ) : null}

      {!isQuickLinkMode || quickMode === 'create' ? (
        embedded ? (
          <form
            id="embedded-quick-form"
            onSubmit={onSubmit}
            className="space-y-4"
            noValidate
            dir={isUrdu ? 'rtl' : 'ltr'}
          >
            {/* Compact Portrait Upload matching SidePanel summary card */}
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-surface-muted/45 p-3">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Portrait preview"
                  className="h-12 w-12 shrink-0 rounded-xl border border-border object-cover object-top shadow-xs"
                />
              ) : removeExistingPhoto ? (
                <Avatar
                  person={existingPerson ? { ...existingPerson, photo_path: null } : null}
                  name={
                    existingPerson
                      ? getFullName(existingPerson)
                      : [firstNameValue, lastNameValue].filter(Boolean).join(' ') || 'New'
                  }
                  size="card"
                />
              ) : (
                <Avatar
                  person={existingPerson}
                  name={
                    existingPerson
                      ? getFullName(existingPerson)
                      : [firstNameValue, lastNameValue].filter(Boolean).join(' ') || 'KF'
                  }
                  size="card"
                />
              )}

              <div className="min-w-0 flex-1">
                <p className={`eyebrow text-[10px] ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                  {t('portraitPhotoEyebrow')}
                </p>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    if (photoPreview) URL.revokeObjectURL(photoPreview)
                    setPhotoFile(file)
                    setPhotoPreview(URL.createObjectURL(file))
                    setRemoveExistingPhoto(false)
                  }}
                  className="hidden"
                />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => photoInputRef.current?.click()}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span className={isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}>
                      {photoFile || (existingPerson?.photo_path && !removeExistingPhoto)
                        ? t('changePhoto')
                        : t('uploadPhoto')}
                    </span>
                  </Button>
                  {(photoFile || (existingPerson?.photo_path && !removeExistingPhoto)) ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (photoPreview) URL.revokeObjectURL(photoPreview)
                        setPhotoFile(null)
                        setPhotoPreview('')
                        setRemoveExistingPhoto(true)
                      }}
                      className="text-danger hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('firstName')}</span>} htmlFor="first_name" required error={errors.first_name?.message}>
                <Input
                  id="first_name"
                  placeholder="e.g. Farhan"
                  {...register('first_name', {
                    onChange: (e) => setValue('first_name', toPascalWordsLive(e.target.value)),
                  })}
                />
              </Field>

              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('lastName')}</span>} htmlFor="last_name" required error={errors.last_name?.message}>
                <Input
                  id="last_name"
                  placeholder="Khan"
                  {...register('last_name', {
                    onChange: (e) => setValue('last_name', toPascalWordsLive(e.target.value)),
                  })}
                />
              </Field>

              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('nickname')}</span>} htmlFor="nickname" error={errors.nickname?.message}>
                <Input
                  id="nickname"
                  placeholder={t('optional')}
                  {...register('nickname', {
                    onChange: (e) => setValue('nickname', toPascalWordsLive(e.target.value)),
                  })}
                />
              </Field>

              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('gender')}</span>} htmlFor="gender" required error={errors.gender?.message}>
                <Select id="gender" value={genderValue} {...register('gender')}>
                  <option value="male">{t('male')}</option>
                  <option value="female">{t('female')}</option>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-border pt-3.5">
              <Field
                label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('birthPrecision')}</span>}
                htmlFor="birth_precision"
                error={errors.birth_precision?.message}
              >
                <Select
                  id="birth_precision"
                  value={birthPrecision}
                  {...register('birth_precision', {
                    onChange: () => setValue('birth_input', ''),
                  })}
                >
                  <option value="day">{t('precisionDay')}</option>
                  <option value="month">{t('precisionMonth')}</option>
                  <option value="year">{t('precisionYear')}</option>
                </Select>
              </Field>

              <Field
                label={
                  <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                    {birthPrecision === 'year'
                      ? t('birthYear')
                      : birthPrecision === 'month'
                        ? t('birthMonth')
                        : t('birthDate')}
                  </span>
                }
                htmlFor="birth_input"
                hint={birthPrecision === 'year' ? t('yearPrecisionHint') : undefined}
                error={errors.birth_input?.message}
              >
                {birthPrecision === 'year' ? (
                  <Input
                    id="birth_input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="e.g. 1953"
                    {...register('birth_input')}
                  />
                ) : birthPrecision === 'month' ? (
                  <Input id="birth_input" type="month" {...register('birth_input')} />
                ) : (
                  <Input id="birth_input" type="date" {...register('birth_input')} />
                )}
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-border pt-3.5">
              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('livingStatus')}</span>} htmlFor="is_living_toggle">
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface-muted/50 px-3 py-2 text-xs">
                  <input
                    id="is_living_toggle"
                    type="checkbox"
                    className="h-4 w-4 accent-primary"
                    {...register('is_living', {
                      onChange: (e) => {
                        if (e.target.checked) setValue('death_date', '')
                      },
                    })}
                  />
                  <span className={`font-medium text-text ${isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}`}>
                    {t('currentlyLiving')}
                  </span>
                </label>
              </Field>

              {!isLiving ? (
                <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('deathDate')}</span>} htmlFor="death_date" error={errors.death_date?.message}>
                  <Input id="death_date" type="date" {...register('death_date')} />
                </Field>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('birthPlace')}</span>} htmlFor="birth_place" error={errors.birth_place?.message}>
                  <Input
                    id="birth_place"
                    placeholder="e.g. Peshawar"
                    {...register('birth_place', {
                      onChange: (e) => setValue('birth_place', toPascalWordsLive(e.target.value)),
                    })}
                  />
                </Field>

                <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('currentCity')}</span>} htmlFor="current_city" error={errors.current_city?.message}>
                  <Input
                    id="current_city"
                    placeholder="e.g. Islamabad"
                    {...register('current_city', {
                      onChange: (e) => setValue('current_city', toPascalWordsLive(e.target.value)),
                    })}
                  />
                </Field>
              </div>

              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('occupation')}</span>} htmlFor="occupation" error={errors.occupation?.message}>
                <Input
                  id="occupation"
                  placeholder="e.g. Civil Engineer"
                  {...register('occupation', {
                    onChange: (e) => setValue('occupation', toPascalWordsLive(e.target.value)),
                  })}
                />
              </Field>

              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('notes')}</span>} htmlFor="notes" error={errors.notes?.message}>
                <Textarea
                  id="notes"
                  rows={2}
                  placeholder={t('notesPlaceholder')}
                  {...register('notes')}
                />
              </Field>
            </div>

            {softWarning ? (
              <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{softWarning}</span>
              </div>
            ) : null}
          </form>
        ) : (
      <Card className="p-4 sm:p-6 lg:p-8">
        <form onSubmit={onSubmit} className="space-y-6" noValidate dir={isUrdu ? 'rtl' : 'ltr'}>
          {/* Portrait Upload Section */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface-muted/35 p-4">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Portrait preview"
                className="h-16 w-16 rounded-2xl border border-border object-cover object-top shadow-xs"
              />
            ) : removeExistingPhoto ? (
              <Avatar
                person={existingPerson ? { ...existingPerson, photo_path: null } : null}
                name={
                  existingPerson
                    ? getFullName(existingPerson)
                    : [firstNameValue, lastNameValue].filter(Boolean).join(' ') || 'New'
                }
                size="xl"
              />
            ) : (
              <Avatar
                person={existingPerson}
                name={
                  existingPerson
                    ? getFullName(existingPerson)
                    : [firstNameValue, lastNameValue].filter(Boolean).join(' ') || 'KF'
                }
                size="xl"
              />
            )}

            <div className="min-w-0 flex-1">
              <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                {t('portraitPhotoEyebrow')}
              </p>
              <p className={`mt-0.5 text-xs text-text-muted ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                {t('portraitFormHint')}
              </p>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  if (photoPreview) URL.revokeObjectURL(photoPreview)
                  setPhotoFile(file)
                  setPhotoPreview(URL.createObjectURL(file))
                  setRemoveExistingPhoto(false)
                }}
                className="hidden"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => photoInputRef.current?.click()}
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span className={isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}>
                    {photoFile || (existingPerson?.photo_path && !removeExistingPhoto)
                      ? t('changePhoto')
                      : t('uploadPhoto')}
                  </span>
                </Button>
                {(photoFile || (existingPerson?.photo_path && !removeExistingPhoto)) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (photoPreview) URL.revokeObjectURL(photoPreview)
                      setPhotoFile(null)
                      setPhotoPreview('')
                      setRemoveExistingPhoto(true)
                    }}
                    className="text-danger hover:bg-danger/10 hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className={isUrdu ? 'font-urdu text-xs leading-[1.35]' : ''}>
                      {t('remove')}
                    </span>
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className={embedded ? 'grid grid-cols-1 gap-3.5 sm:grid-cols-2' : 'grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3'}>
            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('firstName')}</span>} htmlFor="first_name" required error={errors.first_name?.message}>
              <Input
                id="first_name"
                placeholder="e.g. Farhan"
                {...register('first_name', {
                  onChange: (e) => setValue('first_name', toPascalWordsLive(e.target.value)),
                })}
              />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('lastName')}</span>} htmlFor="last_name" required error={errors.last_name?.message}>
              <Input
                id="last_name"
                placeholder="Khan"
                {...register('last_name', {
                  onChange: (e) => setValue('last_name', toPascalWordsLive(e.target.value)),
                })}
              />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('nickname')}</span>} htmlFor="nickname" error={errors.nickname?.message}>
              <Input
                id="nickname"
                placeholder={t('optional')}
                {...register('nickname', {
                  onChange: (e) => setValue('nickname', toPascalWordsLive(e.target.value)),
                })}
              />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('gender')}</span>} htmlFor="gender" required error={errors.gender?.message}>
              <Select id="gender" value={genderValue} {...register('gender')}>
                <option value="male">{t('male')}</option>
                <option value="female">{t('female')}</option>
              </Select>
            </Field>

            <Field
              label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('birthPrecision')}</span>}
              htmlFor="birth_precision"
              error={errors.birth_precision?.message}
            >
              <Select
                id="birth_precision"
                value={birthPrecision}
                {...register('birth_precision', {
                  onChange: () => setValue('birth_input', ''),
                })}
              >
                <option value="day">{t('precisionDay')}</option>
                <option value="month">{t('precisionMonth')}</option>
                <option value="year">{t('precisionYear')}</option>
              </Select>
            </Field>

            <Field
              label={
                <span className={isUrdu ? 'font-urdu text-sm' : ''}>
                  {birthPrecision === 'year'
                    ? t('birthYear')
                    : birthPrecision === 'month'
                      ? t('birthMonth')
                      : t('birthDate')}
                </span>
              }
              htmlFor="birth_input"
              hint={
                birthPrecision === 'year'
                  ? t('yearPrecisionHint')
                  : undefined
              }
              error={errors.birth_input?.message}
            >
              {birthPrecision === 'year' ? (
                <Input
                  id="birth_input"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="e.g. 1953"
                  {...register('birth_input')}
                />
              ) : birthPrecision === 'month' ? (
                <Input id="birth_input" type="month" {...register('birth_input')} />
              ) : (
                <Input id="birth_input" type="date" {...register('birth_input')} />
              )}
            </Field>
          </div>

          <div className={embedded ? 'grid grid-cols-1 gap-3.5 border-t border-border pt-4 sm:grid-cols-2' : 'grid grid-cols-1 gap-5 border-t border-border pt-6 md:grid-cols-2 lg:grid-cols-3'}>
            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('livingStatus')}</span>} htmlFor="is_living_toggle">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface-muted/50 px-3.5 py-2.5 text-sm">
                <input
                  id="is_living_toggle"
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  {...register('is_living', {
                    onChange: (e) => {
                      if (e.target.checked) setValue('death_date', '')
                    },
                  })}
                />
                <span className={`font-medium text-text ${isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}`}>
                  {t('currentlyLiving')}
                </span>
              </label>
            </Field>

            {!isLiving ? (
              <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('deathDate')}</span>} htmlFor="death_date" error={errors.death_date?.message}>
                <Input id="death_date" type="date" {...register('death_date')} />
              </Field>
            ) : null}

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('birthPlace')}</span>} htmlFor="birth_place" error={errors.birth_place?.message}>
              <Input
                id="birth_place"
                placeholder="e.g. Peshawar"
                {...register('birth_place', {
                  onChange: (e) => setValue('birth_place', toPascalWordsLive(e.target.value)),
                })}
              />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('currentCity')}</span>} htmlFor="current_city" error={errors.current_city?.message}>
              <Input
                id="current_city"
                placeholder="e.g. Islamabad"
                {...register('current_city', {
                  onChange: (e) => setValue('current_city', toPascalWordsLive(e.target.value)),
                })}
              />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('occupation')}</span>} htmlFor="occupation" error={errors.occupation?.message}>
              <Input
                id="occupation"
                placeholder="e.g. Civil Engineer"
                {...register('occupation', {
                  onChange: (e) => setValue('occupation', toPascalWordsLive(e.target.value)),
                })}
              />
            </Field>
          </div>

          <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('notes')}</span>} htmlFor="notes" error={errors.notes?.message}>
            <Textarea
              id="notes"
              rows={3}
              placeholder={t('notesPlaceholder')}
              {...register('notes')}
            />
          </Field>

          {!isEditing && !isQuickLinkMode ? (
            <div className="rounded-2xl border border-border bg-surface-muted/35 p-4">
              <button
                type="button"
                onClick={() => setConnectOpen((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between text-left"
              >
                <div>
                  <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>
                    {t('optionalLinksEyebrow')}
                  </p>
                  <p className={`mt-0.5 text-sm font-medium text-text ${isUrdu ? 'font-urdu text-base' : ''}`}>
                    {t('connectParentsSpousePrompt')}
                  </p>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-text-muted transition-transform ${connectOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {connectOpen ? (
                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-border pt-4 md:grid-cols-2">
                  <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('parent1')}</span>}>
                    <PersonPicker
                      persons={persons}
                      graph={graph}
                      value={parent1Id}
                      onChange={setParent1Id}
                      excludeIds={[parent2Id, spouseId].filter(Boolean)}
                      placeholder={t('selectParent1Placeholder')}
                    />
                  </Field>

                  <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('parent2')}</span>}>
                    <PersonPicker
                      persons={persons}
                      graph={graph}
                      value={parent2Id}
                      onChange={setParent2Id}
                      excludeIds={[parent1Id, spouseId].filter(Boolean)}
                      placeholder={t('selectParent2Placeholder')}
                    />
                  </Field>

                  <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('parentRelKind')}</span>}>
                    <Select value={parentKind} onChange={(e) => setParentKind(e.target.value)}>
                      <option value="biological">{translateLineageKind(language, 'biological')}</option>
                      <option value="adopted">{translateLineageKind(language, 'adopted')}</option>
                      <option value="step">{translateLineageKind(language, 'step')}</option>
                      <option value="foster">{translateLineageKind(language, 'foster')}</option>
                    </Select>
                  </Field>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('spouseOptional')}</span>}>
                      <PersonPicker
                        persons={persons}
                        graph={graph}
                        value={spouseId}
                        onChange={setSpouseId}
                        excludeIds={[parent1Id, parent2Id].filter(Boolean)}
                        placeholder={t('selectSpousePlaceholder')}
                      />
                    </Field>
                    <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('marriageStatus')}</span>}>
                      <Select value={unionStatus} onChange={(e) => setUnionStatus(e.target.value)}>
                        <option value="married">{t('guideMarriedTitle')}</option>
                        <option value="widowed">{t('guideWidowedTitle')}</option>
                        <option value="divorced">{t('guideDivorcedTitle')}</option>
                        <option value="separated">{t('guideDivorcedTitle')}</option>
                      </Select>
                    </Field>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {softWarning ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{softWarning}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
            <div>
              {isEditing && isAdmin ? (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                    {t('deletePerson')}
                  </span>
                </Button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {embedded && onCancel ? (
                <Button variant="secondary" type="button" size="sm" onClick={onCancel}>
                  <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                    {t('cancel')}
                  </span>
                </Button>
              ) : (
                <Link to={backUrl}>
                  <Button variant="secondary" type="button">
                    <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                      {t('cancel')}
                    </span>
                  </Button>
                </Link>
              )}
              {isQuickLinkMode ? (
                <Button
                  type="button"
                  variant="secondary"
                  size={embedded ? 'sm' : 'md'}
                  disabled={
                    isSubmitting ||
                    (quickRelation === 'sibling' && relativeParents.length === 0)
                  }
                  onClick={submitWithMode('another')}
                >
                  <Plus className="h-4 w-4" />
                  <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                    {t('saveAndAddAnother')}
                  </span>
                </Button>
              ) : null}
              <Button
                type="submit"
                size={embedded ? 'sm' : 'md'}
                disabled={
                  isSubmitting ||
                  (isQuickLinkMode && quickRelation === 'sibling' && relativeParents.length === 0)
                }
              >
                <Save className="h-4 w-4" />
                <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                  {isSubmitting
                    ? t('saving')
                    : isEditing
                      ? t('saveChanges')
                      : isQuickLinkMode && (originPage === 'tree' || embedded)
                        ? t('saveAndReturnToTree')
                        : t('createPerson')}
                </span>
              </Button>
            </div>
          </div>
        </form>
      </Card>
        )
      ) : null}
      </div>

      {/* Pinned Panel Footer matching SidePanel */}
      {embedded ? (
        <div className="shrink-0 space-y-2 border-t border-border bg-surface px-4 py-3">
          {isEditing ? (
            <>
              <Button
                type="submit"
                form="embedded-quick-form"
                size="sm"
                className="w-full"
                disabled={isSubmitting}
              >
                <Save className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {isSubmitting ? t('saving') : t('saveChanges')}
                </span>
              </Button>
              <div className={isAdmin ? 'grid grid-cols-2 gap-2' : ''}>
                <Button variant="secondary" type="button" size="sm" className="w-full" onClick={onCancel}>
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                    {t('cancel')}
                  </span>
                </Button>
                {isAdmin ? (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    className="w-full"
                    onClick={() => setDeleteDialogOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                      {t('deletePerson')}
                    </span>
                  </Button>
                ) : null}
              </div>
            </>
          ) : quickMode === 'link' ? (
            <>
              <Button
                type="button"
                size="sm"
                className="w-full"
                disabled={
                  linkingExisting ||
                  !existingMatchId ||
                  (quickRelation === 'sibling' && sharedParentIds.length === 0)
                }
                onClick={() => handleLinkExisting('finish')}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {linkingExisting ? t('saving') : t('linkAndReturnToTree')}
                </span>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" type="button" size="sm" className="w-full" onClick={onCancel}>
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                    {t('cancel')}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  disabled={
                    linkingExisting ||
                    !existingMatchId ||
                    (quickRelation === 'sibling' && sharedParentIds.length === 0)
                  }
                  onClick={() => handleLinkExisting('another')}
                >
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                    {t('linkAndAddAnother')}
                  </span>
                </Button>
              </div>
            </>
          ) : (
            <>
              <Button
                type="submit"
                form="embedded-quick-form"
                size="sm"
                className="w-full"
                disabled={
                  isSubmitting ||
                  (isQuickLinkMode && quickRelation === 'sibling' && relativeParents.length === 0)
                }
              >
                <Save className="h-3.5 w-3.5" />
                <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                  {isSubmitting ? t('saving') : t('saveAndReturnToTree')}
                </span>
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" type="button" size="sm" className="w-full" onClick={onCancel}>
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                    {t('cancel')}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  disabled={
                    isSubmitting ||
                    (quickRelation === 'sibling' && relativeParents.length === 0)
                  }
                  onClick={submitWithMode('another')}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className={isUrdu ? 'font-urdu text-sm leading-none' : ''}>
                    {t('saveAndAddAnother')}
                  </span>
                </Button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* Duplicate person warning modal */}
      <ConfirmDialog
        open={Boolean(pendingPayload)}
        onClose={() => {
          setPendingPayload(null)
          setDuplicateMatches([])
          setPendingSaveMode('finish')
        }}
        onConfirm={async () => {
          const payload = pendingPayload
          const saveMode = pendingSaveMode
          setPendingPayload(null)
          setDuplicateMatches([])
          setPendingSaveMode('finish')
          if (payload) await savePayload(payload, saveMode)
        }}
        title="Possible duplicate person"
        confirmLabel="Create Anyway"
        confirmVariant="primary"
      >
        <p className="text-sm text-text-muted">
          Someone with a matching first name and birth year already exists. If this is a relative
          entering a cousin marriage, link the existing person instead of creating a duplicate.
        </p>
        <ul className="mt-3 space-y-1.5 rounded-xl border border-border bg-surface-muted p-3 text-sm">
          {duplicateMatches.map((match) => (
            <li key={match.id} className="flex items-center justify-between">
              <span className="font-medium text-text">{getFullName(match)}</span>
              <Link
                to={`/people/${match.id}`}
                className="text-xs font-medium text-accent underline"
              >
                Open profile
              </Link>
            </li>
          ))}
        </ul>
      </ConfirmDialog>

      {/* Delete confirmation / block explanation */}
      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={
          linkedRelationsSummary.length === 0
            ? handleConfirmDelete
            : () => setDeleteDialogOpen(false)
        }
        title={
          linkedRelationsSummary.length > 0
            ? 'Unlink relationships before deleting'
            : `Delete ${getFullName(existingPerson)}?`
        }
        confirmLabel={linkedRelationsSummary.length > 0 ? 'Got it' : 'Delete Permanently'}
        confirmVariant={linkedRelationsSummary.length > 0 ? 'secondary' : 'danger'}
        loading={deletePerson.isPending}
      >
        {linkedRelationsSummary.length > 0 ? (
          <div className="space-y-3 text-sm text-text-muted">
            <p>
              To protect tree integrity, a person cannot be deleted while linked to marriages or
              parent-child relationships. Remove these links on their profile first:
            </p>
            <ul className="list-disc space-y-1 pl-5 text-text">
              {linkedRelationsSummary.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-text-muted">
            This permanently deletes {getFullName(existingPerson)} from the database.
          </p>
        )}
      </ConfirmDialog>
    </div>
  )
}
