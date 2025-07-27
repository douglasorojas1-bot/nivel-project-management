// Temporary workaround for nanoid import
export function nanoid(size: number = 21): string {
  return Math.random().toString(36).substr(2, size);
}