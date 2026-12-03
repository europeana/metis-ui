/** copyExecutionAndTaskId
/*  after double clicking, copy the execution and task id to the clipboard
/* @param {string} type - execution or plugin
/* @param {string} id1 - an id, depending on type
/* @param {string} id2 - an id, depending on type
/* @param {string} id2 - an id, depending on type
*/
export function copyExecutionAndTaskId(type: string, id1: string, id2: string, id3 = ''): void {
  let copyValue = '';
  if (type === 'plugin') {
    copyValue = `engineTaskId: ${id1}, id: ${id2}`;
  } else {
    copyValue = `id: ${id1}, engineDatasetId: ${id2}`;
    if (id3) {
      copyValue += `, engineBatchId: ${id3}`;
    }
  }
  navigator.clipboard.writeText(copyValue);
}
