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

  it('should compute default values when execution data is missing or empty', () => {
    fixture.componentRef.setInput('lastExecutionData', undefined);
    fixture.detectChanges();
    expect(component.currentPlugin()).toBeUndefined();
    expect(component.totalInDataset()).toBe(0);
    expect(component.now()).toBeUndefined();

    const mockExec = { metisPlugins: [{}] } as any;
    fixture.componentRef.setInput('lastExecutionData', mockExec);
    fixture.detectChanges();

    expect(component.currentPlugin()).toBeDefined();
    expect(component.totalInDataset()).toBe(0);
    expect(component.now()).toBeUndefined();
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
    fixture.detectChanges();

    expect(component.currentPluginName()).toBe('VALIDATION');
    expect(component.totalErrors()).toBe(3);
    expect(component.workflowPercentage()).toBe(20);
  });

  it('should compute now() and currentStatus() for finished and failed completed workflows', () => {
    // Completed & FINISHED -> uses finishedDate and workflowStatus
    fixture.componentRef.setInput('lastExecutionData', {
      workflowStatus: WorkflowStatus.FINISHED,
      finishedDate: '2026-10-01',
      updatedDate: '2026-10-02',
      metisPlugins: [{ pluginStatus: 'FINISHED', updatedDate: '2026-09-30' }]
    } as any);
    fixture.detectChanges();

    expect(component.isCompleted()).toBe(true);
    expect(component.currentStatus()).toBe(WorkflowStatus.FINISHED);
    expect(component.now()).toBe('2026-10-01');

    // Completed & FAILED -> uses updatedDate and workflowStatus
    fixture.componentRef.setInput('lastExecutionData', {
      workflowStatus: WorkflowStatus.FAILED,
      finishedDate: '2026-10-01',
      updatedDate: '2026-10-02',
      metisPlugins: [{ pluginStatus: 'FAILED', updatedDate: '2026-09-30' }]
    } as any);
    fixture.detectChanges();

    expect(component.isCompleted()).toBe(true);
    expect(component.currentStatus()).toBe(WorkflowStatus.FAILED);
    expect(component.now()).toBe('2026-10-02');
  });

  it('should fall back to startedDate when running plugin has no updatedDate', () => {
    fixture.componentRef.setInput('lastExecutionData', {
      workflowStatus: WorkflowStatus.RUNNING,
      metisPlugins: [{ pluginStatus: 'RUNNING', startedDate: '2026-09-25' }]
    } as any);
    fixture.detectChanges();

    expect(component.currentStatus()).toBe('RUNNING');
    expect(component.now()).toBe('2026-09-25');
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
    fixture.detectChanges();

    const reportBtn = fixture.debugElement.query(By.css('.report-btn'));
    expect(reportBtn).toBeTruthy();

    vi.spyOn(component.setReportMsg, 'emit');
    reportBtn.triggerEventHandler('click', null);
    expect(component.setReportMsg.emit).toHaveBeenCalled();
  });

  it('should copy information', (): void => {
    const clipboardSpy = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    const mockExec = { metisPlugins: [{}] } as any;
    fixture.componentRef.setInput('lastExecutionData', mockExec);
    fixture.detectChanges();

    component.copyInformation();
    fixture.detectChanges();

    expect(clipboardSpy).toHaveBeenCalled();
  });
});
