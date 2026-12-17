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

  describe('when type is "plugin"', () => {
    it('copies engineTaskId and id when id3 is omitted', () => {
      copyExecutionAndTaskId('plugin', 'task-123', 'id-456');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith('engineTaskId: task-123, id: id-456');
    });

    it('appends engineBatchId when id3 is provided', () => {
      copyExecutionAndTaskId('plugin', 'task-123', 'id-456', 'batch-789');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith(
        'engineTaskId: task-123, id: id-456, engineBatchId: batch-789'
      );
    });

    it('omits engineBatchId when id3 is an empty string', () => {
      copyExecutionAndTaskId('plugin', 'task-123', 'id-456', '');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith('engineTaskId: task-123, id: id-456');
    });
  });

  describe('when type is not "plugin"', () => {
    it('copies id and engineDatasetId when type is "execution" and id3 is omitted', () => {
      copyExecutionAndTaskId('execution', 'id-123', 'dataset-456');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith('id: id-123, engineDatasetId: dataset-456');
    });

    it('appends engineBatchId when id3 is provided', () => {
      copyExecutionAndTaskId('execution', 'id-123', 'dataset-456', 'batch-789');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith(
        'id: id-123, engineDatasetId: dataset-456, engineBatchId: batch-789'
      );
    });

    it('omits engineBatchId when id3 is an empty string', () => {
      copyExecutionAndTaskId('execution', 'id-123', 'dataset-456', '');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith('id: id-123, engineDatasetId: dataset-456');
    });

    it('falls back to the non-plugin format for unexpected type strings', () => {
      copyExecutionAndTaskId('unknown', 'id-123', 'dataset-456');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith('id: id-123, engineDatasetId: dataset-456');
    });

    it('treats "PLUGIN" (uppercase) as non-plugin due to strict case matching', () => {
      copyExecutionAndTaskId('PLUGIN', 'id-123', 'dataset-456');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith('id: id-123, engineDatasetId: dataset-456');
    });
  });

  describe('edge cases', () => {
    it('handles empty strings for id1 and id2', () => {
      copyExecutionAndTaskId('plugin', '', '');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith('engineTaskId: , id: ');
    });

    it('preserves whitespace and special characters in IDs', () => {
      copyExecutionAndTaskId('execution', 'id: 123/a', 'ds_456-b', 'batch 789');

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(writeTextMock).toHaveBeenCalledWith(
        'id: id: 123/a, engineDatasetId: ds_456-b, engineBatchId: batch 789'
      );
    });

    it('calls navigator.clipboard.writeText with a single string argument', () => {
      copyExecutionAndTaskId('plugin', '1', '2', '3');

      expect(writeTextMock.mock.calls[0]).toHaveLength(1);
      expect(typeof writeTextMock.mock.calls[0][0]).toBe('string');
    });
  });
});
