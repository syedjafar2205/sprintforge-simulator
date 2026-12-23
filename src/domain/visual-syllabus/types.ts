import type { RoleLoopAccent } from "../types";

export type VisualTrackId =
  | "sql"
  | "java"
  | "python"
  | "sysdesign"
  | "web"
  | "js_react"
  | "backend"
  | "git"
  | "qa_security"
  | "devops"
  | "ml"
  | "llm"
  | "core_cs"
  | "data_eng"
  | "cloud"
  | "cybersec"
  | "pm"
  | "sdlc_adlc";

export type AlgoLang = "java" | "python";

export interface SqlVisualTable {
  name: string;
  cols: string[];
  rows: string[][];
  highlightRows?: number[];
  legendColor?: "yellow" | "cyan" | "acid";
}

export interface SqlRowConnector {
  fromTable: number;
  fromRow: number;
  toTable: number;
  toRow: number;
  matched?: boolean;
}

export interface SqlPartitionBand {
  groupLabel: string;
  color: "yellow" | "cyan" | "mint" | "lavender";
  rows: string[][];
}

export interface SqlBTreeView {
  indexName: string;
  root: string;
  internals: Array<{ label: string; active?: boolean }>;
  leaves: Array<{ label: string; active?: boolean }>;
  nodesRead: number;
  scaleNodesAt1M: number;
}

export interface SqlTxEvent {
  actor: string;
  action: string;
  state: "ok" | "wait" | "lock" | "error";
}

export interface SqlStep {
  tag: "CONCEPT" | "QUERY" | "PATTERN" | "WATCH OUT";
  title: string;
  explanation: string;
  callout?: string;
  sql: string;
  runsAs: string[];
  tables: SqlVisualTable[];
  connectors?: SqlRowConnector[];
  partitionBands?: SqlPartitionBand[];
  btree?: SqlBTreeView;
  txEvents?: SqlTxEvent[];
  resultCols: string[];
  resultRows: string[][];
  errorMsg?: string;
  appImpact: {
    badge: string;
    severity: "ok" | "warn" | "error";
    detail: string;
    previewItems: string[];
  };
}

export interface SqlVisualLesson {
  kind: "sql";
  id: string;
  moduleNumber: number;
  title: string;
  visualMode: "tables_join" | "partition_bands" | "btree_index" | "schema_tx";
  appTitle: string;
  sandboxSql: string;
  steps: SqlStep[];
}

export interface AlgoBar {
  label: string;
  value: number;
  unitLabel: string;
  accent?: "yellow" | "acid" | "coral" | "cyan";
}

export interface AlgoArrayCell {
  idx: number;
  val: string | number;
  pointer?: string;
  state: "default" | "active" | "match" | "dim";
}

export interface AlgoChainNode {
  id: string;
  label: string;
  next?: string;
  badge?: string;
  state: "default" | "active" | "match" | "dim";
}

export interface AlgoBucketItem {
  key: string;
  val: string;
  highlight?: boolean;
}

export interface AlgoGraphNode {
  id: string;
  x: number;
  y: number;
  dist?: string;
  state: "waiting" | "queued" | "active" | "visited";
}

export interface AlgoGraphEdge {
  from: string;
  to: string;
  weight?: string;
  active?: boolean;
}

export interface AlgoMatrixView {
  rowLabels: string[];
  colLabels: string[];
  rows: Array<
    Array<{ val: string | number; state: "empty" | "filled" | "active" | "best" }>
  >;
}

export interface AlgoBitView {
  label: string;
  bitRowA: string;
  bitRowB?: string;
  resultRow: string;
  opLabel: string;
}

export interface AlgoStep {
  tag: "CONCEPT" | "NARROW" | "STEP" | "GROW" | "FILL" | "WATCH OUT";
  title: string;
  explanation: string;
  notice?: string;
  readoutLabel: string;
  readoutValue: string;
  javaCode: string;
  javaActiveLines: number[];
  pythonCode: string;
  pythonActiveLines: number[];
  bars?: AlgoBar[];
  cells?: AlgoArrayCell[];
  windowBadge?: string;
  nodes?: AlgoChainNode[];
  buckets?: AlgoBucketItem[];
  graphNodes?: AlgoGraphNode[];
  graphEdges?: AlgoGraphEdge[];
  matrix?: AlgoMatrixView;
  bits?: AlgoBitView;
}

export interface AlgoVisualLesson {
  kind: "algo";
  id: string;
  moduleNumber: number;
  title: string;
  visualMode:
    | "complexity_bars"
    | "array_pointers"
    | "linked_nodes"
    | "stack_queue_heap"
    | "hash_buckets"
    | "tree_graph"
    | "dp_matrix_bits";
  pythonRunnable: string;
  steps: AlgoStep[];
}

