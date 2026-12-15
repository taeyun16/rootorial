import { ReviewChapterContext } from "../progress/ReviewContext";
import { useInitialChapterFragment } from "../../components/useInitialChapterFragment";
import { ChapterResume } from "../../components/ChapterResume";
import { lazy, Suspense } from "react";
import type { ComponentType } from "react";
import { chapterId } from "../../data/curriculum";
import {
  ChapterNavigationProvider,
  ChapterSequenceNavigation,
} from "../../components/ChapterSequenceNavigation";
import type { ChapterNavigationAccess } from "./chapter-navigation";
import {
  isRegisteredChapterId,
  type RegisteredChapterId,
} from "./chapter-registry";

export type ChapterPageProps = {
  curriculumSlug: string;
  chapterSlug: string;
  learnerCount: number;
  navigation: ChapterNavigationAccess;
};

type ChapterComponent = ComponentType<{ learnerCount?: number }>;
type ChapterModuleLoader = () => Promise<{ default: ChapterComponent }>;

// Chapter bodies that have already been loaded, by chapter id. A body found here renders
// without suspending. That matters at hydration: the root re-renders right after it hydrates,
// and React throws away the server-rendered chapter and shows the fallback when a boundary
// that is still waiting for its lazy chunk receives an update.
const loadedChapters = new Map<string, ChapterComponent>();
const chapterLoaders = new Map<string, ChapterModuleLoader>();

/** Loads a chapter body ahead of rendering. Route loaders and the client entry call this. */
export async function preloadChapterPage(curriculumSlug: string, chapterSlug: string): Promise<void> {
  const id = chapterId(curriculumSlug, chapterSlug);
  const load = chapterLoaders.get(id);
  if (!load || loadedChapters.has(id)) return;
  loadedChapters.set(id, (await load()).default);
}

/** The chapter a path shows (public or admin preview), loaded before the page hydrates. */
export async function preloadChapterPageForPath(pathname: string): Promise<void> {
  const match = /\/curricula\/([^/]+)\/chapters\/([^/]+)\/?$/.exec(pathname);
  if (match) await preloadChapterPage(decodeURIComponent(match[1]), decodeURIComponent(match[2]));
}

type ChapterPage = ComponentType<ChapterPageProps> & { load: ChapterModuleLoader };

function chapterPage(load: ChapterModuleLoader): ChapterPage {
  const LazyChapter = lazy(load);
  function LazyChapterPage({
    curriculumSlug,
    chapterSlug,
    learnerCount,
    navigation,
  }: ChapterPageProps) {
    useInitialChapterFragment(chapterId(curriculumSlug, chapterSlug));
    const Chapter = loadedChapters.get(chapterId(curriculumSlug, chapterSlug)) ?? LazyChapter;
    const continuousPath = curriculumSlug === "linux-systems"
      || curriculumSlug === "linux-networking"
      || curriculumSlug === "infrastructure-design";
    return (
      <Suspense fallback={<main className="chapter-shell chapter-loading-shell"><p role="status">Loading chapter…</p></main>}>
        <ChapterResume chapterId={chapterId(curriculumSlug, chapterSlug)} />
        <ChapterNavigationProvider access={navigation} location={{ curriculumSlug, chapterSlug }}>
          <div className={continuousPath ? "continuous-chapter-frame" : "chapter-frame"}>
            <ReviewChapterContext.Provider value={chapterId(curriculumSlug, chapterSlug)}>
              <Chapter learnerCount={learnerCount} />
            </ReviewChapterContext.Provider>
            {/* The only place chapter-to-chapter navigation is drawn; it follows publication state. */}
            <ChapterSequenceNavigation
              curriculumSlug={curriculumSlug}
              chapterSlug={chapterSlug}
            />
          </div>
        </ChapterNavigationProvider>
      </Suspense>
    );
  }
  LazyChapterPage.load = load;
  return LazyChapterPage;
}

