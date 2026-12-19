type ClassValue = string | false | null | undefined | 0;

/** Joins truthy class names. Keeps JSX readable without pulling in a dependency. */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}
