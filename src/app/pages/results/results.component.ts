import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { interval, Subscription } from 'rxjs';
import { switchMap, takeWhile } from 'rxjs/operators';
import { RctaApiService } from '../../services/rcta-api.service';
import {
  ValidationJobStatus,
  ValidationResults,
  ModelResult,
  ValidationSummaryRow,
} from '../../services/rcta-api.service';

@Component({
  selector: 'app-results',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './results.component.html',
  styleUrls: ['./results.component.scss'],
})
export class ResultsComponent implements OnInit, OnDestroy {
  private api = inject(RctaApiService);
  private pollSub?: Subscription;

  // ── UI state ────────────────────────────────────────────────────────
  activeTab: 'overview' | 'roc' | 'confusion' | 'fractions' | 'summary_plots' = 'overview';
  isRunning = false;
  error = '';
  logs: string[] = [];
  progress = 0;

  // ── Dataset selection ────────────────────────────────────────────────
  availableDatasets: Array<{ path: string; filename: string; size_mb: number }> = [];
  selectedPath = '';
  customPath = '';
  useCustomPath = false;

  // ── Results ──────────────────────────────────────────────────────────
  results: ValidationResults | null = null;
  selectedModel = 'rcta_rare';

  readonly MODEL_KEYS = [
    { key: 'rcta_rare',  label: 'RCTA Rare (Model 1)',  color: '#1f77b4' },
    { key: 'rcta_novel', label: 'RCTA Novel (Model 2)', color: '#2ca02c' },
    { key: 'ciara',      label: 'CIARA',                color: '#e6550d' },
    { key: 'scnovel',    label: 'scNovel (DNN)',         color: '#9467bd' },
  ];

  ngOnInit(): void {
    this.loadDatasets();
  }

  ngOnDestroy(): void {
    this.pollSub?.unsubscribe();
  }

  loadDatasets(): void {
    this.api.listPreprocessedDatasets().subscribe({
      next: (res) => {
        this.availableDatasets = res.datasets;
        if (this.availableDatasets.length > 0) {
          this.selectedPath = this.availableDatasets[0].path;
        }
      },
      error: () => {
        // Backend might not be running yet; that's fine
        this.availableDatasets = [];
      },
    });
  }

  get adataPath(): string {
    return this.useCustomPath ? this.customPath : this.selectedPath;
  }

  runValidation(): void {
    const path = this.adataPath.trim();
    if (!path) {
      this.error = 'Please select or enter a preprocessed .h5ad file path.';
      return;
    }
    this.error = '';
    this.results = null;
    this.logs = [];
    this.progress = 0;
    this.isRunning = true;

    this.api.runValidation(path).subscribe({
      next: (res) => this._startPolling(res.job_id),
      error: (err) => {
        this.isRunning = false;
        this.error = err?.error?.detail ?? 'Failed to start validation job.';
      },
    });
  }

  private _startPolling(jobId: string): void {
    this.pollSub?.unsubscribe();
    this.pollSub = interval(2500)
      .pipe(
        switchMap(() => this.api.getValidationJob(jobId)),
        takeWhile((j) => j.status === 'queued' || j.status === 'running', true),
      )
      .subscribe({
        next: (job: ValidationJobStatus) => {
          this.progress = job.progress ?? 0;
          this.logs = job.logs ?? [];
          if (job.status === 'completed') {
            this.isRunning = false;
            this.results = job.results!;
          } else if (job.status === 'failed') {
            this.isRunning = false;
            this.error = job.error ?? 'Validation failed.';
          }
        },
        error: () => {
          this.isRunning = false;
          this.error = 'Lost connection while polling job status.';
        },
      });
  }

  // ── Getters for template ─────────────────────────────────────────────

  get summaryRows(): ValidationSummaryRow[] {
    return this.results?.summary_table ?? [];
  }

  getCanonical(modelKey: string): ModelResult | null {
    if (!this.results) return null;
    const r = (this.results as any)[modelKey];
    if (!r || r.status !== 'success') return null;
    return (r.canonical ?? r) as ModelResult;
  }

  get selectedModelResult(): ModelResult | null {
    return this.getCanonical(this.selectedModel);
  }

  get selectedModelData(): any {
    if (!this.results) return null;
    return (this.results as any)[this.selectedModel];
  }

  get selectedModelLabel(): string {
    return this.MODEL_KEYS.find((m) => m.key === this.selectedModel)?.label ?? '';
  }

  get selectedModelColor(): string {
    return this.MODEL_KEYS.find((m) => m.key === this.selectedModel)?.color ?? '#888';
  }

  // ROC path for an SVG chart (simple polyline)
  getRocPath(modelKey: string, width = 220, height = 220): string {
    const m = this.getCanonical(modelKey);
    if (!m?.roc_curve) return '';
    const { fpr, tpr } = m.roc_curve;
    return fpr
      .map((x: number, i: number) => {
        const px = Math.round(x * width);
        const py = Math.round(height - tpr[i] * height);
        return `${i === 0 ? 'M' : 'L'}${px},${py}`;
      })
      .join(' ');
  }

  // Confusion matrix as a 2-row tuple
  getConfMatrix(modelKey: string): number[][] | null {
    const m = this.getCanonical(modelKey);
    if (!m?.confusion_matrix) return null;
    const { tn, fp, fn, tp } = m.confusion_matrix;
    return [[tn, fp], [fn, tp]];
  }

  metricColor(val: number | null): string {
    if (val === null) return 'text-slate-400';
    if (val >= 0.75) return 'text-emerald-600';
    if (val >= 0.5)  return 'text-amber-600';
    return 'text-red-600';
  }

  fmt(val: number | null): string {
    if (val === null || isNaN(val as number)) return '—';
    return val.toFixed(3);
  }

  bestModel(): string {
    const rows = this.summaryRows.filter((r) => r.auroc != null);
    if (!rows.length) return '';
    const best = rows.reduce((a, b) => ((a.auroc ?? 0) > (b.auroc ?? 0) ? a : b));
    return best.model;
  }

  // Per-fraction data for RCTA Rare or CIARA
  get fractionRows(): any[] {
    const d = this.selectedModelData;
    return d?.per_fraction ?? [];
  }

  // Re-run resets
  reset(): void {
    this.results = null;
    this.error = '';
    this.logs = [];
    this.progress = 0;
    this.isRunning = false;
    this.pollSub?.unsubscribe();
  }
}
