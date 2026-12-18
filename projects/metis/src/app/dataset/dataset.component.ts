import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { timer } from 'rxjs';
import { createPoller, DataPoller } from 'shared';
import { environment } from '../../environments/environment';
import { LoadAnimationComponent } from '../load-animation';
import { httpErrorNotification, successNotification } from '../_helpers';
import {
  Dataset,
  HarvestData,
  isWorkflowCompleted,
  Notification,
  PluginExecution,
  PreviewFilters,
  PublicationFitness,
  ReportRequest,
  ReportRequestWithData,
  Workflow,
  WorkflowExecution
} from '../_models';
import { DatasetsService, DocumentTitleService, WorkflowService } from '../_services';
import { TranslatePipe, TranslateService } from '../_translate';
import { NotificationComponent } from '../shared';

import { WorkflowComponent, WorkflowHeaderComponent } from './workflow';
import { HistoryComponent } from './history';
import { PreviewComponent } from './preview';
import { MappingComponent } from './mapping';
import { DepublicationComponent } from './depublication';
import { DatasetformComponent } from './datasetform';
import { TabHeadersComponent } from './tabheader';
import { LastExecutionComponent } from './lastexecution';
import { ActionbarComponent } from './actionbar';
import { GeneralinfoComponent } from './generalinfo';
import { ReportSimpleComponent } from './reportsimple';

@Component({
  templateUrl: './dataset.component.html',
  styleUrls: ['./dataset.component.scss'],
  imports: [
    LoadAnimationComponent,
    ReportSimpleComponent,
    NotificationComponent,
    GeneralinfoComponent,
    ActionbarComponent,
    LastExecutionComponent,
    TabHeadersComponent,
    WorkflowHeaderComponent,
    DatasetformComponent,
    WorkflowComponent,
    DepublicationComponent,
    MappingComponent,
    PreviewComponent,
    HistoryComponent,
    TranslatePipe
  ]
})
export class DatasetComponent implements OnInit {
  private readonly datasets = inject(DatasetsService);
  private readonly workflows = inject(WorkflowService);
  private readonly translate = inject(TranslateService);

  private readonly activatedRoute = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly documentTitleService = inject(DocumentTitleService);
  private readonly destroyRef = inject(DestroyRef);

  activeTab = 'edit';
  datasetId: string;
  prevTab?: string;
  notification?: Notification;

  datasetIsLoading = signal(true);
  harvestIsLoading = signal(true);
  workflowIsLoading = signal(true);
  lastExecutionIsLoading = signal(true);
  isStarting = signal(false);

  datasetName: string;

  readonly datasetData = signal<Dataset | undefined>(undefined);
  readonly workflowData = signal<Workflow | undefined>(undefined);
  readonly harvestPublicationData = signal<HarvestData | undefined>(undefined);
  readonly lastExecutionData = signal<WorkflowExecution | undefined>(undefined);

  showPluginLog?: PluginExecution;
  tempXSLT?: string;
  previewFilters: PreviewFilters = { baseFilter: {} };
  pollingRefresh: DataPoller;

  reportLoading = signal<boolean>(false);
  reportRequest = signal<ReportRequestWithData>({});

  readonly workflowFormRef = viewChild(WorkflowComponent);
  readonly workflowHeaderRef = viewChild(WorkflowHeaderComponent);
  readonly scrollToTopAnchor = viewChild<ElementRef<HTMLElement>>('scrollToTopAnchor');

  formInitialised(workflowForm: UntypedFormGroup): void {
    if (this.workflowHeaderRef() && this.workflowFormRef()) {
      this.workflowHeaderRef()?.setWorkflowForm(workflowForm);
      this.workflowFormRef()?.onHeaderSynchronised(this.workflowHeaderRef()?.elRef().nativeElement);
    } else {
      const initDelayTimer = timer(50).subscribe({
        next: () => {
          this.formInitialised(workflowForm);
          initDelayTimer.unsubscribe();
        }
      });
    }
  }

