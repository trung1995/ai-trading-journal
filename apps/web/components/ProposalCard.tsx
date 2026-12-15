import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';

type ProposalCardProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
};

export function ProposalCard({ title, subtitle, children, footer }: ProposalCardProps) {
  return (
    <section aria-label={title} className="flex w-full flex-col gap-3 rounded-[18px] border border-primary/25 bg-card p-4">
      <header className="flex flex-col gap-0.5">
        <span className="text-base font-semibold">{title}</span>
        <span className="text-[13px] text-muted-foreground">{subtitle}</span>
      </header>
      {children}
      {footer}
    </section>
  );
}

type FieldProps = { label: string; children: React.ReactNode; wide?: boolean; mono?: boolean };

export function Field({ label, children, wide = false, mono = false }: FieldProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5', wide && 'col-span-2')}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn('break-words text-sm font-medium', mono && 'font-mono')}>{children}</span>
    </div>
  );
}

export function EditField({ label, children, wide = false }: Omit<FieldProps, 'mono'>) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1 text-xs text-muted-foreground', wide && 'col-span-2')}>
      {label}
      {children}
    </label>
  );
}

export function Notice({ tone, children }: { tone: 'info' | 'warning'; children: React.ReactNode }) {
  return (
    <p
      className={cn(
        'rounded-xl px-3 py-2.5 text-[13px] leading-relaxed',
        tone === 'info' ? 'bg-empty text-empty-foreground' : 'bg-warning text-warning-foreground',
      )}
    >
      {children}
    </p>
  );
}

type ProposalActionsProps = { saving: boolean; onAccept: () => void; onReject: () => void };

export function ProposalActions({ saving, onAccept, onReject }: ProposalActionsProps) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button variant="outline" className="h-11 rounded-xl" onClick={onReject} disabled={saving}>
        {t.common.discard}
      </Button>
      <Button className="h-11 rounded-xl" onClick={onAccept} disabled={saving}>
        {saving ? t.common.saving : t.common.accept}
      </Button>
    </div>
  );
}
