import { RequireAuth } from '../../components/RequireAuth';
import { Sidebar } from '@/components/Sidebar';
import { CoachPanel } from '@/components/CoachPanel';
import { PlanProvider } from '@/lib/plan';
import { SettingsProvider } from '@/lib/settings';
import { DemoBanner } from '@/components/DemoBanner';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <SettingsProvider>
        <PlanProvider>
          <div className="grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] md:grid-cols-[240px_minmax(0,1fr)] md:grid-rows-none xl:grid-cols-[240px_minmax(0,1fr)_400px]">
            <Sidebar />
            <main className="flex min-w-0 flex-col gap-5 px-5 pb-24 pt-6 md:px-10 md:pt-8 xl:pb-10">
              <DemoBanner />
              {children}
            </main>
            <CoachPanel />
          </div>
        </PlanProvider>
      </SettingsProvider>
    </RequireAuth>
  );
}
