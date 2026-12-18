import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { createMockPipe } from 'shared';
import { MockTranslateService, MockWorkflowService } from '../../_mocked';
import { PluginExecution, PluginStatus, PluginType, ThrottleLevel } from '../../_models';
import { WorkflowService } from '../../_services';
import { RenameWorkflowPipe, TranslatePipe, TranslateService } from '../../_translate';

import { ExecutionsDataGridComponent } from '.';

describe('ExecutionsDataGridComponent', () => {
  let component: ExecutionsDataGridComponent;
  let fixture: ComponentFixture<ExecutionsDataGridComponent>;

  const basicPluginExecution: PluginExecution = {
    id: '1',
    pluginStatus: PluginStatus.FINISHED,
    failMessage: 'failed',
    hasReport: true,
    topologyName: 'validation',
    pluginType: PluginType.TRANSFORMATION
  };

  const OAIPMHPluginExecution = structuredClone(basicPluginExecution);
  OAIPMHPluginExecution.pluginType = PluginType.OAIPMH_HARVEST;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouterTestingModule, ExecutionsDataGridComponent],
      providers: [
        { provide: WorkflowService, useClass: MockWorkflowService },
        {
          provide: RenameWorkflowPipe,
          useValue: createMockPipe('renameWorkflow')
        },
        {
          provide: TranslatePipe,
          useValue: createMockPipe('translate')
        },
        {
          provide: TranslateService,
          useClass: MockTranslateService
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ExecutionsDataGridComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('plugin', basicPluginExecution);
    fixture.detectChanges();
  });

  it('should create', () => {
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should calculate errorsCount and processedMinusErrors correctly based on execution progress metrics', () => {
    fixture.componentRef.setInput('plugin', {
      ...basicPluginExecution,
      executionProgress: undefined
    });
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(component.errorsCount()).toEqual(0);
    expect(component.processedMinusErrors()).toEqual(0);

    const progressExecution = {
      ...basicPluginExecution,
      executionProgress: {
        processedRecords: 100,
        failRecords: 15,
        failDepublishRecords: 5
      }
    };
    fixture.componentRef.setInput('plugin', progressExecution as any);
    TestBed.flushEffects();
    fixture.detectChanges();

    // errorsCount = 15 + 5 = 20
    expect(component.errorsCount()).toEqual(20);
    // processedMinusErrors = 100 - 20 = 80
    expect(component.processedMinusErrors()).toEqual(80);
  });

  it('should return the raw text value directly if depublicationReason is a primitive string', () => {
    const stringReasonMetadata = {
      depublicationReason: 'Clean string reason text'
    };
    expect(component.getDepublicationReasonText(stringReasonMetadata as any)).toEqual(
      'Clean string reason text'
    );

    const falsyReasonMetadata = {
      depublicationReason: ''
    };
    expect(component.getDepublicationReasonText(falsyReasonMetadata as any)).toBeUndefined();
  });

  it('should execute asTransformationMetadata without crashing or throwing mapping errors', () => {
    const dummyMetadata = { transformationRules: [] };
    const result = component.asTransformationMetadata(dummyMetadata as any);
    expect(result).toEqual(dummyMetadata as any);
  });

  it('should apply the highlight when the PluginExecution is RUNNING', () => {
    fixture.componentRef.setInput('plugin', basicPluginExecution);
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(component.applyHighlight()).toBe(false);

    const runningExecution = {
      ...basicPluginExecution,
      pluginStatus: PluginStatus.RUNNING
    };
    fixture.componentRef.setInput('plugin', runningExecution);
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(component.applyHighlight()).toBeTruthy();

    const finishedExecution = {
      ...runningExecution,
      pluginStatus: PluginStatus.FINISHED
    };
    fixture.componentRef.setInput('plugin', finishedExecution);
    TestBed.flushEffects();
    fixture.detectChanges();
    expect(component.applyHighlight()).toBe(false);
  });

  it('should detect if plugin is harvest', () => {
    expect(component.pluginIsHarvest(basicPluginExecution)).toBe(false);
    expect(component.pluginIsHarvest(OAIPMHPluginExecution)).toBeTruthy();
  });

  it('should getPluginMediaMetadata', () => {
    const mediaPluginExecution = structuredClone(basicPluginExecution);
    mediaPluginExecution.pluginMetadata = {
      pluginType: PluginType.MEDIA_PROCESS,
      throttlingLevel: ThrottleLevel.WEAK
    };
    expect(component.getPluginMediaMetadata(basicPluginExecution)).toBeFalsy();
    expect(component.getPluginMediaMetadata(mediaPluginExecution)).toBeFalsy();
    mediaPluginExecution.pluginType = PluginType.MEDIA_PROCESS;
    expect(component.getPluginMediaMetadata(mediaPluginExecution)).toBeTruthy();
  });

  it('should open a report', () => {
    vi.spyOn(component.setReportMsg, 'emit');
    fixture.componentRef.setInput('plugin', basicPluginExecution);
    TestBed.flushEffects();
    fixture.detectChanges();

    component.openFailReport('validation', '123');
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.setReportMsg.emit).toHaveBeenCalledWith({
      topology: 'validation',
      taskId: '123',
      message: undefined,
      workflowExecutionId: undefined,
      pluginType: component.plugin().pluginType
    });
  });

  it('should open a simple report', () => {
    vi.spyOn(component.setReportMsg, 'emit');
    const msg = 'fail message report';
    fixture.componentRef.setInput('plugin', basicPluginExecution);
    TestBed.flushEffects();
    fixture.detectChanges();

    component.openFailReport(undefined, undefined, msg);
    TestBed.flushEffects();
    fixture.detectChanges();

    expect(component.setReportMsg.emit).toHaveBeenCalledWith({
      topology: undefined,
      taskId: undefined,
      workflowExecutionId: undefined,
      pluginType: component.plugin().pluginType,
      message: 'fail message report'
    });
  });

  it('should copy something to the clipboard', () => {
    vi.spyOn(navigator.clipboard, 'writeText');
    vi.spyOn(component.contentCopied, 'emit');
    fixture.componentRef.setInput('plugin', basicPluginExecution);
    TestBed.flushEffects();
    fixture.detectChanges();

    component.copyInformation('1', '2');
    expect(component.contentCopied.emit).toHaveBeenCalled();

    component.copyInformation('1');
    expect(component.contentCopied.emit).toHaveBeenCalledTimes(2);
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(2);
  });

  it('should go to the preview', () => {
    vi.spyOn(component.openPreview, 'emit');
    component.goToPreview('1', basicPluginExecution);
    expect(component.openPreview.emit).toHaveBeenCalled();
  });

  it('should resolve depublication reason from an object structure', () => {
    const mockReasonObject = {
      valueAsString: 'Dataset requested for removal by admin',
      name: 'Administrative Removal'
    };

    const depubMetadata = {
      depublicationReason: mockReasonObject
    };

    expect(component.getDepublicationReasonText(depubMetadata as any)).toEqual(
      'Dataset requested for removal by admin'
    );
  });

  it('should fall back to name field if valueAsString is empty on object structures', () => {
    const mockReasonObjectNoValue = {
      valueAsString: '',
      name: 'Fallback Administrative Title'
    };

    const depubMetadata = {
      depublicationReason: mockReasonObjectNoValue
    };

    expect(component.getDepublicationReasonText(depubMetadata as any)).toEqual(
      'Fallback Administrative Title'
    );
  });

  it('should return undefined if metadata or depublication reason is completely missing', () => {
    expect(component.getDepublicationReasonText(undefined)).toBeUndefined();
    expect(component.getDepublicationReasonText({} as any)).toBeUndefined();
  });

  describe('ExecutionsDataGridComponent - showReportButton', () => {
    const createMockPlugin = (overrides: Partial<PluginExecution> = {}): PluginExecution =>
      ({
        id: 'test-id',
        pluginStatus: PluginStatus.RUNNING,
        pluginType: PluginType.TRANSFORMATION,
        startedDate: new Date().toISOString(),
        failMessage: undefined,
        hasReport: false,
        ...overrides
      }) as PluginExecution;

    it('should be false by default when there are no errors or reports', () => {
      fixture.componentRef.setInput(
        'plugin',
        createMockPlugin({ failMessage: undefined, hasReport: false })
      );
      fixture.detectChanges();
      expect(component.showReportButton()).toBe(false);
    });

    it('should be true when a failMessage is present', () => {
      fixture.componentRef.setInput(
        'plugin',
        createMockPlugin({ failMessage: 'Something went wrong', hasReport: false })
      );
      fixture.detectChanges();
      expect(component.showReportButton()).toBeTruthy();
    });

    it('should be true when hasReport is true', () => {
      fixture.componentRef.setInput(
        'plugin',
        createMockPlugin({ failMessage: undefined, hasReport: true })
      );
      fixture.detectChanges();
      expect(component.showReportButton()).toBeTruthy();
    });

    it('should be true when both failMessage and hasReport are present', () => {
      fixture.componentRef.setInput(
        'plugin',
        createMockPlugin({ failMessage: 'Fatal Error', hasReport: true })
      );
      fixture.detectChanges();
      expect(component.showReportButton()).toBeTruthy();
    });
  });
});
