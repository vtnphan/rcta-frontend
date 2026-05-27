import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpEventType } from '@angular/common/http';
import { Observable, interval, timer, switchMap, takeWhile, map } from 'rxjs';

// API Response Interfaces
export interface ApiResponse<T> {
  status: string;
  data?: T;
  error?: string;
}

export interface DatasetMetadata {
  dataset_id: string;
  n_cells: number;
  n_genes: number;
  obs_columns: string[];
  var_columns: string[];
  file_size_mb: number;
  embeddings?: string[];
  has_cell_types?: boolean;
  cell_type_counts?: { [key: string]: number };
}

export interface FilterResult {
  status: string;
  original_cells: number;
  original_genes: number;
  filtered_cells: number;
  filtered_genes: number;
  cells_removed: number;
  genes_removed: number;
  retention_rate_cells: number;
  retention_rate_genes: number;
}

export interface PreprocessingParams {
  min_count_rna: number;
  max_count_rna: number;
  min_feature_rna: number;
  max_feature_rna: number;
  min_percent_mt: number;
  max_percent_mt: number;
  run_marker_validation: boolean;
}

export interface AnalysisRequest {
  dataset_id: string;
  preprocessing: PreprocessingParams;
  reference_model: string;
  mode: string;
  p_thres: number;
  majority_voting: boolean;
}

export interface JobStatus {
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  created_at: string;
  logs: string[];
  results?: AnalysisResults;
  error?: string;
}

export interface AnalysisResults {
  predictions: PredictionResults;
  novel_cells: NovelCellResults;
  rare_cells: RareCellResults;
  visualizations: VisualizationData;
  preprocessing: any;
}

export interface PredictionResults {
  status: string;
  model_used: string;
  total_cells: number;
  cell_type_counts: { [key: string]: number };
  n_cell_types_detected: number;
  rare_cell_types: { [key: string]: number };
  multi_label_cells: any[];
  confidence_scores: any;
}

export interface NovelCellComponent {
  component_id: number;
  size: number;
  percentage_of_dataset: number;
  mean_novelty_score: number;
  max_novelty_score: number;
  existing_annotation?: { [key: string]: number };
}

export interface NovelCellResults {
  total_cells: number;
  novel_cells_count: number;
  novel_cells_percentage: number;
  novelty_threshold: number;
  n_novel_components: number;
  component_summaries: NovelCellComponent[];
  novelty_score_stats: {
    mean: number; std: number; min: number; max: number; p90: number; p95: number;
  };
  adata_path: string;
}

export interface RareClusterValidation {
  marker_coherence: number;
  cluster_stability: number;
  biological_distinctness: number;
  passed: boolean;
}

export interface RareCluster {
  cluster_id: number;
  source_label: string;
  type: 'small_cluster' | 'centroid_outlier';
  cell_indices: number[];
  size: number;
  fraction: number;
  validation: RareClusterValidation;
}

export interface RareCellResults {
  total_cells: number;
  rare_cells_count: number;
  rare_cells_percentage: number;
  candidate_clusters: number;
  validated_clusters: number;
  rare_clusters: RareCluster[];
  marker_genes: { [key: string]: Array<{ gene: string; log2fc: number; pval_adj: number }> };
  deviation_score_stats: { mean: number; std: number; max: number };
  iteration_log: Array<{ iteration: number; rare_count: number; new_this_round: number }>;
  adata_path: string;
}

export interface VisualizationData {
  umap: UMAPData;
  cluster_stats: ClusterStats;
  dotplot?: any;
  qc_plots: any;
  rare_cells_umap?: { plot_image?: string | null; error?: string };
  deviation_distribution?: { plot_image?: string | null; error?: string };
  validation_cluster_check?: {
    plot_image?: string | null;
    cluster_id?: string;
    n_cells?: number;
    dominant_cell_type?: string;
    compact?: boolean;
    error?: string;
  };
  pseudo_novel_validation?: { plot_image?: string | null; error?: string };
  pseudo_novel_distributions?: { plot_image?: string | null; error?: string };
  pseudo_novel_summary?: {
    target_cluster: string;
    held_out_cells: number;
    reference_cells: number;
    threshold: number;
    detection_rate: number;
  };
}

export interface UMAPData {
  coordinates: Array<{ x: number; y: number }>;
  cell_types: string[];
  clusters: string[];
  cell_type_summary: Array<{
    name: string;
    count: number;
    percentage: number;
  }>;
  plot_image?: string;
}

export interface ClusterStats {
  cluster_counts: { [key: string]: number };
  average_confidence?: { [key: string]: number };
  plot_image?: string;
}

