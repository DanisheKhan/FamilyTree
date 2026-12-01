import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftRight, ArrowRight, Crosshair, GitFork, Sparkles } from 'lucide-react'
import { PersonPicker } from '../../components/PersonPicker'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/FormFields'
import { Modal } from '../../components/ui/Modal'
import { formatLifespan, getFullName } from '../../lib/format'
import { findRelationshipPath } from '../../lib/relations/kinship'

function RelationFinderBody({ persons, graph, initialPersonAId, initialPersonBId, onClose, onFocusPerson }) {
  const navigate = useNavigate()
  const [personAId, setPersonAId] = useState(initialPersonAId || persons[0]?.id || '')
  const [personBId, setPersonBId] = useState(initialPersonBId || '')

  const result = useMemo(() => {
    if (!personAId || !personBId) return null
    return findRelationshipPath(graph, personAId, personBId)
  }, [graph, personAId, personBId])

  const personA = personAId ? graph.personById.get(personAId) : null
  const personB = personBId ? graph.personById.get(personBId) : null

  const handleSwap = () => {
    setPersonAId(personBId)
    setPersonBId(personAId)
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <Field label="First person">
          <PersonPicker
            persons={persons}
            graph={graph}
            value={personAId}
            onChange={setPersonAId}
            placeholder="Pick first person..."
          />
        </Field>

        <div className="flex justify-center pb-0.5">
          <button
            type="button"
            onClick={handleSwap}
            title="Swap people"
            aria-label="Swap first and second person"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        </div>

        <Field label="Second person">
          <PersonPicker
            persons={persons}
            graph={graph}
            value={personBId}
            onChange={setPersonBId}
            excludeIds={personAId ? [personAId] : []}
            placeholder="Pick second person..."
          />
        </Field>
      </div>

      {result && personA && personB ? (
        <div className="rounded-2xl border border-border bg-surface-muted/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">RELATIONSHIP SUMMARY</p>
              <div className="mt-1 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <span className="text-lg font-bold text-text">
                  {result.bloodLabel || 'Connected relatives'}
                </span>
              </div>
            </div>
            {result.steps.length > 0 ? (
              <Badge tone="primary">
                {result.steps.length} {result.steps.length === 1 ? 'step' : 'steps'}
              </Badge>
            ) : null}
          </div>

          {result.steps.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="eyebrow">CONNECTION PATH</p>
              <div className="space-y-1.5">
                {result.steps.map((step, idx) => (
                  <div
                    key={`${step.from.id}-${step.to.id}-${idx}`}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        navigate(`/people/${step.from.id}`)
                        onClose()
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-text hover:text-primary"
                    >
                      <Avatar person={step.from} size="xs" />
                      <span>{getFullName(step.from)}</span>
                    </button>

                    <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-primary">
                      <ArrowRight className="h-3 w-3" />
                      <span>{step.relationLabel}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        navigate(`/people/${step.to.id}`)
                        onClose()
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-text hover:text-primary"
                    >
                      <Avatar person={step.to} size="xs" />
                      <span>{getFullName(step.to)}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-text-muted">{result.summary}</p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onFocusPerson(personA.id)
                onClose()
              }}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Focus {personA.first_name}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                onFocusPerson(personB.id)
                onClose()
              }}
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>Focus {personB.first_name}</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-surface-muted/30 px-4 py-8 text-center text-sm text-text-muted">
          Select two people above to inspect how they are related by blood or marriage.
          {personA ? (
            <div className="mt-2 font-mono text-xs">
              Starting from {getFullName(personA)} ({formatLifespan(personA)})
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

export function RelationFinderModal({
  open,
  onClose,
  persons,
  graph,
  initialPersonAId,
  initialPersonBId,
  onFocusPerson,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-xl"
      title="Relationship Finder"
      subtitle="Trace blood ties, cousin degrees, and marriage links between any two family members."
    >
      {open ? (
        <RelationFinderBody
          key={`${initialPersonAId || ''}-${initialPersonBId || ''}`}
          persons={persons}
          graph={graph}
          initialPersonAId={initialPersonAId}
          initialPersonBId={initialPersonBId}
          onClose={onClose}
          onFocusPerson={onFocusPerson}
        />
      ) : null}
    </Modal>
  )
}
