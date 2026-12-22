export interface CommandRow {
  id: string;
  checked: boolean;
  scenario_id: string;
  name: string;
  command: string;
  scenario_description: string;
  priority: string;
  status: string;
  started_at: string | null;
  finished_at: string | null;
  duration_seconds: number | null;
}

export interface LogEntry {
  execution_id: string;
  timestamp: string;
  outcome: string;
  name: string;
  command: string;
  output: string;
}

export interface RunnerState {
  rows: CommandRow[];
  logs: LogEntry[];
  live_log: LogEntry | null;
  running: boolean;
  stopping: boolean;
  success: number;
  fail: number;
  message: string;
}

export interface Scenario {
  Id: number;
  Priority: string | null;
  Module: string;
  ScenarioName: string;
  ScenarioId: string | null;
  PlaywrightExecutionCommand: string | null;
  ScenarioDescription: string | null;
  CreatedBy: string | null;
}

export interface ScenarioRun {
  Id: number;
  ScenariosId: number | null;
  ScenariosBatchId: number | null;
  Status: string;
  StartTime: string | null;
  EndTime: string | null;
  ElapsedSeconds?: number | null;
  Outputpreview: string | null;
  ReportPath?: string | null;
}

export interface Batch {
  Id: number;
  NumberTask: number;
  Status: string;
  StratTime: string | null;
  EndTime: string | null;
  ReportPath?: string | null;
}

export interface ScenariosResponse { scenarios: Scenario[] }
export interface RunsResponse { runs: ScenarioRun[]; warning?: string | null }
export interface BatchesResponse { batches: Batch[]; warning?: string | null }
export interface BatchResponse { batch: Batch & { runs: ScenarioRun[] }; warning?: string | null }
export interface UploadResponse { inserted: number; skipped: number }
export type SortField = 'id' | 'status' | 'start' | 'end' | 'elapsed';
export type SortDirection = 'asc' | 'desc';
export type PageSize = 25 | 50 | 100;
export interface ScenarioRunPage extends ScenariosResponse, RunsResponse { total: number }
export interface BatchPage extends BatchesResponse { total: number }
export interface HistoryResultPage extends RunsResponse { total: number }

export interface RecordValues {
  priority: string;
  module: string;
  scenario_id: string;
  name: string;
  command: string;
  scenario_description: string;
}
