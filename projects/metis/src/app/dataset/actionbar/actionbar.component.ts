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
import { canCancelWorkflow, copyExecutionAndTaskId } from '../../_helpers';

import {
  getCurrentPlugin,
  isWorkflowCompleted,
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
  contentCopied = output<void>();

  readonly PluginStatus = PluginStatus;
  readonly isCancelling = signal<boolean | undefined>(undefined);

  currentPlugin = signal<PluginExecution | undefined>(undefined);
  now = signal<string | undefined>(undefined);

  workflowPercentage = signal(0);

  totalErrors = signal(0);
  hasReport = signal(false);
  totalInDataset = signal(0);
  totalProcessed = signal(0);

  currentStatus = signal<string | undefined>(undefined);
  currentPluginName = signal<string | undefined>(undefined);
  currentEngineTaskId = signal<string | undefined>(undefined);
  currentEngineBatchId = signal<string | undefined>(undefined);
  currentTopology = signal<TopologyName | undefined>(undefined);

  isCompleted = signal<boolean | undefined>(undefined);

  checkCanCancelWorkflow = computed(() => {
    if (this.isCompleted()) {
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
    const current = getCurrentPlugin(value);

    this.currentPlugin.set(current);
    this.currentStatus.set(current.pluginStatus);

    this.isCancelling.set(value.cancelling);
    this.isCompleted.set(isWorkflowCompleted(value));

    this.currentPluginName.set(current.pluginType ?? '-');
    this.currentEngineTaskId.set(current.engineTaskId);
    this.currentEngineBatchId.set(current.engineBatchId);

    this.currentTopology.set(current.topologyName);

    const { executionProgress } = current;

    if (executionProgress) {
      // extract progress-tracking variables
      this.totalErrors.set(executionProgress.failRecords + executionProgress.failDepublishRecords);
      this.hasReport.set(!!current.hasReport || this.totalErrors() > 0);
      this.totalProcessed.set(executionProgress.processedRecords - this.totalErrors());
      this.totalInDataset.set(executionProgress.expectedRecords);
    }

    this.now.set(current.updatedDate ?? current.startedDate);
    this.workflowPercentage.set(0);

    if (this.isCompleted()) {
      this.now.set(
        value.workflowStatus === WorkflowStatus.FINISHED ? value.finishedDate : value.updatedDate
      );
      this.currentStatus.set(value.workflowStatus);
    } else if (
      current.executionProgress &&
      this.totalProcessed() !== 0 &&
      this.totalInDataset() !== 0
    ) {
      this.workflowPercentage.set(current.executionProgress.progressPercentage);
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
    this.setReportMsg.emit({
      pluginType: this.currentPlugin()?.pluginType,
      topology: this.currentTopology(),
      taskId: this.currentEngineTaskId(),
      workflowExecutionId: this.lastExecutionData()?.id
    });
  }

  /** copyInformation
  /* after double clicking, copy the execution and task id to the clipboard
  /* emit event to trigger copied notification
  */
  copyInformation(): void {
    copyExecutionAndTaskId(
      'plugin',
      this.currentEngineTaskId() || '',
      this.currentPlugin()!.id,
      this.currentEngineBatchId()
    );
    this.contentCopied.emit();
  }
}
