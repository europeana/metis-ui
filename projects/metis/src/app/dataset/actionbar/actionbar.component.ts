import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { canCancelWorkflow, copyExecutionAndTaskId } from '../../_helpers';

import {
  getCurrentPlugin,
  isWorkflowCompleted,
  PluginStatus,
  ReportRequest,
  Workflow,
  WorkflowExecution,
  WorkflowStatus
} from '../../_models';
import { WorkflowService } from '../../_services';
import { RenameWorkflowPipe, TranslatePipe } from '../../_translate';
import { UsernameComponent } from '../username';

@Component({
  selector: 'app-actionbar',
  templateUrl: './actionbar.component.html',
  styleUrls: ['./actionbar.component.scss'],
  imports: [
    UsernameComponent,
    RouterLink,
    DecimalPipe,
    TitleCasePipe,
    DatePipe,
    TranslatePipe,
    RenameWorkflowPipe
  ]
})
export class ActionbarComponent {
  private readonly workflows = inject(WorkflowService);

  datasetId = input.required<string>();
  datasetName = input.required<string>();
  lastExecutionData = input<WorkflowExecution | undefined>(undefined);

  workflowData = input<Workflow>();
  isStarting = input<boolean>(false);

  startWorkflow = output<void>();
  setReportMsg = output<ReportRequest | undefined>();
  contentCopied = output<void>();

  readonly PluginStatus = PluginStatus;
  readonly isCancelling = computed(() => this.lastExecutionData()?.cancelling);

  currentPlugin = computed(() => {
    const data = this.lastExecutionData();
    return data ? getCurrentPlugin(data) : undefined;
  });

  isCompleted = computed(() => {
    const data = this.lastExecutionData();
    return data ? isWorkflowCompleted(data) : undefined;
  });

  currentPluginName = computed(() => this.currentPlugin()?.pluginType ?? '-');
  currentEngineTaskId = computed(() => this.currentPlugin()?.engineTaskId);
  currentEngineBatchId = computed(() => this.currentPlugin()?.engineBatchId);
  currentTopology = computed(() => this.currentPlugin()?.topologyName);

  totalErrors = computed(() => {
    const progress = this.currentPlugin()?.executionProgress;
    return progress ? progress.failRecords + progress.failDepublishRecords : 0;
  });

  hasReport = computed(() => {
    return !!this.currentPlugin()?.hasReport || this.totalErrors() > 0;
  });

  totalProcessed = computed(() => {
    const progress = this.currentPlugin()?.executionProgress;
    return progress ? progress.processedRecords - this.totalErrors() : 0;
  });

  totalInDataset = computed(() => {
    return this.currentPlugin()?.executionProgress?.expectedRecords ?? 0;
  });

  currentStatus = computed(() => {
    const data = this.lastExecutionData();
    if (!data) return undefined;
    return this.isCompleted() ? data.workflowStatus : this.currentPlugin()?.pluginStatus;
  });

  now = computed(() => {
    const data = this.lastExecutionData();
    const current = this.currentPlugin();
    if (!data || !current) return undefined;

    if (this.isCompleted()) {
      return data.workflowStatus === WorkflowStatus.FINISHED ? data.finishedDate : data.updatedDate;
    }
    return current.updatedDate ?? current.startedDate;
  });

  workflowPercentage = computed(() => {
    const progress = this.currentPlugin()?.executionProgress;
    if (
      !this.isCompleted() &&
      progress &&
      this.totalProcessed() !== 0 &&
      this.totalInDataset() !== 0
    ) {
      return progress.progressPercentage;
    }
    return 0;
  });

  checkCanCancelWorkflow = computed(() => {
    if (this.isCompleted()) {
      return false;
    }
    return canCancelWorkflow(this.lastExecutionData());
  });

  /** beginWorkflow
   * emit startWorkflow event
   */
  beginWorkflow(): void {
    this.startWorkflow.emit();
  }

  /** cancelWorkflow
   * cancel the workflow
   */
  cancelWorkflow(): void {
    const currentExecution = this.lastExecutionData();
    if (currentExecution) {
      this.workflows.promptCancelThisWorkflow(
        currentExecution.id,
        this.datasetId(),
        this.datasetName()
      );
    }
  }

  /** openFailReport
   * open the fail report
   */
  openFailReport(): void {
    this.setReportMsg.emit({
      pluginType: this.currentPlugin()?.pluginType,
      topology: this.currentTopology(),
      taskId: this.currentEngineTaskId(),
      workflowExecutionId: this.lastExecutionData()?.id
    });
  }

  /** copyInformation
   * after double clicking, copy the execution and task id to the clipboard
   * emit event to trigger copied notification
   */
  copyInformation(): void {
    const plugin = this.currentPlugin();
    if (!plugin) return;

    copyExecutionAndTaskId(
      'plugin',
      this.currentEngineTaskId() || '',
      plugin.id,
      this.currentEngineBatchId()
    );
    this.contentCopied.emit();
  }
}
