import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertTriangle, ArrowLeft, ChevronDown, ImagePlus, Save, Trash2 } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Card, PageHeader } from '../../components/ui/Card'
import { Field, Input, Select, Textarea } from '../../components/ui/FormFields'
import { ConfirmDialog } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { getFullName, getYearFromDate } from '../../lib/format'
import { removePersonPhoto, uploadPersonPhoto } from '../../lib/storage'
import { useSession } from '../auth/useSession'
import { translateLineageKind } from '../i18n/translations'
import { useLanguage } from '../i18n/useLanguage'
import { useLinkMutations } from '../links/useLinkMutations'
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

export function PersonFormPage() {
  const { id } = useParams()
  const isEditing = Boolean(id)
  const navigate = useNavigate()
  const { isAdmin } = useSession()
  const { isUrdu, language, t } = useLanguage()
  const { persons, graph, isLoading } = useFamilyData()
  const { createPerson, updatePerson, deletePerson } = usePersonMutations()
  const { addParentChildLink } = useLinkMutations()
  const { createUnion } = useUnionMutations()
  const { toast } = useToast()

  const existingPerson = isEditing ? graph.personById.get(id) : null

  const [duplicateMatches, setDuplicateMatches] = useState([])
  const [pendingPayload, setPendingPayload] = useState(null)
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

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(personSchema),
    defaultValues: {
      first_name: '',
      last_name: 'Khan',
      nickname: '',
      gender: 'male',
      birth_precision: 'day',
      birth_input: '',
      is_living: true,
      death_date: '',
      birth_place: '',
      current_city: '',
      occupation: '',
      notes: '',
    },
  })

  useEffect(() => {
    if (!isEditing || !existingPerson) return
    reset({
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
    })
  }, [isEditing, existingPerson, reset])

  const birthPrecision = useWatch({ control, name: 'birth_precision' })
  const isLiving = useWatch({ control, name: 'is_living' })
  const birthInput = useWatch({ control, name: 'birth_input' })
  const deathDate = useWatch({ control, name: 'death_date' })

  // Soft warning check (does not block saving)
  const softWarning = useMemo(() => {
    const birthYear = Number((birthInput || '').slice(0, 4))
    const deathYear = Number((deathDate || '').slice(0, 4))
    if (birthYear && deathYear && deathYear - birthYear > 115) {
      return `Age between ${birthYear} and ${deathYear} exceeds 115 years — double-check dates.`
    }
    return ''
  }, [birthInput, deathDate])

  // Linked relations check for safe deletion
  const linkedRelationsSummary = useMemo(() => {
    if (!isEditing || !id) return []
    const items = []
    const parents = graph.parentsOf.get(id) || []
    const children = graph.childrenOf.get(id) || []
    const spouses = graph.spousesOf.get(id) || []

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
  }, [isEditing, id, graph])

  function buildDbPayload(values) {
    const birthDate = normalizeDateByPrecision(values.birth_input, values.birth_precision)
    return {
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim() || 'Khan',
      nickname: values.nickname?.trim() || null,
      gender: values.gender,
      birth_precision: values.birth_precision,
      birth_date: birthDate,
      is_living: values.is_living,
      death_date: values.is_living ? null : values.death_date?.trim() || null,
      birth_place: values.birth_place?.trim() || null,
      current_city: values.current_city?.trim() || null,
      occupation: values.occupation?.trim() || null,
      notes: values.notes?.trim() || null,
    }
  }

  async function savePayload(payload) {
    try {
      if (isEditing) {
        let nextPhotoPath = existingPerson?.photo_path || null
        if (removeExistingPhoto) {
          nextPhotoPath = null
        }
        if (photoFile) {
          nextPhotoPath = await uploadPersonPhoto(id, photoFile)
        }
        const updated = await updatePerson.mutateAsync({
          id,
          values: { ...payload, photo_path: nextPhotoPath },
        })
        if ((removeExistingPhoto || photoFile) && existingPerson?.photo_path && existingPerson.photo_path !== nextPhotoPath) {
          removePersonPhoto(existingPerson.photo_path).catch(() => {})
        }
        toast({ title: 'Person updated', description: getFullName(updated) })
        navigate(`/people/${updated.id}`)
      } else {
        const created = await createPerson.mutateAsync(payload)
        if (photoFile) {
          const uploadedPath = await uploadPersonPhoto(created.id, photoFile)
          await updatePerson.mutateAsync({
            id: created.id,
            values: { photo_path: uploadedPath },
          })
        }
        const parentIds = [parent1Id, parent2Id].filter((pid, idx, arr) => pid && arr.indexOf(pid) === idx)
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
        toast({ title: 'Person added', description: getFullName(created) })
        navigate(`/people/${created.id}`)
      }
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Could not save person',
        description: err.message || 'Check your permissions and input values.',
      })
    }
  }

  const onSubmit = async (values) => {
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
        return
      }
    }

    await savePayload(payload)
  }

  const handleConfirmDelete = async () => {
    try {
      await deletePerson.mutateAsync(id)
      toast({ title: 'Person deleted' })
      navigate('/people')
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <span className={isUrdu ? 'font-urdu text-xs normal-case' : ''}>
            {isEditing ? t('formEditEyebrow') : t('formNewEyebrow')}
          </span>
        }
        title={
          <span className={isUrdu && !isEditing ? 'font-urdu text-3xl' : ''}>
            {isEditing ? getFullName(existingPerson) : t('addPerson')}
          </span>
        }
        subtitle={
          <span className={isUrdu ? 'font-urdu text-base' : ''}>
            {isEditing ? t('formEditSubtitle') : t('formAddSubtitle')}
          </span>
        }
        actions={
          <Link to={isEditing ? `/people/${id}` : '/people'}>
            <Button variant="secondary">
              <ArrowLeft className="h-4 w-4" />
              <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                {isEditing ? t('backToProfile') : t('backToPeople')}
              </span>
            </Button>
          </Link>
        }
      />

      <Card className="p-6 lg:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate dir={isUrdu ? 'rtl' : 'ltr'}>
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
                name={existingPerson ? getFullName(existingPerson) : 'New'}
                size="xl"
              />
            ) : (
              <Avatar
                person={existingPerson}
                name={existingPerson ? getFullName(existingPerson) : 'KF'}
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

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('firstName')}</span>} htmlFor="first_name" required error={errors.first_name?.message}>
              <Input id="first_name" placeholder="e.g. Farhan" {...register('first_name')} />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('lastName')}</span>} htmlFor="last_name" required error={errors.last_name?.message}>
              <Input id="last_name" placeholder="Khan" {...register('last_name')} />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('nickname')}</span>} htmlFor="nickname" error={errors.nickname?.message}>
              <Input id="nickname" placeholder={t('optional')} {...register('nickname')} />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('gender')}</span>} htmlFor="gender" required error={errors.gender?.message}>
              <Select id="gender" {...register('gender')}>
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

          <div className="grid grid-cols-1 gap-5 border-t border-border pt-6 md:grid-cols-2 lg:grid-cols-3">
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
              <Input id="birth_place" placeholder="e.g. Peshawar" {...register('birth_place')} />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('currentCity')}</span>} htmlFor="current_city" error={errors.current_city?.message}>
              <Input id="current_city" placeholder="e.g. Islamabad" {...register('current_city')} />
            </Field>

            <Field label={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('occupation')}</span>} htmlFor="occupation" error={errors.occupation?.message}>
              <Input id="occupation" placeholder="e.g. Civil Engineer" {...register('occupation')} />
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

          {!isEditing ? (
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

            <div className="flex items-center gap-3">
              <Link to={isEditing ? `/people/${id}` : '/people'}>
                <Button variant="secondary" type="button">
                  <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                    {t('cancel')}
                  </span>
                </Button>
              </Link>
              <Button type="submit" disabled={isSubmitting}>
                <Save className="h-4 w-4" />
                <span className={isUrdu ? 'font-urdu text-sm leading-[1.35]' : ''}>
                  {isSubmitting ? t('saving') : isEditing ? t('saveChanges') : t('createPerson')}
                </span>
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* Duplicate person warning modal */}
      <ConfirmDialog
        open={Boolean(pendingPayload)}
        onClose={() => {
          setPendingPayload(null)
          setDuplicateMatches([])
        }}
        onConfirm={async () => {
          const payload = pendingPayload
          setPendingPayload(null)
          setDuplicateMatches([])
          if (payload) await savePayload(payload)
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
