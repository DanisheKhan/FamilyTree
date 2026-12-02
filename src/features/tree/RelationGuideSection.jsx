import { BookOpen } from 'lucide-react'
import { Modal } from '../../components/ui/Modal'

function LinePreview({ variant }) {
  return (
    <svg width="56" height="22" viewBox="0 0 56 22" className="shrink-0" aria-hidden="true">
      {variant === 'married' ? (
        <>
          <line x1="4" y1="11" x2="52" y2="11" stroke="var(--tree-line-strong)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="28" cy="11" r="5" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2" />
          <circle cx="28" cy="11" r="2" fill="var(--accent)" />
        </>
      ) : variant === 'widowed' ? (
        <>
          <line x1="4" y1="11" x2="52" y2="11" stroke="var(--tree-line-strong)" strokeWidth="2.2" strokeLinecap="round" />
          <rect
            x="24"
            y="7"
            width="8"
            height="8"
            transform="rotate(45 28 11)"
            fill="var(--surface)"
            stroke="var(--tree-line-strong)"
            strokeWidth="1.8"
          />
        </>
      ) : variant === 'divorced' ? (
        <>
          <line
            x1="4"
            y1="11"
            x2="52"
            y2="11"
            stroke="var(--tree-line-strong)"
            strokeWidth="2.2"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          <circle cx="28" cy="11" r="7" fill="var(--surface)" />
          <line x1="25" y1="15" x2="28" y2="7" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="28" y1="15" x2="31" y2="7" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : variant === 'biological' ? (
        <path
          d="M 10 3 L 10 8 Q 10 11 13 11 L 43 11 Q 46 11 46 14 L 46 19"
          fill="none"
          stroke="var(--tree-line)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : variant === 'adopted' ? (
        <path
          d="M 10 3 L 10 8 Q 10 11 13 11 L 43 11 Q 46 11 46 14 L 46 19"
          fill="none"
          stroke="var(--tree-line-adopted)"
          strokeWidth="2"
          strokeDasharray="5 4"
          strokeLinecap="round"
        />
      ) : variant === 'step' ? (
        <path
          d="M 10 3 L 10 8 Q 10 11 13 11 L 43 11 Q 46 11 46 14 L 46 19"
          fill="none"
          stroke="var(--tree-line-adopted)"
          strokeWidth="1.8"
          strokeDasharray="2 3"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M 8 18 L 8 9 Q 8 6 11 6 L 45 6 Q 48 6 48 9 L 48 18"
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
    <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-surface p-2.5">
      <div className="flex h-8 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-muted/55">
        {preview}
      </div>
      <div className="min-w-0">
        <div className="text-xs font-semibold text-text">{title}</div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-text-muted">{description}</p>
      </div>
    </div>
  )
}

export function RelationGuideModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-2xl"
      title="Lines & Relations Guide"
      subtitle="Understand how marriage rails, lineage stems, card borders, and cousin badges map family relationships."
    >
      <div className="space-y-5">
        <section>
          <p className="eyebrow">1. MARRIAGE &amp; UNION RAILS (HORIZONTAL)</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              preview={<LinePreview variant="married" />}
              title="Married (Active Union)"
              description="Solid horizontal rail with a double-ring node connecting current spouses."
            />
            <GuideRow
              preview={<LinePreview variant="widowed" />}
              title="Widowed Union"
              description="Solid rail with a hollow diamond marker indicating a completed marriage."
            />
            <GuideRow
              preview={<LinePreview variant="divorced" />}
              title="Divorced / Separated"
              description="Dashed horizontal rail with a double-slash break marker at the midpoint."
            />
            <GuideRow
              preview={
                <span className="rounded-full border border-warning/40 bg-[#FFFDF7] px-2 py-0.5 text-[9.5px] font-semibold text-[#8A5A00]">
                  1st cousins
                </span>
              }
              title="Blood-Related Marriage"
              description="Amber relation pill on the rail auto-computed from shared biological ancestors."
            />
          </div>
        </section>

        <section>
          <p className="eyebrow">2. PARENT → CHILD LINEAGE STEMS (VERTICAL)</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              preview={<LinePreview variant="biological" />}
              title="Biological Lineage"
              description="Solid rounded elbow branching cleanly from a couple's union node to each child."
            />
            <GuideRow
              preview={<LinePreview variant="adopted" />}
              title="Adopted Lineage"
              description="Warm amber dashed line with an Adopted tag; excluded from genetic cousin degree."
            />
            <GuideRow
              preview={<LinePreview variant="step" />}
              title="Step or Foster Lineage"
              description="Fine amber dotted stem with a Step or Foster pill above the child card."
            />
            <GuideRow
              preview={<LinePreview variant="arch" />}
              title="Multiple Marriages Arch"
              description="Upper arch above cards linking a 3rd+ spouse without crossing child stems."
            />
          </div>
        </section>

        <section>
          <p className="eyebrow">3. CARD BORDERS, BADGES &amp; INTERACTIONS</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <GuideRow
              preview={
                <div className="flex items-center gap-2">
                  <span className="h-5 w-1.5 rounded-full bg-[var(--male-bar)]" />
                  <span className="h-5 w-1.5 rounded-full bg-[var(--female-bar)]" />
                </div>
              }
              title="Gender &amp; Status Accents"
              description="Forest bar = Male, Terracotta Rose bar = Female. Green dot = Living, Gray dot = Deceased."
            />
            <GuideRow
              preview={
                <span className="inline-flex h-5 items-center rounded-md border border-dashed border-primary/60 bg-surface-duplicate px-2 text-[9.5px] font-semibold text-accent">
                  Under ... ↗
                </span>
              }
              title="Linked Cousin Spouse Card"
              description="Dashed card means they descend from another branch. Click to jump to their parents."
            />
            <GuideRow
              preview={
                <span className="inline-flex h-5 items-center rounded-full border border-primary bg-primary px-2 font-mono text-[10px] font-semibold text-white">
                  +4
                </span>
              }
              title="Branch Collapse / Expand"
              description="Click − under a couple to tuck away descendants, or +N to expand them again."
            />
            <GuideRow
              preview={<BookOpen className="h-4 w-4 text-primary" />}
              title="Hover Trace &amp; Double-Click"
              description="Hover any card to trace direct family lines. Single-click inspects; double-click focuses."
            />
          </div>
        </section>
      </div>
    </Modal>
  )
}