export type PacketKind =
  | "request"
  | "response"
  | "handshake"
  | "heavy"
  | "health"
  | "miss"
  | "failed";

export interface TelemetryCardSpec {
  label: string;
  value: string;
  status: "ok" | "warn" | "bad";
}

export interface SysNodeSpec {
  id: string;
  x: number;
  y: number;
  label: string;
  sub: string;
  loadPill?: string;
  state: "idle" | "active" | "cached" | "hot" | "added";
}

export interface SysPacketSpec {
  fromId: string;
  toId: string;
  kind: PacketKind;
  label: string;
}

export interface SysDesignStep {
  tag: "SETUP" | "TECHNIQUE" | "PROBLEM" | "SCALE" | "WATCH OUT";
  title: string;
  explanation: string;
  calloutTitle?: "Good to know" | "Key idea" | "Watch out";
  callout?: string;
  whatChanged: string[];
  telemetry: TelemetryCardSpec[];
  nodes: SysNodeSpec[];
  packets: SysPacketSpec[];
}

export interface SysDesignVisualLesson {
  kind: "sysdesign";
  id: string;
  moduleNumber: number;
  title: string;
  duration: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  goals: string[];
  packetLegend: Array<{ kind: PacketKind; label: string }>;
  steps: SysDesignStep[];
}

export type AppliedDomainKind =
  | "backend"
  | "js_react"
  | "web"
  | "git"
  | "qa_security"
  | "devops"
  | "tools"
  | "ml"
  | "llm"
  | "core_cs"
  | "data_eng"
  | "cloud"
  | "cybersec"
  | "aiops"
  | "stories"
  | "pm"
  | "sdlc_adlc";

export interface IsoFloorZone {
  id: string;
  label: string;
  fromIdx: number;
  toIdx: number;
  tone?: "indigo" | "emerald" | "amber" | "rose" | "sky";
}

export interface StageNoteCard {
  title: string;
  kind: "sparkline" | "bars" | "preview" | "cheatsheet";
  rows: Array<{ label: string; value: string; pct?: number; badge?: string }>;
  sparkline?: number[];
}

export interface AppliedStep {
  tag: "CONCEPT" | "FLOW" | "STATE" | "TRACE" | "WATCH OUT";
  title: string;
  explanation: string;
  caption?: string;
  notice?: string;
  keyIdea?: string;
  whatChanged?: string[];
  attentionBars?: Array<{ label: string; weight: number; highlight?: boolean }>;
  zones?: IsoFloorZone[];
  noteCard?: StageNoteCard;
  packetLegend?: Array<{ label: string; tone?: "indigo" | "emerald" | "amber" | "violet" | "rose" | "sky" }>;
  code: string;
  codeLang?: AppliedCodeLang;
  activeLines: number[];
  activePacketLabel: string;
  telemetry: TelemetryCardSpec[];
  stages: Array<{
    id: string;
    label: string;
    sub: string;
    badge?: string;
    state: "idle" | "active" | "done" | "error";
    dimmed?: boolean;
  }>;
  stateInspect: Array<{ key: string; val: string; highlight?: boolean }>;
}

export type AppliedCodeLang =
  | "javascript"
  | "python"
  | "typescript"
  | "yaml"
  | "html"
  | "css"
  | "bash"
  | "sql"
  | "c";

export interface AppliedVisualLesson {
  kind: "applied";
  domainKind: AppliedDomainKind;
  id: string;
  moduleNumber: number;
  title: string;
  codeLang: AppliedCodeLang;
  runnableSnippet?: string;
  steps: AppliedStep[];
}

export type AnyVisualLesson =
  | SqlVisualLesson
  | AlgoVisualLesson
  | SysDesignVisualLesson
  | AppliedVisualLesson;

export interface VisualModule<L extends AnyVisualLesson = AnyVisualLesson> {
  moduleNumber: number;
  title: string;
  lessons: L[];
}

export interface VisualTrack<L extends AnyVisualLesson = AnyVisualLesson> {
  id: VisualTrackId;
  name: string;
  tagline: string;
  color: RoleLoopAccent;
  modules: VisualModule<L>[];
}

export type VisualTrackLevel =
  | "Start Here · Zero to Hero"
  | "Basics → Advanced"
  | "Intermediate"
  | "Advanced";

export interface VisualTrackMeta {
  id: VisualTrackId;
  name: string;
  pillLabel: string;
  level: VisualTrackLevel;
  tagline: string;
  color: RoleLoopAccent;
  moduleCount: number;
  lessonCount: number;
}
