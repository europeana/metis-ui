import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { createMockPipe } from 'shared';
import {
  MockTranslateService,
  mockWorkflow,
  mockWorkflowExecutionResults,
  MockWorkflowService
} from '../../_mocked';
import { WorkflowStatus } from '../../_models';
import { WorkflowService } from '../../_services';
import { RenameWorkflowPipe, TranslatePipe, TranslateService } from '../../_translate';

import { ActionbarComponent } from '.';

describe('ActionbarComponent', () => {
  let component: ActionbarComponent;
  let fixture: ComponentFixture<ActionbarComponent>;
  let workflows: WorkflowService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ActionbarComponent],
      providers: [
        { provide: WorkflowService, useClass: MockWorkflowService },
        { provide: TranslateService, useClass: MockTranslateService },
        {
          provide: TranslatePipe,
          useValue: createMockPipe('translate')
        },
        {
          provide: RenameWorkflowPipe,
          useValue: createMockPipe('renameWorkflow')
        }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ActionbarComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('workflowData', mockWorkflow);
    fixture.componentRef.setInput('datasetId', '1');
    fixture.componentRef.setInput('datasetName', 'datasetName');
    fixture.detectChanges();
    workflows = TestBed.inject(WorkflowService);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should begin the workflow', () => {
    vi.spyOn(component.startWorkflow, 'emit');
    component.beginWorkflow();
    expect(component.startWorkflow.emit).toHaveBeenCalledTimes(1);
  });

  it('should assign the execution data', () => {
    vi.spyOn(component, 'assignExecutionData');

    fixture.componentRef.setInput('lastExecutionData', undefined);
    component.ngOnChanges({ lastExecutionData: { currentValue: undefined } as any });
    fixture.detectChanges();
    expect(component.assignExecutionData).not.toHaveBeenCalled();

    const mockExec = { metisPlugins: [{}] } as any;
    fixture.componentRef.setInput('lastExecutionData', mockExec);
    component.ngOnChanges({ lastExecutionData: { currentValue: mockExec } as any });
    fixture.detectChanges();

    expect(component.assignExecutionData).toHaveBeenCalled();
    expect(component.totalInDataset).toBeFalsy();
    expect(component.now).toBeFalsy();
  });

  it('should update fields based on the last execution', () => {
    const mockExec = {
      id: 'execution-123',
      metisPlugins: [
        {
          pluginStatus: 'FINISHED',
          pluginType: 'VALIDATION',
          engineTaskId: 'task-456',
          topologyName: 'validation-topology',
          executionProgress: {
            failRecords: 2,
            failDepublishRecords: 1,
            processedRecords: 100,
            expectedRecords: 500,
            progressPercentage: 20
          },
          updatedDate: '2026-09-19'
        }
      ]
    } as any;

    fixture.componentRef.setInput('lastExecutionData', mockExec);
    component.ngOnChanges({ lastExecutionData: { currentValue: mockExec } as any });
    fixture.detectChanges();

    expect(component.currentPluginName).toBe('VALIDATION');
    expect(component.totalErrors).toBe(3);
    expect(component.workflowPercentage).toBe(20);
  });

  it('should cancel', (): void => {
    vi.spyOn(workflows, 'promptCancelThisWorkflow');
    component.cancelWorkflow();
    fixture.detectChanges();
    expect(workflows.promptCancelThisWorkflow).not.toHaveBeenCalled();

    fixture.componentRef.setInput('lastExecutionData', mockWorkflowExecutionResults.results[1]);

    fixture.detectChanges();
    expect(component.lastExecutionData()!.workflowStatus).toBe(WorkflowStatus.RUNNING);

    component.cancelWorkflow();
    fixture.detectChanges();
    expect(workflows.promptCancelThisWorkflow).toHaveBeenCalledWith(
      '253453453',
      '1',
      'datasetName'
    );
  });

  it('should determine if the workflow can be cancelled', (): void => {
    // 1. No execution data -> false & button hidden
    fixture.componentRef.setInput('lastExecutionData', undefined);
    fixture.detectChanges();
    expect(component.checkCanCancelWorkflow()).toBe(false);
    expect(fixture.debugElement.query(By.css('.cancel-btn'))).toBeNull();

    // 2. Running workflow (results[1]) & isCompleted is false -> true & button visible
    fixture.componentRef.setInput('lastExecutionData', mockWorkflowExecutionResults.results[1]);
    fixture.detectChanges();
    expect(component.isCompleted()).toBe(false);
    expect(component.checkCanCancelWorkflow()).toBe(true);
    expect(fixture.debugElement.query(By.css('.cancel-btn'))).toBeTruthy();

    // 3. Explicit isCancelling signal set to true while execution is still running -> false & button hidden
    component.isCancelling.set(true);
    fixture.detectChanges();
    expect(component.checkCanCancelWorkflow()).toBe(false);
    component.isCancelling.set(false);

    // 4. Explicit isCompleted signal set to true while execution is still running -> false & button hidden
    component.isCompleted.set(true);
    fixture.detectChanges();
    expect(component.checkCanCancelWorkflow()).toBe(false);
    expect(fixture.debugElement.query(By.css('.cancel-btn'))).toBeNull();

    // Reset isCompleted back to false for remaining checks
    component.isCompleted.set(false);
    fixture.detectChanges();

    // 5. Running workflow that is already cancelling -> false & button hidden
    const cancellingExec = {
      ...mockWorkflowExecutionResults.results[1],
      cancelling: true
    };
    fixture.componentRef.setInput('lastExecutionData', cancellingExec);
    fixture.detectChanges();
    expect(component.checkCanCancelWorkflow()).toBe(false);
    expect(fixture.debugElement.query(By.css('.cancel-btn'))).toBeNull();

    // 6. Finished workflow (results[4]) sets isCompleted to true -> false & button hidden
    fixture.componentRef.setInput('lastExecutionData', mockWorkflowExecutionResults.results[4]);
    fixture.detectChanges();
    expect(component.isCompleted()).toBe(true);
    expect(component.checkCanCancelWorkflow()).toBe(false);
    expect(fixture.debugElement.query(By.css('.cancel-btn'))).toBeNull();
  });

  it('should run a workflow', (): void => {
    fixture.componentRef.setInput('lastExecutionData', mockWorkflowExecutionResults.results[4]);

    fixture.detectChanges();
    expect(component.lastExecutionData()!.workflowStatus).toBe(WorkflowStatus.FINISHED);

    vi.spyOn(component.startWorkflow, 'emit');
    const run = fixture.debugElement.query(By.css('.newaction-btn'));
    run.triggerEventHandler('click', null);
    fixture.detectChanges();
    expect(component.startWorkflow.emit).toHaveBeenCalledWith();
  });

  it('should have a running workflow', (): void => {
    fixture.componentRef.setInput('lastExecutionData', mockWorkflowExecutionResults.results[1]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dataset-actionbar .progress')).toBeTruthy();
  });

  it('should show a report button and open report', () => {
    const mockExec = {
      id: 'execution-123',
      metisPlugins: [
        {
          pluginStatus: 'FAILED',
          pluginType: 'VALIDATION',
          engineTaskId: 'task-456',
          topologyName: 'validation-topology',
          hasReport: true,
          executionProgress: {
            failRecords: 1,
            failDepublishRecords: 0,
            processedRecords: 10,
            expectedRecords: 10
          }
        }
      ]
    } as any;

    fixture.componentRef.setInput('lastExecutionData', mockExec);
    component.ngOnChanges({ lastExecutionData: { currentValue: mockExec } as any });
    fixture.detectChanges();

    const reportBtn = fixture.debugElement.query(By.css('.report-btn'));
    expect(reportBtn).toBeTruthy();

    vi.spyOn(component.setReportMsg, 'emit');
    reportBtn.triggerEventHandler('click', null);
    expect(component.setReportMsg.emit).toHaveBeenCalled();
  });

  it('should copy information', (): void => {
    const clipboardSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);

    component.copyInformation('plugin', '1', '2');
    fixture.detectChanges();

    expect(clipboardSpy).toHaveBeenCalled();
  });
});
