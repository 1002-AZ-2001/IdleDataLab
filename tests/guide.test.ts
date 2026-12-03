import { describe, expect, it } from 'vitest';
import { createCareer } from '../src/career/engine';
import { guideStep } from '../src/ui/career/Guide';

describe('Guide de démarrage', () => {
  it('suit la progression et donne la priorité aux pannes', () => {
    const s = createCareer();
    expect(guideStep(s)?.id).toBe('click');
    s.clicks = 20;
    s.allTimeEarned = 60;
    expect(guideStep(s)?.id).toBe('micro');
    s.machines.micro = 1;
    s.upgrades = ['signal'];
    expect(guideStep(s)?.id).toBe('stage1');
    s.stage = 1;
    s.incidents.active = { kind: 'cooling', startedAt: 0, repairAt: 300, clicksLeft: 15 };
    expect(guideStep(s)?.id).toBe('incident');
    s.incidents.active = null;
    expect(guideStep(s)?.id).toBe('rack');
    s.machines.server1u = 1;
    expect(guideStep(s)?.id).toBe('spike');
    s.spikes.clicked = 1;
    expect(guideStep(s)).toBeNull();
    s.contracts.offers = [{ id: 1, client: 'Client', mbps: 10, revenue: 1, duration: 900 }];
    expect(guideStep(s)?.id).toBe('contract');
    s.team.unpaid = true;
    expect(guideStep(s)?.id).toBe('unpaid');
    s.team.unpaid = false;
    s.contracts.kept = 1;
    expect(guideStep(s)).toBeNull();
  });
});
