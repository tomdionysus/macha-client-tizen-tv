import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  configureMachaHost,
  seedEndpoints,
  createMachaServices,
  EndpointHealthMonitor,
  EndpointRegistry,
  MachaMediaListApi,
  sessionManager,
  ContinueWatchingStore,
  PlaybackQueueStore,
  type MachaServices,
  type TitleArticles,
} from '@machafoundation/core';
import { FakeCatalogueLists } from '@machafoundation/core/testing';
import {
  clientConfiguration,
  getBootstrapEndpoints,
  getClientId,
  getDiscoveredEndpoints,
} from '../state/client';
import { nativeStorage } from '../state/storage';

/**
 * Core, brought up once. `configureMachaHost` must run before any service is
 * constructed: singletons such as `sessionManager` read the host on first use
 * and keep what they found.
 */
export interface Macha {
  services: MachaServices;
  registry: EndpointRegistry;
  continueWatching: ContinueWatchingStore;
  queue: PlaybackQueueStore;
  /** False only while a cold-start token mint is genuinely in flight. */
  sessionReady: boolean;
  /**
   * The leading words titles are ordered and searched without, as the server
   * lists them. Undefined until a node has answered, and on nodes older than
   * the list routes: then no word is skipped (core has no built-in list).
   */
  articles: TitleArticles;
}

const MachaContext = createContext<Macha | undefined>(undefined);

export function useMacha(): Macha {
  const macha = useContext(MachaContext);
  if (!macha) throw new Error('useMacha called outside MachaProvider');
  return macha;
}

/**
 * Called at module scope, not in an effect: the first render already
 * constructs services.
 */
let hostConfigured = false;
export function configureHost(): void {
  if (hostConfigured) return;
  hostConfigured = true;
  configureMachaHost({
    storage: nativeStorage,
    // Relative artwork and stream URLs resolve against the node, not the
    // widget's `file://` page.
    origin: clientConfiguration.serverUrl(),
    // Only an https page blocks http nodes. The widget's page is `file://`,
    // where `isSecureContext` is true and plain http is fetched freely.
    secureContext: false,
  });
}

/**
 * A build with `VITE_MACHA_FAKE_CATALOGUE` set draws Movies from core's fake
 * catalogue of that many films, each page `VITE_MACHA_FAKE_DELAY_MS` late, to
 * see and time the paged grid on the set before a node serves the list
 * routes. Zero, and the fake left out of the bundle, in any other build.
 */
function fakeLists(count: number, delayMs: number): MachaMediaListApi {
  const fake = new FakeCatalogueLists(count);
  const late = () => new Promise<void>((resolve) => setTimeout(resolve, delayMs));
  return new MachaMediaListApi({
    page: (query, signal) => late().then(() => fake.page(query, signal)),
    itemsById: (ids, signal) => fake.itemsById(ids, signal),
    shards: (signal) => fake.shards(signal),
    shard: (id, signal) => fake.shard(id, signal),
  });
}

export function MachaProvider({ children }: { children: ReactNode }): React.JSX.Element {
  configureHost();

  const registry = useMemo(
    () => new EndpointRegistry(seedEndpoints({ configured: getBootstrapEndpoints(), remembered: getDiscoveredEndpoints() })),
    [],
  );

  // Never rebuilt mid-playback: that orphans the active generation's node
  // ownership. Services authenticate through `auth` at request time.
  const services = useMemo(() => {
    const real = createMachaServices({ endpointRegistry: registry, auth: sessionManager });
    return __MACHA_FAKE_CATALOGUE__ > 0
      ? { ...real, mediaListApi: fakeLists(__MACHA_FAKE_CATALOGUE__, __MACHA_FAKE_DELAY_MS__) }
      : real;
  }, [registry]);

  const [sessionReady, setSessionReady] = useState(sessionManager.isReady);
  /**
   * The account the session belongs to, undefined for none or not yet known.
   * Core keeps naming it across a re-mint, so the stores below are rebuilt
   * only when the account really changes, and never flash empty.
   */
  const [account, setAccount] = useState(sessionManager.username);

  useEffect(
    () =>
      sessionManager.subscribe(() => {
        setSessionReady(sessionManager.isReady);
        setAccount(sessionManager.username);
      }),
    [],
  );

  // Scoped to the client id, so two sets on one cluster keep separate state,
  // and to the account, so the next viewer to sign in on this set does not
  // see the last one's Continue Watching. Nothing reads them before the
  // session is ready, by when the account is known.
  const stores = useMemo(() => {
    const clientId = getClientId();
    return {
      continueWatching: new ContinueWatchingStore(clientId, account),
      queue: new PlaybackQueueStore(clientId, account),
    };
  }, [account]);

  useEffect(() => {
    sessionManager.start(registry);
    return () => sessionManager.stop();
  }, [registry]);

  useEffect(() => {
    const health = new EndpointHealthMonitor({
      registry,
      clusterStatusApi: services.clusterStatusApi,
      auth: sessionManager,
      configuration: clientConfiguration,
    });
    health.start();
    return () => health.stop();
  }, [registry, services]);

  // Back from standby: the session may have lapsed while the set was off.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') sessionManager.start(registry);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [registry]);

  const [articles, setArticles] = useState<TitleArticles>(undefined);
  useEffect(() => {
    if (!sessionReady) return;
    let live = true;
    services.catalogueShards.readArticles().then(
      (words) => live && setArticles(words),
      () => undefined, // An older node, or none reachable: order on every word.
    );
    return () => {
      live = false;
    };
  }, [services, sessionReady]);

  const value = useMemo<Macha>(
    () => ({ services, registry, ...stores, sessionReady, articles }),
    [services, registry, stores, sessionReady, articles],
  );

  return <MachaContext.Provider value={value}>{children}</MachaContext.Provider>;
}
