import { CUSTOM_ELEMENTS_SCHEMA, ElementRef, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormGroup } from '@angular/forms';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { BehaviorSubject, of } from 'rxjs';
import Keycloak from 'keycloak-js';

import {
  createMockPipe,
  mockedKeycloak,
  MockModalConfirmService,
  ModalConfirmService
} from 'shared';
import { NewDatasetComponent } from './newdataset';
import { environment } from '../../environments/environment';
import {
  MockCountriesService,
  MockDatasetsService,
  MockDatasetsServiceErrors,
  mockPluginExecution,
  MockTranslateService,
  MockWorkflowService,
  MockWorkflowServiceErrors
} from '../_mocked';
import { Dataset, NotificationType, ReportRequest, WorkflowExecution } from '../_models';
import { CountriesService, DatasetsService, WorkflowService } from '../_services';
import { TranslatePipe, TranslateService } from '../_translate';

import { DatasetComponent } from '.';
import { WorkflowComponent } from './workflow';
import { WorkflowHeaderComponent } from './workflow/workflow-header';

describe('Dataset Component', () => {
  let component: DatasetComponent;
  let datasets: DatasetsService;
  let fixture: ComponentFixture<DatasetComponent>;
  let params: BehaviorSubject<Params>;
  let router: Router;
  let workflows: WorkflowService;
  const interval = environment.intervalStatusMedium;

  const configureTestbed = (errorMode = false): void => {
    params = new BehaviorSubject({ tab: 'edit', id: '123' } as Params);

    TestBed.configureTestingModule({
      imports: [
        RouterTestingModule.withRoutes([{ path: './dataset/new', component: NewDatasetComponent }]),
        DatasetComponent
      ],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { params: params }
        },
        {
          provide: DatasetsService,
          useClass: errorMode ? MockDatasetsServiceErrors : MockDatasetsService
        },
        { provide: ModalConfirmService, useClass: MockModalConfirmService },
        {
          provide: WorkflowService,
          useClass: errorMode ? MockWorkflowServiceErrors : MockWorkflowService
        },
        {
          provide: CountriesService,
          useClass: MockCountriesService
        },
        { provide: TranslatePipe, useValue: createMockPipe('translate') },
        { provide: TranslateService, useClass: MockTranslateService },
        {
          provide: Keycloak,
          useValue: mockedKeycloak
        }
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    }).compileComponents();

    datasets = TestBed.inject(DatasetsService);
    router = TestBed.inject(Router);
    workflows = TestBed.inject(WorkflowService);
  };

  const b4Each = (): void => {
    fixture = TestBed.createComponent(DatasetComponent);
    component = fixture.componentInstance;
  };

  describe('Normal operation', () => {
    beforeEach(() => {
      configureTestbed();
      b4Each();
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('responds to form initialisation by setting it in the header', () => {
      const mockWorkflowForm = {
        onHeaderSynchronised: () => undefined
      } as unknown as WorkflowComponent;
      vi.spyOn(mockWorkflowForm, 'onHeaderSynchronised');

      (component as any).workflowFormRef = signal(mockWorkflowForm);

      const mockHeader = TestBed.runInInjectionContext(() => new WorkflowHeaderComponent());
      (mockHeader as any).elRef = signal({ nativeElement: {} });
      (component as any).workflowHeaderRef = signal(mockHeader);

      component.formInitialised({} as UntypedFormGroup);
      expect(mockWorkflowForm.onHeaderSynchronised).toHaveBeenCalled();
    });

    it('responds to form initialisation by setting it in the header using delays ', () => {
      (component as any).workflowFormRef = signal({ onHeaderSynchronised: () => undefined } as any);
      const mockHeader = TestBed.runInInjectionContext(() => new WorkflowHeaderComponent());

      vi.spyOn(component.workflowFormRef()!, 'onHeaderSynchronised');
      component.formInitialised({} as UntypedFormGroup);
      expect(component.workflowFormRef()?.onHeaderSynchronised).not.toHaveBeenCalled();

      (mockHeader as any).elRef = signal({ nativeElement: {} });
      (component as any).workflowHeaderRef = signal(mockHeader);
      expect(component.workflowFormRef()?.onHeaderSynchronised).not.toHaveBeenCalled();

      vi.advanceTimersByTime(60);
      expect(component.workflowFormRef()?.onHeaderSynchronised).toHaveBeenCalled();
    });

    it('handles contentCopied events', () => {
      expect(component.notification).toBeFalsy();
      component.contentCopied();
      expect(component.notification).toBeTruthy();
    });

    it('should call setLinkCheck on its workflowFormRef', () => {
      const spy = vi.fn();

      (component as any).workflowFormRef = signal({ setLinkCheck: spy } as any);
      component.setLinkCheck(1);
      expect(spy).toHaveBeenCalled();
    });

    it('should set isStarting to false if the workflow is completed', () => {
      component.isStarting.set(true);
      component.processLastExecutionData({} as WorkflowExecution);
      expect(component.isStarting()).toBe(false);
    });

    it('should switch tabs', () => {
      ['edit', 'log', 'mapping', 'preview', 'workflow'].forEach((tabName) => {
        params.next({ tab: tabName, id: '123' } as Params);
        fixture.detectChanges();
        expect(component.activeTab).toEqual(tabName);
      });
    });

    it('should redirect new datasets', () => {
      vi.spyOn(router, 'navigate');
      params.next({ tab: 'new' } as Params);
      fixture.detectChanges();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should be possible to display a message', () => {
      component.showPluginLog = mockPluginExecution;
      fixture.detectChanges();
      expect(component.showPluginLog).toBe(mockPluginExecution);
    });

    it('should set a report from a message request', () => {
      component.reportRequest.set({});
      expect(component.reportRequest().message).toBeFalsy();

      const srrM = { message: 'message' } as ReportRequest;
      component.setReportMsg(srrM);
      vi.advanceTimersByTime(1);

      expect(component.reportRequest().errors).toBeFalsy();
      expect(component.reportRequest().message).toBeTruthy();
    });

    it('should set a report from task data', () => {
      vi.spyOn(workflows, 'getReport').mockReturnValue(
        of({
          id: '123',
          errors: [{ errorType: 'validation', message: 'failed', occurrences: 1, errorDetails: [] }]
        })
      );

      // Create a clean, isolated reference container instance
      const testReport: any = { topology: 'http_harvest', taskId: 'taskId' };
      component.reportRequest.set(testReport);
      expect(component.reportRequest().message).toBeFalsy();

      // Trigger the function logic block path directly
      component.setReportMsg(testReport);

      vi.advanceTimersByTime(10);
      fixture.detectChanges();

      expect(workflows.getReport).toHaveBeenCalledWith('taskId', 'http_harvest');
    });

    it('should handle an empty report', () => {
      vi.spyOn(workflows, 'getReport').mockReturnValue(of({ id: '123', errors: [] }));

      const testReport: any = { topology: 'http_harvest', taskId: 'taskId' };
      component.reportRequest.set(testReport);
      expect(component.reportRequest().message).toBeFalsy();

      component.setReportMsg(testReport);

      vi.advanceTimersByTime(10);
      fixture.detectChanges();

      expect(workflows.getReport).toHaveBeenCalledTimes(1);
    });

    it('should clear the report', () => {
      component.reportRequest.set({});
      expect(component.reportRequest().message).toBeFalsy();
      component.setReportMsg({
        message: 'message'
      } as ReportRequest);
      expect(component.reportRequest().message).toBeTruthy();
      component.clearReport();
      expect(component.reportRequest().message).toBeFalsy();
    });

    it('should start a workflow', () => {
      vi.spyOn(workflows, 'startWorkflow');
      vi.spyOn(window, 'scrollTo');

      component.beginPolling();
      component.loadData();
      component.datasetId = '65';
      component.startWorkflow();

      vi.advanceTimersByTime(10);

      expect(workflows.startWorkflow).toHaveBeenCalledWith('65');
      expect(window.scrollTo).toHaveBeenCalled();
    });

    it('should put the datasetName in the document title', () => {
      fixture.detectChanges();
      document.title = 'mockedName';

      vi.spyOn(datasets, 'getDataset').mockImplementation(() => {
        return of({ datasetName: 'x' } as Dataset);
      });
      component.loadData();
      fixture.detectChanges();
      expect(document.title).not.toContain('mockedName');
      expect(document.title).toContain('x');
    });

    it('should provide a default document title', () => {
      fixture.detectChanges();
      document.title = 'mockedName';

      vi.spyOn(datasets, 'getDataset').mockImplementation(() => {
        return of({} as Dataset);
      });
      component.loadData();
      fixture.detectChanges();
      expect(document.title).toContain('Dataset');
    });

    it('should return to the top', () => {
      const mockFn = vi.fn();
      const el = { scrollIntoView: mockFn } as unknown as Element;

      const mockElementRef = { nativeElement: el } as ElementRef;
      (component as any).scrollToTopAnchor = signal(mockElementRef);

      component.returnToTop();
      expect(mockFn).toHaveBeenCalled();
    });

    it('should update data periodically and allow polling resets', () => {
      vi.spyOn(workflows, 'getPublishedHarvestedData');
      vi.spyOn(workflows, 'getWorkflowForDataset');

      // 1. Initial setup initialization triggers Call 1 via ngOnInit hooks
      fixture.detectChanges();
      vi.advanceTimersByTime(1);

      expect(workflows.getPublishedHarvestedData).toHaveBeenCalledTimes(1);
      expect(workflows.getWorkflowForDataset).toHaveBeenCalledTimes(1);

      // 2. First automated interval cycle (Call 2)
      vi.advanceTimersByTime(interval);
      expect(workflows.getPublishedHarvestedData).toHaveBeenCalledTimes(2);
      expect(workflows.getWorkflowForDataset).toHaveBeenCalledTimes(2);

      // 3. Move halfway into the next window to clear boundary collisions
      vi.advanceTimersByTime(interval / 2);

      // 4. Trigger manual reset
      component.pollingRefresh.next();
      vi.advanceTimersByTime(1);

      expect(workflows.getPublishedHarvestedData).toHaveBeenCalledTimes(3);
      expect(workflows.getWorkflowForDataset).toHaveBeenCalledTimes(3);

      // 5. Verify timeline baseline reset
      vi.advanceTimersByTime(interval / 2);
      expect(workflows.getPublishedHarvestedData).toHaveBeenCalledTimes(3);

      vi.advanceTimersByTime(interval / 2);
      expect(workflows.getPublishedHarvestedData).toHaveBeenCalledTimes(4);
      expect(workflows.getWorkflowForDataset).toHaveBeenCalledTimes(4);
    });
  });

  describe('Error handling', () => {
    beforeEach(() => {
      configureTestbed(true);
      b4Each();
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should handle load errors', () => {
      component.lastExecutionIsLoading.set(true);
      expect(component.notification).toBeFalsy();
      component.beginPolling();
      component.loadData();

      vi.advanceTimersByTime(5);

      expect(component.notification).toBeTruthy();
      expect(component.notification!.type).toBe(NotificationType.ERROR);
      expect(component.lastExecutionIsLoading()).toBeFalsy();
    });

    it('should handle setReportMsg errors', () => {
      expect(component.notification).toBeFalsy();
      component.reportLoading.set(true);
      component.setReportMsg({ taskId: '123', topology: 'enrichment' });
      vi.advanceTimersByTime(5);
      expect(component.notification).toBeTruthy();
      expect(component.notification!.type).toBe(NotificationType.ERROR);
      expect(component.reportLoading()).toBeFalsy();
    });

    it('should handle startWorkflow errors', () => {
      vi.spyOn(window, 'scrollTo');
      expect(component.notification).toBeFalsy();
      component.startWorkflow();
      vi.advanceTimersByTime(5);
      expect(component.notification).toBeTruthy();
      expect(component.notification!.type).toBe(NotificationType.ERROR);
      expect(window.scrollTo).toHaveBeenCalled();
    });

    it('should clear the notification', () => {
      vi.spyOn(router, 'navigate');
      expect(component.notification).toBeFalsy();
      component.startWorkflow();
      vi.advanceTimersByTime(5);
      expect(component.notification).toBeTruthy();
      expect(component.notification!.type).toBe(NotificationType.ERROR);
      component.clearNotification();
      expect(component.notification).toBeFalsy();
      expect(router.navigate).toHaveBeenCalled();
    });
  });
});