export interface CellTypistModel {
  name: string;
  description: string;
  cell_types: number;
  tissue: string;
  recommended: boolean;
}

// ── Validation (4-Model Comparison) ─────────────────────────────────────

export interface RocCurveData {
  fpr: number[];
  tpr: number[];
}

export interface ConfusionMatrix {
  tn: number;
  fp: number;
  fn: number;
  tp: number;
}

export interface ModelResult {
  auroc: number | null;
  f1: number | null;
  precision: number | null;
  recall: number | null;
  specificity: number | null;
  balanced_accuracy: number | null;
  roc_curve: RocCurveData | null;
  confusion_matrix: ConfusionMatrix | null;
}

export interface PerFractionRow {
  pct: number;
  n_cells: number;
  auroc: number | null;
  f1: number | null;
  precision: number | null;
  recall: number | null;
  specificity: number | null;
  balanced_accuracy: number | null;
}

export interface ModelResultWithFractions extends ModelResult {
  status: 'success' | 'failed' | 'unavailable';
  canonical?: ModelResult;
  per_fraction?: PerFractionRow[];
  error?: string;
}

export interface ValidationClusterCheck {
  compact: boolean;
  n_leiden_unique: number;
  dominant_cell_type: string;
  umap_png: string | null;
}

export interface ValidationTarget {
  cluster_id: string;
  n_cells: number;
  fraction_pct: number;
  cluster_check?: ValidationClusterCheck;
}

export interface ValidationSummaryRow {
  model: string;
  auroc: number | null;
  f1: number | null;
  precision: number | null;
  recall: number | null;
  specificity: number | null;
  balanced_accuracy: number | null;
  status: string;
}

export interface ValidationResults {
  validation_target?: ValidationTarget;
  rcta_rare:  ModelResultWithFractions;
  rcta_novel: ModelResultWithFractions;
  ciara:      ModelResultWithFractions;
  scnovel:    ModelResultWithFractions;
  summary_table: ValidationSummaryRow[];
  comprehensive_summary_png?: string | null;
  pseudo_novel_validation_png?: string | null;
  pseudo_novel_distributions_png?: string | null;
}

export interface ValidationJobStatus {
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  created_at: string;
  logs: string[];
  results?: ValidationResults;
  error?: string;
}

export interface PreprocessedDataset {
  path: string;
  filename: string;
  size_mb: number;
}

// ── Optuna Optimisation ──────────────────────────────────────────────────────

export interface OptimizationModelResult {
  before: { auroc: number | null; f1: number | null; precision: number | null; recall: number | null; specificity: number | null; balanced_accuracy: number | null };
  after:  { auroc: number | null; f1: number | null; precision: number | null; recall: number | null; specificity: number | null; balanced_accuracy: number | null };
  best_params: { [key: string]: number };
  n_trials: number;
  best_trial_value: number | null;
  note?: string;
}

export interface OptimizationSummaryRow {
  model: string;
  model_key: string;
  before_auroc: number | null;
  after_auroc:  number | null;
  delta_auroc:  number | null;
  before_f1:    number | null;
  after_f1:     number | null;
  delta_f1:     number | null;
  best_params:  { [key: string]: number };
  n_trials:     number;
}

export interface OptimizationResults {
  n_trials: number;
  target_cluster: string;
  models: { [key: string]: OptimizationModelResult };
  summary: OptimizationSummaryRow[];
  total_time_seconds: number;
  comparison_chart_png?: string | null;
}

export interface OptimizationJobStatus {
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  created_at: string;
  logs: string[];
  results?: OptimizationResults;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class RctaApiService {
  private apiUrl = 'http://localhost:8000/api';

  constructor(private http: HttpClient) {}

  // ==================== Dataset Management ====================

  uploadDataset(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post(`${this.apiUrl}/datasets/upload`, formData, {
      reportProgress: true,
      observe: 'events'
    }).pipe(
      map(event => {
        if (event.type === HttpEventType.UploadProgress) {
          const progress = event.total ? Math.round((100 * event.loaded) / event.total) : 0;
          return { type: 'progress', progress };
        } else if (event.type === HttpEventType.Response) {
          return { type: 'complete', data: event.body };
        }
        return { type: 'unknown' };
      })
    );
  }

  getDatasetInfo(datasetId: string): Observable<DatasetMetadata> {
    return this.http.get<DatasetMetadata>(`${this.apiUrl}/datasets/${datasetId}`);
  }

  listDatasets(): Observable<{ datasets: DatasetMetadata[] }> {
    return this.http.get<{ datasets: DatasetMetadata[] }>(`${this.apiUrl}/datasets`);
  }

  deleteDataset(datasetId: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/datasets/${datasetId}`);
  }

  // ==================== CellTypist Models ====================

  listModels(): Observable<{ models: CellTypistModel[] }> {
    return this.http.get<{ models: CellTypistModel[] }>(`${this.apiUrl}/models`);
  }

  getModelInfo(modelName: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/models/${modelName}`);
  }

