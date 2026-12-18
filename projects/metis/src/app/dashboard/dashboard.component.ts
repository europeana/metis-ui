/** Parent component of the full Metis dashboard
 */
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import Keycloak from 'keycloak-js';
import { createPoller } from 'shared';
import { NotificationComponent } from '../shared';

import { environment } from '../../environments/environment';

import { successNotification } from '../_helpers';
import { getCurrentPlugin, Notification, PluginExecution, WorkflowExecution } from '../_models';
import { DocumentTitleService, WorkflowService } from '../_services';
import { TranslatePipe, TranslateService } from '../_translate';
import { ExecutionsGridComponent } from './executionsgrid';
import { OngoingExecutionsComponent } from './ongoingexecutions';

@Component({
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  imports: [
    OngoingExecutionsComponent,
    NotificationComponent,
    ExecutionsGridComponent,
    RouterLink,
    TranslatePipe
  ]
})
export class DashboardComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  private readonly workflows = inject(WorkflowService);
  private readonly documentTitleService = inject(DocumentTitleService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translate = inject(TranslateService);

  userName = signal<string>('');
  runningExecutions: WorkflowExecution[];

  notification = signal<Notification | undefined>(undefined);

  runningIsLoading = signal<boolean>(true);
  runningIsFirstLoading = signal<boolean>(true);

  selectedExecutionDsId = signal<string | undefined>(undefined);
  showPluginLog?: PluginExecution;

  constructor() {
    this.getRunningExecutions();
    this.keycloak
      .loadUserProfile()
      .then((data) => {
        this.userName.set(data.username as string);
      })
      .catch((error) => console.log(error));
  }

  /** ngOnInit
  /* - set the document title
  /* - load the running executions
  /* - normalise / set the userName variable
  */
  ngOnInit(): void {
    this.documentTitleService.setTitle('Dashboard');
  }

  /** checkUpdateLog
  /* initialise the showPluginLog variable based on the current execution
  */
  checkUpdateLog(executions: WorkflowExecution[]): void {
    if (this.showPluginLog) {
      const showingId = this.showPluginLog.engineTaskId;
      executions
        .filter((execution) => {
          return execution.metisPlugins.find((p) => p.engineTaskId === showingId);
        })
        .forEach((execution) => {
          this.showPluginLog = getCurrentPlugin(execution);
        });
    }
  }

  /** getRunningExecutions
  /* - poll running data
  */
  getRunningExecutions(): void {
    createPoller({
      interval: environment.intervalStatus,
      destroyRef: this.destroyRef,
      fnServiceCall: () => this.workflows.getAllExecutionsCollectingPages(true),
      fnDataProcess: (executions: WorkflowExecution[]) => {
        this.runningExecutions = executions;
        this.runningIsLoading.set(false);
        this.runningIsFirstLoading.set(false);

        this.checkUpdateLog(executions);
      },
      fnOnError: (_: HttpErrorResponse) => {
        this.runningIsLoading.set(false);
        this.runningIsFirstLoading.set(false);
      }
    });
  }

  notificationClosed(): void {
    this.notification.set(undefined);
  }

  notifyCopied(): void {
    this.notification.set(
      successNotification(this.translate.instant('taskInfoCopied'), {
        fadeTime: 2000,
        sticky: true
      })
    );
  }

  /** setSelectedExecutionDsId
  /* set the selectedExecutionDsId variable to the specified id
  */
  setSelectedExecutionDsId(id: string): void {
    this.selectedExecutionDsId.set(id);
  }
}
