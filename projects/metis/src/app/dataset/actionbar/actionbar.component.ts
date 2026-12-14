import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  OnChanges,
  output,
  signal,
  SimpleChanges
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotificationComponent } from '../../shared';
import { canCancelWorkflow, copyExecutionAndTaskId, successNotification } from '../../_helpers';

import {
  getCurrentPlugin,
  isWorkflowCompleted,
  Notification,
  PluginExecution,
  PluginStatus,
  ReportRequest,
  TopologyName,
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
    NotificationComponent,
    TranslatePipe,
    RenameWorkflowPipe
  ]
})
export class ActionbarComponent implements OnChanges {
  private readonly workflows = inject(WorkflowService);

  datasetId = input.required<string>();
  datasetName = input.required<string>();
  lastExecutionData = input<WorkflowExecution | undefined>(undefined);

  workflowData = input<Workflow>();
  isStarting = input<boolean>(false);

  startWorkflow = output<void>();
  setReportMsg = output<ReportRequest | undefined>();

  readonly PluginStatus = PluginStatus;
  readonly isCancelling = signal<boolean | undefined>(undefined);

  notification = signal<Notification | undefined>(undefined);

  currentPlugin?: PluginExecution;
  now?: string;
  workflowPercentage = 0;
  totalErrors = 0;
  hasReport = false;
  totalInDataset = 0;
  totalProcessed = 0;
  currentStatus?: string;
  currentPluginName?: string;
  currentEngineTaskId?: string;
  currentEngineBatchId?: string;
  currentTopology?: TopologyName;
  isCompleted?: boolean;

  checkCanCancelWorkflow = computed(() => {
    if (this.isCompleted) {
      return false;
    }
    return canCancelWorkflow(this.lastExecutionData());
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['lastExecutionData']) {
      const currentValue = this.lastExecutionData();
      if (currentValue) {
        this.assignExecutionData(currentValue);
      }
    }
  }

  /** assignExecutionData
  /* - extract the model to the component
  /* - optionally show the log
  /*  @param {WorkflowExecution} value - the execution data
  */
  assignExecutionData(value: WorkflowExecution): void {
    this.currentPlugin = getCurrentPlugin(value);
    this.currentStatus = this.currentPlugin.pluginStatus;
    this.isCancelling.set(value.cancelling);
    this.isCompleted = isWorkflowCompleted(value);
    this.currentPluginName = this.currentPlugin.pluginType ?? '-';
    this.currentEngineTaskId = this.currentPlugin.engineTaskId;
    this.currentEngineBatchId = this.currentPlugin.engineBatchId;

    this.currentTopology = this.currentPlugin.topologyName;
    const { executionProgress } = this.currentPlugin;

    if (executionProgress) {
      // extract progress-tracking variables
      this.totalErrors = executionProgress.failRecords + executionProgress.failDepublishRecords;
      this.hasReport = !!this.currentPlugin.hasReport || this.totalErrors > 0;
      this.totalProcessed = executionProgress.processedRecords - this.totalErrors;
      this.totalInDataset = executionProgress.expectedRecords;
    }

    this.now = this.currentPlugin.updatedDate ?? this.currentPlugin.startedDate;
    this.workflowPercentage = 0;

    if (this.isCompleted) {
      this.now =
        value.workflowStatus === WorkflowStatus.FINISHED ? value.finishedDate : value.updatedDate;
      this.currentStatus = value.workflowStatus;
    } else if (
      this.currentPlugin.executionProgress &&
      this.totalProcessed !== 0 &&
      this.totalInDataset !== 0
    ) {
      this.workflowPercentage = this.currentPlugin.executionProgress.progressPercentage;
    }
  }

  /** beginWorkflow
  /* emit startWorkflow event
  */
  beginWorkflow(): void {
    this.startWorkflow.emit();
  }

  /** cancelWorkflow
  /* cancel the workflow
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
  /* open the fail report
  */
  openFailReport(): void {
    const currentExecution = this.lastExecutionData();
    const currentTopology = this.currentTopology;
    const currentEngineTaskId = this.currentEngineTaskId;

    this.setReportMsg.emit({
      pluginType: this.currentPlugin?.pluginType,
      topology: currentTopology,
      taskId: currentEngineTaskId,
      workflowExecutionId: currentExecution?.id
    });
  }

  /** copyInformation
  /* after double clicking, copy the execution and task id to the clipboard
  */
  copyInformation(): void {
    copyExecutionAndTaskId(
      'plugin',
      this.currentEngineTaskId || '',
      this.currentPlugin!.id,
      this.currentEngineBatchId
    );

    this.notification.set(
      successNotification('taskInfoCopied', {
        fadeTime: 2000,
        sticky: true
      }) as Notification
    );
  }
}
