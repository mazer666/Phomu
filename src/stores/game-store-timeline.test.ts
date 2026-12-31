// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '@/stores/game-store';

describe('game-store timeline actions', () => {
  beforeEach(() => {
    useGameStore.getState().initSession();
  });

  it('initializes timelineYears sorted ascending without mutating input', () => {
    const input = [2004, 1969, 1991, 1984];
    useGameStore.getState().initTimeline(input);

    expect(useGameStore.getState().timelineYears).toEqual([
      1969, 1984, 1991, 2004,
    ]);
    expect(input).toEqual([2004, 1969, 1991, 1984]);
  });

  it('resets timelineYears when initTimeline is called with an empty array', () => {
    const store = useGameStore.getState();
    store.initTimeline([1980, 1990]);
    store.initTimeline([]);

    expect(useGameStore.getState().timelineYears).toEqual([]);
  });

  it('inserts years in sorted order via addTimelineYear', () => {
    const store = useGameStore.getState();
    store.initTimeline([1980, 2000]);

    store.addTimelineYear(1970);
    store.addTimelineYear(1990);
    store.addTimelineYear(2020);
    store.addTimelineYear(1990); // duplicate year allowed and sorted

    expect(useGameStore.getState().timelineYears).toEqual([
      1970, 1980, 1990, 1990, 2000, 2020,
    ]);
  });

  it('removes only the first matching year via removeTimelineYear', () => {
    const store = useGameStore.getState();
    store.initTimeline([1980, 1990, 1990, 2000]);

    store.removeTimelineYear(1990);
    expect(useGameStore.getState().timelineYears).toEqual([1980, 1990, 2000]);

    store.removeTimelineYear(1990);
    expect(useGameStore.getState().timelineYears).toEqual([1980, 2000]);
  });

  it('is a no-op when removing a year not present in timelineYears', () => {
    const store = useGameStore.getState();
    store.initTimeline([1980, 2000]);

    store.removeTimelineYear(1995);
    expect(useGameStore.getState().timelineYears).toEqual([1980, 2000]);
  });
});
