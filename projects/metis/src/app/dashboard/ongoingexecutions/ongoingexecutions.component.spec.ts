import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { createMockPipe } from 'shared';
import { MockTranslateService, mockWorkflowExecution, MockWorkflowService } from '../../_mocked';

import { PluginExecutionOverview } from '../../_models';
import { WorkflowService } from '../../_services';
import { RenameWorkflowPipe, TranslatePipe, TranslateService } from '../../_translate';
import { OngoingExecutionsComponent } from '.';

describe('OngoingExecutionsComponent', () => {
  let component: OngoingExecutionsComponent;
  let fixture: ComponentFixture<OngoingExecutionsComponent>;
  let workflows: WorkflowService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OngoingExecutionsComponent],
      providers: [
        provideRouter([]),
        { provide: WorkflowService, useClass: MockWorkflowService },
        { provide: TranslateService, useClass: MockTranslateService },
        {
          provide: RenameWorkflowPipe,
          useValue: createMockPipe('renameWorkflow')
        },
        {
          provide: TranslatePipe,
          useValue: createMockPipe('translate')
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(OngoingExecutionsComponent);
    component = fixture.componentInstance;
    workflows = TestBed.inject(WorkflowService);
  });

  it('should create', () => {
    const executionMock = {
      ...mockWorkflowExecution,
      currentPlugin: {
        pluginStatus: 'RUNNING',
        pluginType: 'SOME_TYPE',
        id: '1',
        engineTaskId: 'ext-1'
      }
    };

    fixture.componentRef.setInput('runningExecutions', [executionMock]);
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  it('should get the plugin status class', () => {
    expect(
      component.getPluginStatusClass({
        pluginStatus: 'XXX'
      } as unknown as PluginExecutionOverview)
    ).toEqual('status-xxx');
  });

  it('should calculate the progress', () => {
    expect(component.calcProgress(mockWorkflowExecution)).toBeTruthy();
  });

  it('should copy information and update the state signal', () => {
    vi.spyOn(navigator.clipboard, 'writeText');
    vi.spyOn(component.contentCopied, 'emit');
    component.copyInformation('plugin', '1', '2');
    expect(component.contentCopied.emit).toHaveBeenCalled();
    expect(navigator.clipboard.writeText).toHaveBeenCalled();

    component.copyInformation('plugin', '1', '2', '3');
    expect(component.contentCopied.emit).toHaveBeenCalledTimes(2);
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(2);
  });

  it('should cancel a workflow', () => {
    vi.spyOn(workflows, 'promptCancelThisWorkflow');
    component.cancelWorkflow('', '', '');
    expect(workflows.promptCancelThisWorkflow).not.toHaveBeenCalled();
    component.cancelWorkflow('10', '11', 'The Name');
    expect(workflows.promptCancelThisWorkflow).toHaveBeenCalledWith('10', '11', 'The Name');
  });
});