  /** ngOnInit
  /* - set the document title
  *  - re-route the page to the edit page if creating a new dataset
  *  - set the active tab
  *  - load the dataset data
  */
  ngOnInit(): void {
    this.documentTitleService.setTitle('Dataset');
    this.activatedRoute.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (params) => {
        const { tab, id } = params;
        if (tab === 'new') {
          this.notification = successNotification('New dataset created! Id: ' + id);
          this.router.navigate([`/dataset/edit/${id}`]);
        } else {
          this.activeTab = tab;
          this.datasetId = id;
          if (this.activeTab !== 'preview' || this.prevTab !== 'mapping') {
            this.tempXSLT = undefined;
          }
          this.prevTab = this.activeTab;
          if (!this.pollingRefresh) {
            this.beginPolling();
            this.loadData();
          }
        }
      }
    });
  }

  beginPolling(): void {
    const harvestPoller = createPoller({
      interval: environment.intervalStatusMedium,
      destroyRef: this.destroyRef,
      fnServiceCall: () => this.workflows.getPublishedHarvestedData(this.datasetId),
      fnDistinctValues: (prev: HarvestData, curr: HarvestData) => {
        return JSON.stringify(prev) === JSON.stringify(curr);
      },
      fnDataProcess: (resultHarvest: HarvestData): void => {
        this.harvestPublicationData.set(resultHarvest);
        this.harvestIsLoading.set(false);
      },
      fnOnError: (err: HttpErrorResponse): void => {
        this.notification = httpErrorNotification(err);
        this.harvestIsLoading.set(false);
      }
    });

    const workflowPoller = createPoller({
      interval: environment.intervalStatusMedium,
      destroyRef: this.destroyRef,
      fnServiceCall: () => this.workflows.getWorkflowForDataset(this.datasetId),
      fnDataProcess: (workflow: Workflow): void => {
        this.workflowData.set(workflow);
        this.workflowIsLoading.set(false);
      },
      fnOnError: (err: HttpErrorResponse): void => {
        this.notification = httpErrorNotification(err);
        this.workflowIsLoading.set(false);
      }
    });

    createPoller({
      interval: environment.intervalStatus,
      destroyRef: this.destroyRef,
      fnServiceCall: () => {
        this.lastExecutionIsLoading.set(false);
        return this.workflows.getLastDatasetExecution(this.datasetId);
      },
      fnDistinctValues: (previous, current) => {
        return JSON.stringify(previous) === JSON.stringify(current);
      },
      fnDataProcess: (execution: WorkflowExecution | undefined): void => {
        if (execution) {
          this.processLastExecutionData(execution);
        }
      },
      fnOnError: (err: HttpErrorResponse): void => {
        this.notification = httpErrorNotification(err);
      }
    });

    this.pollingRefresh = {
      next: (): void => {
        workflowPoller.next();
        harvestPoller.next();
      },
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      unsubscribe: (): void => {}
    };
  }

  contentCopied(): void {
    this.notification = successNotification(this.translate.instant('taskInfoCopied'), {
      fadeTime: 2000,
      sticky: true
    });
  }

  /** setReportMsg
  /* sets the message for the reportMsg
  /* loads the report
  */
  setReportMsg(req: ReportRequest): void {
    this.reportRequest.set(req);

    if (req.taskId && req.topology) {
      this.reportLoading.set(true);

      this.workflows
        .getReport(req.taskId, req.topology)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (report) => {
            this.reportRequest.update((current) => {
              if (!current) {
                return current;
              }
              const updatedObj = {
                ...current,
                errors: report?.errors?.length ? report.errors : current.errors,
                message: report?.errors?.length ? current.message : 'Report is empty.'
              };
              return updatedObj;
            });
            this.reportLoading.set(false);
          },
          error: (err: HttpErrorResponse) => {
            this.notification = httpErrorNotification(err);
            this.reportLoading.set(false);
          }
        });
    }
  }

  /** clearReport
  /* - clear the reportRequest object
  */
  clearReport(): void {
    this.reportRequest.set({});
  }

  clearNotification(): void {
    this.notification = undefined;
    if (!this.datasetData()) {
      this.router.navigate([`/dashboard`]);
    }
  }

  /** returnToTop
  /* call native scrollIntoView method on the page anchor
  */
  returnToTop(): void {
    this.scrollToTopAnchor()?.nativeElement.scrollIntoView({ behavior: 'smooth' });
  }

  /** setLinkCheck
  /* call setLinkCheck on the workflow form reference
  */
  setLinkCheck(linkCheckIndex: number): void {
    this.workflowFormRef()?.setLinkCheck(linkCheckIndex);
  }

  /** loadData
  /* subscribe to data services
  */
  loadData(): void {
    createPoller({
      interval: environment.intervalStatus,
      destroyRef: this.destroyRef,
      fnServiceCall: () => this.datasets.getDataset(this.datasetId, true),
      fnDataProcess: (result) => {
        this.datasetData.set(result);
        this.datasetName = result.datasetName;
        this.datasetIsLoading.set(false);
        this.documentTitleService.setTitle(this.datasetName || 'Dataset');
      },
      fnOnError: (err: HttpErrorResponse): void => {
        this.notification = httpErrorNotification(err);
        this.datasetIsLoading.set(false);
      }
    });
  }

  /** processLastExecutionData
   * invoke load-last-execution function
   * assign clone to lastExecutionData to maintain distinct (until changed) pipeline data
   * @param {WorkflowExecution} loadedExecution - loaded execution data
   */
  processLastExecutionData(loadedExecution: WorkflowExecution): void {
    const execution = structuredClone(loadedExecution);
    this.lastExecutionData.set(execution);

    if (this.isStarting() && !isWorkflowCompleted(execution)) {
      this.isStarting.set(false);
    }

    this.workflows
      .getReportsForExecution(execution)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((executionWithReports) => {
        if (this.lastExecutionData() === execution) {
          this.lastExecutionData.set(executionWithReports);
        }
      });
  }

  /** startWorkflow
  /* - send request to start workflow
  *  - subscribe to harvest and execution data
  */
  startWorkflow(): void {
    this.isStarting.set(true);
    this.workflows.startWorkflow(this.datasetId).subscribe({
      next: () => {
        this.pollingRefresh.next();
        window.scrollTo(0, 0);
      },
      error: (err: HttpErrorResponse) => {
        this.notification = httpErrorNotification(err);
        this.isStarting.set(false);
        window.scrollTo(0, 0);
      }
    });
  }

  /** publicationFitnessWarningAndClass
  /* - return object literal specifying the relevant warning message and css class for the given status
  /* @param {string} status - the publication status
  */
  publicationFitnessWarningAndClass(
    status?: string
  ): { warning: string; cssClass: string } | undefined {
    if (status === PublicationFitness.FIT) {
      return undefined;
    }
    let cssClass = '';
    let warning = '';
    if (status === PublicationFitness.UNFIT) {
      warning = 'datasetUnpublishableBanner';
      cssClass = 'unfit-to-publish';
    } else if (status === PublicationFitness.PARTIALLY_FIT) {
      warning = 'datasetPartiallyUnpublishableBanner';
      cssClass = 'partial-fitness';
    }
    return {
      warning: warning,
      cssClass: cssClass
    };
  }
}
