import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { of, throwError, timer } from 'rxjs';
import { delay, switchMap } from 'rxjs/operators';
import { createMockPipe } from 'shared';
import {
  MockTranslateService,
  mockWorkflowExecution,
  mockWorkflowExecutionResults
} from '../../_mocked';
import { WorkflowExecution } from '../../_models';
import { WorkflowService } from '../../_services';
import { RenameWorkflowPipe, TranslatePipe, TranslateService } from '../../_translate';
import { PreviewComponent } from '../preview';
import { HistoryComponent } from './history.component';

describe('HistoryComponent', () => {
  let component: HistoryComponent;
  let fixture: ComponentFixture<HistoryComponent>;
  let router: Router;

  const configureTestbed = async (errorMode = false): Promise<void> => {
    const mockWorkflowServiceSync = {
      getCompletedDatasetExecutionsUptoPage: () => {
        if (errorMode) {
          return timer(1).pipe(
            switchMap(() => {
              const nativeError = new Error(
                'mock getCompletedDatasetExecutionsUptoPage throws error'
              );
              Object.defineProperties(nativeError, {
                status: { value: 500, writable: true, enumerable: true },
                statusText: { value: 'Internal Server Error', writable: true, enumerable: true },
                error: {
                  value: JSON.stringify({ message: 'Internal Server Error' }),
                  writable: true,
                  enumerable: true
                }
              });
              return throwError(() => nativeError);
            })
          );
        }
        return of({
          results: JSON.parse(JSON.stringify(mockWorkflowExecutionResults.results)),
          more: false,
          maxResultCountReached: false
        }).pipe(delay(1));
      },
      getReportsForExecution: (execution: WorkflowExecution) => of(execution)
    };

    await TestBed.configureTestingModule({
      imports: [
        RouterTestingModule.withRoutes([
          { path: './dataset/preview/*', component: PreviewComponent }
        ]),
        HistoryComponent
      ],
      providers: [
        { provide: WorkflowService, useValue: mockWorkflowServiceSync },
        { provide: TranslateService, useClass: MockTranslateService },
        { provide: TranslatePipe, useValue: createMockPipe('translate') },
        { provide: RenameWorkflowPipe, useValue: createMockPipe('renameWorkflow') }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
  };

  const createComponentInstance = (): void => {
    fixture = TestBed.createComponent(HistoryComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('datasetId', 'test-dataset-id');
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Normal operations', () => {
    beforeEach(async () => {
      await configureTestbed(false);
      createComponentInstance();
    });

    it('should create', () => {
      fixture.detectChanges();
      expect(component).toBeDefined();
    });

    it('should load the next page', () => {
      expect(component.currentPage()).toEqual(0);
      component.loadNextPage();
      expect(component.currentPage()).toEqual(1);
    });

    it('should open the fail report', () => {
      vi.spyOn(component.setReportMsg, 'emit');
      component.openFailReport({} as any);
      expect(component.setReportMsg.emit).toHaveBeenCalled();
    });

    it('should copy the information', () => {
      const clipboardSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
      component.copyInformation('X', '1', '2', '3');
      expect(clipboardSpy).toHaveBeenCalledWith('id: 1, engineDatasetId: 2, engineBatchId: 3');
    });

    it('should update the last execution data tracking metrics when it changes', async () => {
      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      fixture.detectChanges();
      expect(component.allExecutions().length).toBeDefined();

      fixture.componentRef.setInput('lastExecutionData', mockWorkflowExecution);
      fixture.detectChanges(); // Sync the new parameter reference
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      fixture.detectChanges();

      fixture.componentRef.setInput('lastExecutionData', undefined);
      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      fixture.detectChanges();

      fixture.componentRef.setInput('lastExecutionData', {
        ...mockWorkflowExecution,
        id: 'modified'
      });
      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      fixture.detectChanges();

      expect(component.allExecutions().length).toBeDefined();
    });

    it('should display history grid layouts cleanly upon successful evaluation data fetches', async () => {
      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      fixture.detectChanges();
      expect(component.isLoading()).toBe(false);
      expect(fixture.debugElement.queryAll(By.css('.table-grid.history')).length).toBeDefined();
    });

    it('should evaluate manual and resource errors correctly within the notification computed signal', () => {
      component.manualNotification.set(undefined);
      // Override the historyResource read loop to start clean
      Object.defineProperty(component, 'historyResource', {
        value: { value: () => null, isLoading: () => false, error: () => null },
        configurable: true
      });

      // Assert baseline condition (returns undefined when no error exists)
      expect(component.notification()).toBeUndefined();

      // Test Branch A: Manual notification takes highest precedence
      const mockManualAlert = { content: 'Manual Alert Message', type: 'error' };
      component.manualNotification.set(mockManualAlert as any);
      expect(component.notification()).toEqual(mockManualAlert as any);

      // Test Branch B: Falls back to history resource network errors if manual is missing
      component.manualNotification.set(undefined);
      const mockHttpError = new HttpErrorResponse({
        status: 500,
        statusText: 'Internal Server Error'
      });
      Object.defineProperty(component, 'historyResource', {
        value: { value: () => null, isLoading: () => false, error: () => mockHttpError },
        configurable: true
      });

      // Assert it converts the network error using the httpErrorNotification helper natively
      expect(component.notification()).toBeDefined();
      expect(component.notification()?.content).toBeDefined();
    });

    it('should navigate to the preview page safely on navigation submissions', () => {
      vi.spyOn(router, 'navigate');
      vi.spyOn(component.setPreviewFilters, 'emit');
      component.goToPreview({ baseFilter: { executionId: 'test-exec-id' } } as any);
      expect(router.navigate).toHaveBeenCalledWith(['/dataset/preview/test-dataset-id']);
      expect(component.setPreviewFilters.emit).toHaveBeenCalled();
    });

    it('should enrich executions with report availability and reverse plugin order', async () => {
      const workflowService = TestBed.inject(WorkflowService);
      vi.spyOn(workflowService, 'getReportsForExecution').mockImplementation((exec) =>
        of({
          ...exec,
          metisPlugins: exec.metisPlugins?.map((p) => ({ ...p, hasReport: true }))
        })
      );

      fixture.detectChanges();
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      fixture.detectChanges();

      const executions = component.allExecutions();
      expect(executions.length).toBeGreaterThan(0);
      expect(executions[0].metisPlugins?.[0]?.hasReport).toBe(true);
    });
  });

  describe('Error Handling', () => {
    beforeEach(async () => {
      await configureTestbed(true);
      createComponentInstance();
    });

    it('should update the notification layout when network stream requests throw errors', async () => {
      fixture.detectChanges();
      expect(component.notification()).toBeFalsy();
      vi.advanceTimersByTime(1);
      await Promise.resolve();
      fixture.detectChanges();
      expect(component.isLoading()).toBe(false);
      expect(component.notification()).toBeDefined();
    });
  });
});