  downloadModels(): Observable<any> {
    return this.http.post(`${this.apiUrl}/models/download`, {});
  }

  // ==================== Preprocessing ====================

  filterCells(datasetId: string, params: PreprocessingParams): Observable<FilterResult> {
    return this.http.post<FilterResult>(`${this.apiUrl}/preprocess/filter`, {
      dataset_id: datasetId,
      preprocessing: params
    });
  }

  // ==================== Analysis ====================

  runAnalysis(request: AnalysisRequest): Observable<{ job_id: string; status: string; message: string }> {
    return this.http.post<{ job_id: string; status: string; message: string }>(
      `${this.apiUrl}/analysis/run`,
      request
    );
  }

  getJobStatus(jobId: string): Observable<JobStatus> {
    return this.http.get<JobStatus>(`${this.apiUrl}/analysis/job/${jobId}`);
  }

  getJobResults(jobId: string): Observable<AnalysisResults> {
    return this.http.get<AnalysisResults>(`${this.apiUrl}/analysis/job/${jobId}/results`);
  }

  getNovelCellsFromJob(jobId: string): Observable<NovelCellResults> {
    return this.http.get<NovelCellResults>(`${this.apiUrl}/analysis/job/${jobId}/novel-cells`);
  }

  getRareCellsFromJob(jobId: string): Observable<RareCellResults> {
    return this.http.get<RareCellResults>(`${this.apiUrl}/analysis/job/${jobId}/rare-cells`);
  }

  // Poll job status until completion
  pollJobStatus(jobId: string): Observable<JobStatus> {
    return interval(2000).pipe(
      switchMap(() => this.getJobStatus(jobId)),
      takeWhile(status => status.status === 'queued' || status.status === 'running', true)
    );
  }

  // ==================== Visualizations ====================

  getUMAP(jobId: string): Observable<UMAPData> {
    return this.http.get<UMAPData>(`${this.apiUrl}/visualizations/umap/${jobId}`);
  }

