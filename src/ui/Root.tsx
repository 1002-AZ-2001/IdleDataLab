import { CareerApp } from './career/CareerApp';
import { useCareerSession } from './career/useCareerSession';
import { UpdateBanner, useUpdates } from './updates';

export function Root() {
  const session = useCareerSession();
  const updates = useUpdates();
  return (
    <>
      <UpdateBanner updates={updates} onBeforeReload={session.flush} onExport={session.exportSave} />
      <CareerApp session={session} updates={updates} />
    </>
  );
}