const chapterPages = {
  "transformer-from-zero/vectors": chapterPage(() => import("../../components/VectorsChapter").then(({ VectorsChapter }) => ({ default: VectorsChapter }))),
  "transformer-from-zero/optimization": chapterPage(() => import("../../components/optimization/OptimizationChapter").then(({ OptimizationChapter }) => ({ default: OptimizationChapter }))),
  "transformer-from-zero/neural-networks": chapterPage(() => import("../../components/neural-networks/NeuralNetworksChapter").then(({ NeuralNetworksChapter }) => ({ default: NeuralNetworksChapter }))),
  "transformer-from-zero/training": chapterPage(() => import("../../components/training/TrainingChapter").then(({ TrainingChapter }) => ({ default: TrainingChapter }))),
  "transformer-from-zero/embeddings": chapterPage(() => import("../../components/embeddings/EmbeddingsChapter").then(({ EmbeddingsChapter }) => ({ default: EmbeddingsChapter }))),
  "transformer-from-zero/sequences": chapterPage(() => import("../../components/sequences/SequencesChapter").then(({ SequencesChapter }) => ({ default: SequencesChapter }))),
  "transformer-from-zero/attention": chapterPage(() => import("../../components/attention/AttentionChapter").then(({ AttentionChapter }) => ({ default: AttentionChapter }))),
  "transformer-from-zero/self-attention": chapterPage(() => import("../../components/self-attention/SelfAttentionChapter").then(({ SelfAttentionChapter }) => ({ default: SelfAttentionChapter }))),
  "transformer-from-zero/transformer-block": chapterPage(() => import("../../components/transformer-block/TransformerBlockChapter").then(({ TransformerBlockChapter }) => ({ default: TransformerBlockChapter }))),
  "transformer-from-zero/mini-transformer": chapterPage(() => import("../../components/mini-transformer/MiniTransformerChapter").then(({ MiniTransformerChapter }) => ({ default: MiniTransformerChapter }))),
  "linux-systems/shell-and-filesystem": chapterPage(() => import("../../components/linux/LinuxShellChapter").then(({ LinuxShellChapter }) => ({ default: LinuxShellChapter }))),
  "linux-systems/boot-to-shell": chapterPage(() => import("../../components/linux/LinuxBootChapter").then(({ LinuxBootChapter }) => ({ default: LinuxBootChapter }))),
  "linux-systems/processes-and-signals": chapterPage(() => import("../../components/linux/LinuxProcessesChapter").then(({ LinuxProcessesChapter }) => ({ default: LinuxProcessesChapter }))),
  "linux-systems/users-and-permissions": chapterPage(() => import("../../components/linux/LinuxPermissionsChapter").then(({ LinuxPermissionsChapter }) => ({ default: LinuxPermissionsChapter }))),
  "linux-systems/memory-and-virtual-addresses": chapterPage(() => import("../../components/linux/LinuxMemoryChapter").then(({ LinuxMemoryChapter }) => ({ default: LinuxMemoryChapter }))),
  "linux-systems/storage-and-filesystems": chapterPage(() => import("../../components/linux/LinuxStorageChapter").then(({ LinuxStorageChapter }) => ({ default: LinuxStorageChapter }))),
  "linux-systems/networking-from-a-packet": chapterPage(() => import("../../components/linux/LinuxNetworkingChapter").then(({ LinuxNetworkingChapter }) => ({ default: LinuxNetworkingChapter }))),
  "linux-systems/assemble-a-tiny-linux": chapterPage(() => import("../../components/linux/LinuxTinySystemChapter").then(({ LinuxTinySystemChapter }) => ({ default: LinuxTinySystemChapter }))),
  "linux-networking/interfaces-addresses-and-loopback": chapterPage(() => import("../../components/linux-networking/InterfacesAddressesLoopbackChapter").then(({ InterfacesAddressesLoopbackChapter }) => ({ default: InterfacesAddressesLoopbackChapter }))),
  "linux-networking/subnets-neighbors-and-gateways": chapterPage(() => import("../../components/linux-networking/SubnetsNeighborsGatewaysChapter").then(({ SubnetsNeighborsGatewaysChapter }) => ({ default: SubnetsNeighborsGatewaysChapter }))),
  "linux-networking/routes-and-packet-paths": chapterPage(() => import("../../components/linux-networking/AdvancedLinuxNetworkingChapter").then(({ AdvancedLinuxNetworkingChapter }) => ({ default: ({ learnerCount }) => <AdvancedLinuxNetworkingChapter slug="routes-and-packet-paths" learnerCount={learnerCount} /> }))),
  "linux-networking/sockets-ports-and-tcp": chapterPage(() => import("../../components/linux-networking/AdvancedLinuxNetworkingChapter").then(({ AdvancedLinuxNetworkingChapter }) => ({ default: ({ learnerCount }) => <AdvancedLinuxNetworkingChapter slug="sockets-ports-and-tcp" learnerCount={learnerCount} /> }))),
  "linux-networking/dns-and-service-reachability": chapterPage(() => import("../../components/linux-networking/AdvancedLinuxNetworkingChapter").then(({ AdvancedLinuxNetworkingChapter }) => ({ default: ({ learnerCount }) => <AdvancedLinuxNetworkingChapter slug="dns-and-service-reachability" learnerCount={learnerCount} /> }))),
  "linux-networking/diagnose-a-linux-network": chapterPage(() => import("../../components/linux-networking/AdvancedLinuxNetworkingChapter").then(({ AdvancedLinuxNetworkingChapter }) => ({ default: ({ learnerCount }) => <AdvancedLinuxNetworkingChapter slug="diagnose-a-linux-network" learnerCount={learnerCount} /> }))),
  "infrastructure-design/network-policy-and-firewalls": chapterPage(() => import("../../components/infrastructure/NetworkPolicyChapter").then(({ NetworkPolicyChapter }) => ({ default: NetworkPolicyChapter }))),
  "infrastructure-design/network-namespaces-and-boundaries": chapterPage(() => import("../../components/infrastructure/NetworkNamespacesChapter").then(({ NetworkNamespacesChapter }) => ({ default: NetworkNamespacesChapter }))),
  "infrastructure-design/veth-bridges-and-routing": chapterPage(() => import("../../components/infrastructure/VethRoutingChapter").then(({ VethRoutingChapter }) => ({ default: VethRoutingChapter }))),
  "infrastructure-design/egress-nat-and-conntrack": chapterPage(() => import("../../components/infrastructure/EgressNatChapter").then(({ EgressNatChapter }) => ({ default: EgressNatChapter }))),
  "infrastructure-design/service-discovery-and-load-balancing": chapterPage(() => import("../../components/infrastructure/ServiceDiscoveryChapter").then(({ ServiceDiscoveryChapter }) => ({ default: ServiceDiscoveryChapter }))),
  "infrastructure-design/availability-and-failure-domains": chapterPage(() => import("../../components/infrastructure/AvailabilityFailureDomainsChapter").then(({ AvailabilityFailureDomainsChapter }) => ({ default: AvailabilityFailureDomainsChapter }))),
  "infrastructure-design/network-observability-and-capacity": chapterPage(() => import("../../components/infrastructure/NetworkObservabilityCapacityChapter").then(({ NetworkObservabilityCapacityChapter }) => ({ default: NetworkObservabilityCapacityChapter }))),
  "infrastructure-design/assemble-a-namespace-platform": chapterPage(() => import("../../components/infrastructure/NamespacePlatformChapter").then(({ NamespacePlatformChapter }) => ({ default: NamespacePlatformChapter }))),
} satisfies Record<RegisteredChapterId, ChapterPage>;

for (const [id, page] of Object.entries(chapterPages)) chapterLoaders.set(id, page.load);

export function getChapterPage(
  curriculumSlug: string,
  chapterSlug: string,
): ComponentType<ChapterPageProps> | undefined {
  const id = chapterId(curriculumSlug, chapterSlug);
  return isRegisteredChapterId(id) ? chapterPages[id] : undefined;
}