  getDotplot(jobId: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/visualizations/dotplot/${jobId}`);
  }

  // ==================== AI Agent ====================

  chatWithAgent(message: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/agent/chat`, message);
  }

  // AI Tool 1: Preprocessing Parameters Recommendation
  getPreprocessingRecommendations(datasetMetadata: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/preprocessing-recommendations`, {
      dataset_metadata: datasetMetadata
    });
  }

  // AI Tool 2: QC Metrics Interpretation
  interpretQCMetrics(qcMetrics: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/interpret-qc`, {
      qc_metrics: qcMetrics
    });
  }

  // AI Tool 3: CellTypist Model Recommendation
  recommendModel(datasetInfo: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/recommend-model`, {
      tissue_type: datasetInfo.tissue_type,
      species: datasetInfo.species || 'human',
      n_cells: datasetInfo.n_cells,
      preprocessing_done: datasetInfo.preprocessing_done || false
    });
  }

  // AI Tool 4: Uncertainty Interpretation
  interpretUncertainty(predictionData: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/interpret-uncertainty`, {
      confidence_scores: predictionData.confidence_scores,
      cell_type_distribution: predictionData.cell_type_distribution
    });
  }

  // AI Tool 5: Validation Strategy Suggestion
  suggestValidationStrategy(uncertaintyMetrics: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/suggest-validation`, {
      uncertainty_metrics: uncertaintyMetrics
    });
  }

  // AI Tool 6: Cell Type Context
  getCellTypeContext(cellTypes: string[]): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/cell-type-context`, {
      cell_types: cellTypes
    });
  }

  // AI Tool 7: Workflow Optimization
  getWorkflowRecommendations(currentStep: string, workflowState: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/workflow-recommendations`, {
      current_step: currentStep,
      workflow_state: workflowState
    });
  }

  // Interpret marker genes from analysis results
  interpretMarkerGenes(genes: string[], tissue: string = 'unknown'): Observable<any> {
    return this.http.post(`${this.apiUrl}/ai/interpret-markers`, { genes, tissue });
  }

  // AI Tool 8: LLM-powered cluster annotation (GPT-4o + MyGene.info)
  annotateClusters(
    clusters: { [name: string]: { markers: any[]; n_cells: number; cluster_type: string } },
    tissue: string = 'human embryonic meninges'
  ): Observable<{ status: string; annotations: { [name: string]: string }; errors: any; summary: any }> {
    return this.http.post<any>(`${this.apiUrl}/ai/annotate-clusters`, { clusters, tissue });
  }

  // ==================== Novel Cell Detection (Figure 2A) ====================

  detectNovelCells(adataPath: string, params?: {
    n_neighbors?: number;
    n_top_genes?: number;
    novelty_percentile?: number;
    min_component_size?: number;
  }): Observable<NovelCellResults> {
    return this.http.post<NovelCellResults>(`${this.apiUrl}/analysis/novel-cells`, {
      adata_path: adataPath,
      ...params
    });
  }

  getNovelCellMarkers(adataPath: string, nGenes = 20): Observable<any> {
    return this.http.post(`${this.apiUrl}/analysis/novel-cells/markers`, {
      adata_path: adataPath,
      n_genes: nGenes
    });
  }

  // ==================== Rare Cell Detection (Figure 2B) ====================

  detectRareCells(adataPath: string, params?: {
    deviation_threshold?: number;
    rare_fraction_cutoff?: number;
    max_iterations?: number;
    min_cluster_size?: number;
  }): Observable<RareCellResults> {
    return this.http.post<RareCellResults>(`${this.apiUrl}/analysis/rare-cells`, {
      adata_path: adataPath,
      ...params
    });
  }

  // ==================== Uncertainty Analysis ====================

  analyzeUncertainty(datasetId: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/analysis/uncertainty`, {
      dataset_id: datasetId
    });
  }

  compareMethods(celltypistPath: string, novelRarePath: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/analysis/compare-methods`, {
      celltypist_path: celltypistPath,
      novel_rare_path: novelRarePath
    });
  }

  getComprehensiveUncertaintyReport(datasetId: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/analysis/uncertainty-report`, {
      dataset_id: datasetId
    });
  }

  // ==================== Health Check ====================

  healthCheck(): Observable<any> {
    return this.http.get('http://localhost:8000/health');
  }

  // ==================== 4-Model Validation ====================

  runValidation(adataPath: string): Observable<{ job_id: string; status: string; message: string }> {
    return this.http.post<{ job_id: string; status: string; message: string }>(
      `${this.apiUrl}/validation/run`,
      { adata_path: adataPath }
    );
  }

  getValidationJob(jobId: string): Observable<ValidationJobStatus> {
    return this.http.get<ValidationJobStatus>(`${this.apiUrl}/validation/job/${jobId}`);
  }

  getValidationResults(jobId: string): Observable<ValidationResults> {
    return this.http.get<ValidationResults>(`${this.apiUrl}/validation/job/${jobId}/results`);
  }

  listPreprocessedDatasets(): Observable<{ datasets: PreprocessedDataset[] }> {
    return this.http.get<{ datasets: PreprocessedDataset[] }>(`${this.apiUrl}/validation/datasets`);
  }

  pollValidationJob(jobId: string): Observable<ValidationJobStatus> {
    return timer(0, 2500).pipe(
      switchMap(() => this.getValidationJob(jobId)),
      takeWhile((j: ValidationJobStatus) => j.status === 'queued' || j.status === 'running', true)
    );
  }

  // ==================== Optuna Optimisation ====================

  runOptimization(adataPath: string, nTrials = 12, baselineResults?: any): Observable<{ job_id: string; status: string }> {
    return this.http.post<{ job_id: string; status: string }>(
      `${this.apiUrl}/optimization/run`,
      { adata_path: adataPath, n_trials: nTrials, baseline_results: baselineResults ?? null }
    );
  }

  getOptimizationJob(jobId: string): Observable<OptimizationJobStatus> {
    return this.http.get<OptimizationJobStatus>(`${this.apiUrl}/optimization/job/${jobId}`);
  }

  getOptimizationResults(jobId: string): Observable<OptimizationResults> {
    return this.http.get<OptimizationResults>(`${this.apiUrl}/optimization/job/${jobId}/results`);
  }

  pollOptimizationJob(jobId: string): Observable<OptimizationJobStatus> {
    return timer(0, 2500).pipe(
      switchMap(() => this.getOptimizationJob(jobId)),
      takeWhile((j: OptimizationJobStatus) => j.status === 'queued' || j.status === 'running', true)
    );
  }
}
