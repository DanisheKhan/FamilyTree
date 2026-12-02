import { BookOpen, Link2 } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'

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

function GuideRow({ preview, title, description }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-surface p-2.5">
      <div className="flex h-8 w-[70px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-muted/55 px-1">
        {preview}
      </div>
      <div className="min-w-0">
        <div className="text-xs font-semibold text-text">{title}</div>
        <p className="mt-0.5 text-[11px] leading-snug text-text-muted">{description}</p>
      </div>
    </div>
  )
}

export function RelationGuideModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-3xl"
      title="Lines & Relations Guide"
      subtitle="Hover any card, marriage marker, or connector line on the tree to inspect its exact relationship."
    >
      <div className="space-y-4">
        <section>
          <p className="eyebrow">1. MARRIAGE &amp; UNION RAILS (HORIZONTAL)</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              preview={<LinePreview variant="married" />}
              title="Married (Active Union)"
              description="Solid rail with double-ring node linking active spouses."
            />
            <GuideRow
              preview={<LinePreview variant="widowed" />}
              title="Widowed Union"
              description="Solid rail with a hollow diamond for a completed marriage."
            />
            <GuideRow
              preview={<LinePreview variant="divorced" />}
              title="Divorced / Separated"
              description="Dashed horizontal rail with a double-slash break at midpoint."
            />
            <GuideRow
              preview={
                <span className="whitespace-nowrap rounded-full border border-warning/40 bg-[#FFFDF7] px-2 py-0.5 text-[9.5px] font-semibold text-[#8A5A00]">
                  Cousins
                </span>
              }
              title="Blood-Related Marriage"
              description="Amber pill auto-computed from shared biological ancestors."
            />
          </div>
        </section>

        <section>
          <p className="eyebrow">2. PARENT → CHILD LINEAGE STEMS (VERTICAL)</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              preview={<LinePreview variant="biological" />}
              title="Biological Lineage"
              description="Solid rounded elbow branching from union node to child."
            />
            <GuideRow
              preview={<LinePreview variant="adopted" />}
              title="Adopted Lineage"
              description="Amber dashed stem with Adopted badge; excluded from cousin math."
            />
            <GuideRow
              preview={<LinePreview variant="step" />}
              title="Step or Foster Lineage"
              description="Fine amber dotted stem with a Step or Foster tag above child."
            />
            <GuideRow
              preview={<LinePreview variant="arch" />}
              title="Multiple Marriages Arch"
              description="Upper arch linking a 3rd+ spouse without crossing child stems."
            />
          </div>
        </section>

        <section>
          <p className="eyebrow">3. CARD BORDERS, BADGES &amp; INTERACTIONS</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              preview={
                <div className="flex items-center gap-2">
                  <span className="h-5 w-1.5 rounded-full bg-[var(--male-bar)]" />
                  <span className="h-5 w-1.5 rounded-full bg-[var(--female-bar)]" />
                </div>
              }
              title="Gender &amp; Status Accents"
              description="Forest bar = Male, Rose bar = Female. Green dot = Living, Gray = Deceased."
            />
            <GuideRow
              preview={
                <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-primary/60 bg-surface-duplicate px-1.5 text-[9.5px] font-semibold text-accent">
                  <Link2 className="h-2.5 w-2.5 shrink-0 text-primary" />
                  <span>Linked</span>
                </span>
              }
              title="Linked Cousin Spouse Card"
              description="Dashed card descends from another branch; click to jump to parents."
            />
            <GuideRow
              preview={
                <span className="inline-flex h-5 items-center rounded-full border border-primary bg-primary px-2 font-mono text-[10px] font-semibold text-white">
                  +4
                </span>
              }
              title="Branch Collapse / Expand"
              description="Click − under a couple to collapse descendants, or +N to expand."
            />
            <GuideRow
              preview={<BookOpen className="h-4 w-4 text-primary" />}
              title="Line Hover &amp; Card Actions"
              description="Hover any line, union node, or card to inspect relations; double-click focuses."
            />
          </div>
        </section>
      </div>
    </Modal>
  )
}
