import { SavedState } from '../core/saved-state';

/** Wire shapes returned by sequencer-server. Dates arrive as ISO strings, not Date. */

export type Role = 'ADMIN' | 'USER';

/** A registered person. The server calls this `user`; the glossary calls it Account. */
export interface Account {
  id: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface AuthResponse {
  access_token: string;
  user: Account;
}

/** A pattern saved under a title and owned by an account. */
export interface Beat {
  id: string;
  userId: string;
  collectionId: string | null;
  title: string;
  /**
   * The pattern, in the saved-state format. The server checks only its version
   * and size and stores the rest opaquely, so what comes back is untrusted:
   * read it with decodeSnapshot, never by casting.
   */
  data: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBeatBody {
  title: string;
  data: SavedState;
  collectionId?: string;
}

/** PATCH is partial: saving an existing beat sends `data` and nothing else. */
export type UpdateBeatBody = Partial<CreateBeatBody>;

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

/** Every list endpoint returns this, never a bare array. */
export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export interface Credentials {
  email: string;
  password: string;
}
