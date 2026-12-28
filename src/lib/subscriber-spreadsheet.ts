export const subscriberImportLimits = {
  bytes: 2 * 1024 * 1024,
  rows: 1_000,
  columns: 20,
  sheets: 20,
} as const;

export function spreadsheetCellForExport(value: string): string {
  return /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? `'${value}` : value;
}

export function validateSubscriberSheetShape(
  rowCount: number,
  columnCounts: number[],
): boolean {
  return (
    rowCount <= subscriberImportLimits.rows + 1 &&
    columnCounts.every((count) => count <= subscriberImportLimits.columns)
  );
}
