import type { Connection, Pool } from 'mysql2/promise';

export function saveContentSnapshot(
  connection: Connection | Pool,
  originalJson: string,
  nextContent: object,
): Promise<void>;
