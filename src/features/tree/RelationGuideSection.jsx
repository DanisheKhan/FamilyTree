import { BookOpen, Link2 } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'
import { useLanguage } from '../i18n/useLanguage'

function LinePreview({ variant }) {
  return (
    <svg width="64" height="22" viewBox="0 0 64 22" className="shrink-0" aria-hidden="true">
      {variant === 'married' ? (
        <>
          <line x1="6" y1="11" x2="58" y2="11" stroke="var(--tree-line-strong)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="11" r="5" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2" />
          <circle cx="32" cy="11" r="2" fill="var(--accent)" />
        </>
      ) : variant === 'widowed' ? (
        <>
          <line x1="6" y1="11" x2="58" y2="11" stroke="var(--tree-line-strong)" strokeWidth="2.2" strokeLinecap="round" />
          <rect
            x="28"
            y="7"
            width="8"
            height="8"
            transform="rotate(45 32 11)"
            fill="var(--surface)"
            stroke="var(--tree-line-strong)"
            strokeWidth="1.8"
          />
        </>
      ) : variant === 'divorced' ? (
        <>
          <line
            x1="6"
            y1="11"
            x2="58"
            y2="11"
            stroke="var(--tree-line-strong)"
            strokeWidth="2.2"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          <circle cx="32" cy="11" r="7" fill="var(--surface)" />
          <line x1="29" y1="15" x2="32" y2="7" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="32" y1="15" x2="35" y2="7" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : variant === 'biological' ? (
        <path
          d="M 12 3 L 12 8 Q 12 11 15 11 L 49 11 Q 52 11 52 14 L 52 19"
          fill="none"
          stroke="var(--tree-line)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : variant === 'adopted' ? (
        <path
          d="M 12 3 L 12 8 Q 12 11 15 11 L 49 11 Q 52 11 52 14 L 52 19"
          fill="none"
          stroke="var(--tree-line-adopted)"
          strokeWidth="2"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
      ) : variant === 'step' ? (
        <path
          d="M 12 3 L 12 8 Q 12 11 15 11 L 49 11 Q 52 11 52 14 L 52 19"
          fill="none"
          stroke="var(--tree-line-adopted)"
          strokeWidth="1.8"
          strokeDasharray="2 3"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M 10 18 L 10 9 Q 10 6 13 6 L 51 6 Q 54 6 54 9 L 54 18"
          fill="none"
          stroke="var(--tree-line-strong)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

function GuideRow({ preview, title, description, isUrdu }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-surface p-2.5">
      <div className="flex h-8 w-[70px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-muted/55 px-1">
        {preview}
      </div>
      <div className="min-w-0">
        <div className={`text-xs font-semibold text-text ${isUrdu ? 'font-urdu text-sm leading-snug' : ''}`}>
          {title}
        </div>
        <p className={`mt-0.5 text-[11px] leading-snug text-text-muted ${isUrdu ? 'font-urdu text-xs' : ''}`}>
          {description}
        </p>
      </div>
    </div>
  )
}

export function RelationGuideModal({ open, onClose }) {
  const { isUrdu, t } = useLanguage()

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-3xl"
      title={<span className={isUrdu ? 'font-urdu text-xl' : ''}>{t('guideTitle')}</span>}
      subtitle={<span className={isUrdu ? 'font-urdu text-sm' : ''}>{t('guideSubtitle')}</span>}
    >
      <div className="space-y-4">
        <section>
          <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>{t('guideSec1')}</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              isUrdu={isUrdu}
              preview={<LinePreview variant="married" />}
              title={t('guideMarriedTitle')}
              description={t('guideMarriedDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={<LinePreview variant="widowed" />}
              title={t('guideWidowedTitle')}
              description={t('guideWidowedDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={<LinePreview variant="divorced" />}
              title={t('guideDivorcedTitle')}
              description={t('guideDivorcedDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={
                <span className={`whitespace-nowrap rounded-full border border-warning/40 bg-[#FFFDF7] px-2 py-0.5 text-[9.5px] font-semibold text-[#8A5A00] ${isUrdu ? 'font-urdu text-xs leading-none' : ''}`}>
                  {t('guideCousinsPill')}
                </span>
              }
              title={t('guideBloodMarriageTitle')}
              description={t('guideBloodMarriageDesc')}
            />
          </div>
        </section>

        <section>
          <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>{t('guideSec2')}</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              isUrdu={isUrdu}
              preview={<LinePreview variant="biological" />}
              title={t('guideBioTitle')}
              description={t('guideBioDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={<LinePreview variant="adopted" />}
              title={t('guideAdoptedTitle')}
              description={t('guideAdoptedDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={<LinePreview variant="step" />}
              title={t('guideStepTitle')}
              description={t('guideStepDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={<LinePreview variant="arch" />}
              title={t('guideArchTitle')}
              description={t('guideArchDesc')}
            />
          </div>
        </section>

        <section>
          <p className={`eyebrow ${isUrdu ? 'font-urdu text-xs normal-case' : ''}`}>{t('guideSec3')}</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              isUrdu={isUrdu}
              preview={
                <div className="flex items-center gap-2">
                  <span className="h-5 w-1.5 rounded-full bg-[var(--male-bar)]" />
                  <span className="h-5 w-1.5 rounded-full bg-[var(--female-bar)]" />
                </div>
              }
              title={t('guideGenderTitle')}
              description={t('guideGenderDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={
                <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-primary/60 bg-surface-duplicate px-1.5 text-[9.5px] font-semibold text-accent">
                  <Link2 className="h-2.5 w-2.5 shrink-0 text-primary" />
                  <span className={isUrdu ? 'font-urdu text-xs leading-none' : ''}>{t('guideLinkedBadge')}</span>
                </span>
              }
              title={t('guideLinkedTitle')}
              description={t('guideLinkedDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={
                <span className="inline-flex h-5 items-center rounded-full border border-primary bg-primary px-2 font-mono text-[10px] font-semibold text-white">
                  +4
                </span>
              }
              title={t('guideCollapseTitle')}
              description={t('guideCollapseDesc')}
            />
            <GuideRow
              isUrdu={isUrdu}
              preview={<BookOpen className="h-4 w-4 text-primary" />}
              title={t('guideHoverTitle')}
              description={t('guideHoverDesc')}
            />
          </div>
        </section>
      </div>
    </Modal>
  )
}
