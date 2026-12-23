import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as Network from 'expo-network';
import { PAGE_SIZE, readCache, type Snapshot } from '../db/breedRepository';
import { stale, loadPage } from '../api/syncService';
import { getPhoto } from '../api/photos';

function normalize({ page, cached, total, synced, breeds }: Snapshot) {
  return { page, cached, total, synced, byId: new Map(breeds.map(b => [b.id, b])) };
}
const initial = { ...normalize({ page: 0, cached: 0, total: null, breeds: [], synced: null }),
  ready: false, loadingMore: false, progress: '', error: '', offline: false };
type State = typeof initial;

function reduce(state: State, action: Partial<State> & { snapshot?: Snapshot }): State {
  const { snapshot, ...changes } = action;
  if (!snapshot) return { ...state, ...changes };
  const next = normalize(snapshot);
  if (next.page > 1 || (state.page > 1 && next.cached > PAGE_SIZE)) {
    const byId = new Map(state.byId);
    next.byId.forEach((breed, id) => byId.set(id, breed));
    next.byId = byId;
    next.page = Math.max(state.page, next.page);
  }
  return { ...state, ...changes, ...next };
}
const Catalog = createContext<(State & { refresh: () => void; loadMore: () => void; photos: string }) | null>(null);
export function useCatalog() {
  const store = useContext(Catalog);
  if (!store) throw new Error('Missing catalog provider');
  return store;
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [state, update] = useReducer(reduce, initial);
  const [photos, setPhotos] = useState('');
  const [retry, setRetry] = useState(0);
  const retryNeeded = useRef(false);
  const offline = useRef(false);
  const busy = useRef(false);
  const request = useCallback(async (page: number) => {
    if (busy.current) return;
    if (offline.current && page === 1) {
      retryNeeded.current = true;
      return;
    }
    busy.current = true;
    update({ error: '', loadingMore: page > 1, progress: page === 1 ? 'Checking for updates…' : '' });
    try {
      const snapshot = await loadPage(page, offline.current);
      if (page === 1) retryNeeded.current = false;
      update({ snapshot, progress: '', loadingMore: false, error: '' });
    } catch (error) {
      if (page === 1) retryNeeded.current = true;
      update({ progress: '', loadingMore: false,
        error: error instanceof Error ? error.message : 'Update failed. Please retry.' });
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    let live = true;
    let changed = false;
    const setNetwork = (net: Network.NetworkState) => {
      if (!live) return;
      offline.current = net.isConnected === false || net.isInternetReachable === false;
      if (offline.current) retryNeeded.current = true;
      update({ offline: offline.current });
    };
    const sub = Network.addNetworkStateListener(net => { changed = true; setNetwork(net); });
    void Network.getNetworkStateAsync().then(net => { if (!changed) setNetwork(net); }).catch(() => {});
    void readCache().then(snapshot => {
      if (live) update({ snapshot, ready: true });
    }).catch(() => {
      if (live) update({ ready: true, error: 'Could not read local storage.' });
    });
    const resume = AppState.addEventListener('change', value => {
      if (value === 'active') void Network.getNetworkStateAsync().then(setNetwork).catch(() => {});
    });
    return () => { live = false; sub.remove(); resume.remove(); };
  }, []);

  useEffect(() => {
    if (!state.ready || state.offline) return;
    const check = () => {
      if (retryNeeded.current || stale(state.synced) || !state.byId.size) void request(1);
    };
    check();
    const timer = setInterval(check, 15 * 60 * 1000);
    const sub = AppState.addEventListener('change', value => { if (value === 'active') check(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [state.ready, state.offline, state.synced, state.byId.size, request]);

  useEffect(() => {
    if (state.offline || !state.synced || state.progress) {
      setPhotos('');
      return;
    }
    let live = true;
    const urls = Array.from(new Set(Array.from(state.byId.values(), b => b.attributes.images[0]?.thumb).filter(Boolean)));
    let index = 0;
    let missed = 0;
    let processed = 0;
    async function worker() {
      while (live && index < urls.length) {
        const url = urls[index++];
        try { await getPhoto(url, true, true); } catch { missed++; }
        processed++;
        if (live && processed % 20 === 0) setPhotos('Saving previews · ' + processed + '/' + urls.length);
      }
    }
    if (urls.length) {
      setPhotos('Saving previews…');
      void Promise.all([worker(), worker()]).then(() => {
        if (live) setPhotos(missed ? missed + ' previews unavailable' : '');
      });
    }
    return () => { live = false; };
  }, [state.byId, state.synced, state.offline, state.progress, retry]);

  return (
    <Catalog.Provider value={{ ...state, photos, loadMore: () => {
      if (state.page && state.page * PAGE_SIZE < (state.total ?? state.cached)) void request(state.page + 1);
    }, refresh: () => {
      setRetry(n => n + 1);
      void request(1);
    } }}>
      {children}
    </Catalog.Provider>
  );
}
