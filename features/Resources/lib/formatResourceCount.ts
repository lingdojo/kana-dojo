/**
 * A resource count as a label: "1 resource", but "0 resources" and
 * "5 resources".
 */
export function formatResourceCount(count: number): string {
  return `${count} ${count === 1 ? 'resource' : 'resources'}`;
}
