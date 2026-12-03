import { copyExecutionAndTaskId } from './';

describe('copyExecutionAndTaskId', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: writeTextMock
      }
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('should copy engineTaskId and id when type is "plugin"', () => {
    copyExecutionAndTaskId('plugin', 'task-123', 'id-456');

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith('engineTaskId: task-123, id: id-456');
  });

  it('should ignore id3 when type is "plugin"', () => {
    copyExecutionAndTaskId('plugin', 'task-123', 'id-456', 'batch-789');

    expect(writeTextMock).toHaveBeenCalledWith('engineTaskId: task-123, id: id-456');
  });

  it('should include engineBatchId when type is not "plugin" and id3 is provided', () => {
    copyExecutionAndTaskId('dataset', 'id-123', 'dataset-456', 'batch-789');

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith(
      'id: id-123, engineDatasetId: dataset-456, engineBatchId: batch-789'
    );
  });

  it('should omit engineBatchId when type is not "plugin" and id3 is omitted', () => {
    copyExecutionAndTaskId('dataset', 'id-123', 'dataset-456');

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith('id: id-123, engineDatasetId: dataset-456');
  });

  it('should omit engineBatchId when type is not "plugin" and id3 is an empty string', () => {
    copyExecutionAndTaskId('dataset', 'id-123', 'dataset-456', '');

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith('id: id-123, engineDatasetId: dataset-456');
  });
});
