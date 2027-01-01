import { useEffect } from 'react';
import { triggerSimulationTick } from '../api/simulation';

/**
 * Keeps the sample trains moving while a page is open: ask the server to catch up with the
 * clock, then load where everything is. It waits for each answer, so a slow server never gets
 * a pile of requests, and it rests while the tab is hidden.
 */
export function useDemoClock(running: boolean, reload: () => Promise<unknown>, gap = 1200) {
  useEffect(() => {
    if (!running) return;
    let timer = 0, over = false;
    const pass = async () => {
      if (!document.hidden) {
        try {
          await triggerSimulationTick();
          if (!over) await reload();
        } catch (err) {
          console.warn('The demo clock missed a step:', err);
        }
      }
      if (!over) timer = window.setTimeout(pass, gap);
    };
    // Start at once, so nobody opens the page to trains standing still.
    pass();
    return () => { over = true; clearTimeout(timer); };
  }, [running, reload, gap]);
}
