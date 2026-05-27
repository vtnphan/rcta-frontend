import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface AIRecommendation {
  tool: string;
  toolNumber: number;
  stage: 'preprocessing' | 'qc' | 'annotation' | 'uncertainty' | 'validation' | 'context' | 'workflow' | 'annotation_llm';
  status: 'pending' | 'active' | 'completed';
  recommendations: any;
  timestamp?: string;
}

@Component({
  selector: 'app-ai-agent-panel',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ai-agent-panel.component.html',
  styleUrls: ['./ai-agent-panel.component.scss']
})
export class AIAgentPanelComponent {
  @Input() isOpen = true;
  @Input() recommendations: AIRecommendation[] = [];
  @Input() currentStage: string = 'upload';
  
  // Track which tools have been invoked
  toolsStatus: { [key: number]: { name: string; icon: string; status: string; stage: string } } = {
    1: { name: 'Preprocessing Parameters', icon: '⚙️', status: 'pending', stage: 'preprocessing' },
    2: { name: 'QC Interpretation', icon: '📊', status: 'pending', stage: 'qc' },
    3: { name: 'Model Recommendation', icon: '🤖', status: 'pending', stage: 'annotation' },
    4: { name: 'Uncertainty Analysis', icon: '❓', status: 'pending', stage: 'uncertainty' },
    5: { name: 'Validation Strategy', icon: '✅', status: 'pending', stage: 'validation' },
    6: { name: 'Cell Type Context', icon: '🧬', status: 'pending', stage: 'context' },
    7: { name: 'Workflow Optimization', icon: '🎯', status: 'pending', stage: 'workflow' },
    8: { name: 'LLM Cluster Annotation', icon: '🔬', status: 'pending', stage: 'annotation_llm' }
  };
  
  selectedTool: number | null = null;
  
  togglePanel() {
    this.isOpen = !this.isOpen;
  }
  
  selectTool(toolNumber: number) {
    this.selectedTool = this.selectedTool === toolNumber ? null : toolNumber;
  }
  
  getToolRecommendation(toolNumber: number): AIRecommendation | undefined {
    return this.recommendations.find(r => r.toolNumber === toolNumber);
  }
  
  getToolsByStage(stage: string): AIRecommendation[] {
    return this.recommendations.filter(r => r.stage === stage);
  }
  
  getActiveTools(): AIRecommendation[] {
    return this.recommendations.filter(r => r.status === 'active');
  }
  
  getCompletedTools(): AIRecommendation[] {
    return this.recommendations.filter(r => r.status === 'completed');
  }
  
  getPendingTools(): number[] {
    return Object.keys(this.toolsStatus)
      .map(k => parseInt(k))
      .filter(toolNum => !this.recommendations.find(r => r.toolNumber === toolNum));
  }
  
  getStageIcon(stage: string): string {
    const icons: { [key: string]: string } = {
      'upload': '📤',
      'preprocessing': '⚙️',
      'qc': '📊',
      'annotation': '🤖',
      'uncertainty': '❓',
      'validation': '✅',
      'context': '🧬',
      'workflow': '🎯',
      'complete': '🎉'
    };
    return icons[stage] || '📍';
  }
  
  getStageName(stage: string): string {
    const names: { [key: string]: string } = {
      'upload': 'Dataset Upload',
      'preprocessing': 'Preprocessing',
      'qc': 'Quality Control',
      'annotation': 'Cell Type Annotation',
      'annotation_llm': 'LLM Annotation',
      'uncertainty': 'Uncertainty Analysis',
      'validation': 'Validation',
      'context': 'Biological Context',
      'workflow': 'Workflow Optimization',
      'complete': 'Analysis Complete'
    };
    return names[stage] || stage;
  }

  /** Return annotation entries as [{name, text}] for ngFor */
  getAnnotationEntries(annotations: { [key: string]: string }): Array<{ name: string; text: string }> {
    if (!annotations) return [];
    return Object.entries(annotations).map(([name, text]) => ({ name, text }));
  }

  /** Convert GPT-4o markdown-style **bold** to <strong> for innerHTML binding */
  formatAnnotation(text: string): string {
    if (!text) return '';
    return text
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }
  
  formatTimestamp(timestamp?: string): string {
    if (!timestamp) return 'Just now';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  }
}
