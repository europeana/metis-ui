import { copyExecutionAndTaskId } from './';

type TestCase = {
  scenario: string;
  args: Parameters<typeof copyExecutionAndTaskId>;
  expected: string;
};

describe('copyExecutionAndTaskId', () => {
  const writeTextMock = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.stubGlobal('navigator', { clipboard: { writeText: writeTextMock } });
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  const testCases: TestCase[] = [
    // "plugin" type cases
    {
      scenario: 'copies engineTaskId and id when type is "plugin" and id3 is omitted',
      args: ['plugin', 'task-123', 'id-456'],
      expected: 'engineTaskId: task-123, id: id-456'
    },
    {
      scenario: 'appends engineBatchId when type is "plugin" and id3 is provided',
      args: ['plugin', 'task-123', 'id-456', 'batch-789'],
      expected: 'engineTaskId: task-123, id: id-456, engineBatchId: batch-789'
    },
    {
      scenario: 'omits engineBatchId when type is "plugin" and id3 is empty',
      args: ['plugin', 'task-123', 'id-456', ''],
      expected: 'engineTaskId: task-123, id: id-456'
    },

    // Non-"plugin" type cases
    {
      scenario: 'copies id and engineDatasetId when type is "execution" and id3 is omitted',
      args: ['execution', 'id-123', 'dataset-456'],
      expected: 'id: id-123, engineDatasetId: dataset-456'
    },
    {
      scenario: 'appends engineBatchId when type is "execution" and id3 is provided',
      args: ['execution', 'id-123', 'dataset-456', 'batch-789'],
      expected: 'id: id-123, engineDatasetId: dataset-456, engineBatchId: batch-789'
    },
    {
      scenario: 'omits engineBatchId when type is "execution" and id3 is empty',
      args: ['execution', 'id-123', 'dataset-456', ''],
      expected: 'id: id-123, engineDatasetId: dataset-456'
    },
    {
      scenario: 'falls back to non-plugin format for unexpected type strings',
      args: ['unknown', 'id-123', 'dataset-456'],
      expected: 'id: id-123, engineDatasetId: dataset-456'
    },
    {
      scenario: 'treats "PLUGIN" (uppercase) as non-plugin due to strict case matching',
      args: ['PLUGIN', 'id-123', 'dataset-456'],
      expected: 'id: id-123, engineDatasetId: dataset-456'
    },

    // Edge cases
    {
      scenario: 'handles empty strings for id1 and id2',
      args: ['plugin', '', ''],
      expected: 'engineTaskId: , id: '
    },
    {
      scenario: 'preserves whitespace and special characters in IDs',
      args: ['execution', 'id: 123/a', 'ds_456-b', 'batch 789'],
      expected: 'id: id: 123/a, engineDatasetId: ds_456-b, engineBatchId: batch 789'
    }
  ];

  it.each(testCases)('$scenario', ({ args, expected }) => {
    copyExecutionAndTaskId(...args);

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith(expected);
  });

  it('calls navigator.clipboard.writeText with a single string argument', () => {
    copyExecutionAndTaskId('plugin', '1', '2', '3');

    expect(writeTextMock.mock.calls[0]).toHaveLength(1);
    expect(typeof writeTextMock.mock.calls[0][0]).toBe('string');
  });
});
