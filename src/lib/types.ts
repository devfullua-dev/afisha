export type Role = "user" | "organizer";

export interface User {
  id: number;
  name: string;
  role: Role;
}

export interface City {
  id: number;
  slug: string;
  name: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
}

export interface EventRecord {
  id: number;
  title: string;
  description: string;
  cover: string;
  cityId: number;
  categoryId: number;
  /** Local wall time in Europe/Kyiv, `YYYY-MM-DDTHH:mm`. */
  startsAt: string;
  venue: string;
  price: number;
  organizerId: number;
  capacity: number;
  goingCount: number;
  updatedAt: string;
  /** Epoch ms when this copy was read from storage (lets the client ignore stale copies). */
  fetchedAt: number;
}

export interface CommentRecord {
  id: number;
  eventId: number;
  userId: number;
  authorName: string;
  text: string;
  clientId: string;
  createdAt: string;
}

export interface GoingState {
  going: boolean;
  count: number;
  /** Server epoch ms of the data this state is based on. */
  asOf: number;
}

export type SortOrder = "asc" | "desc";

export interface EventFilters {
  city: string | null;
  category: string | null;
  from: string | null;
  to: string | null;
  sort: SortOrder;
  page: number;
}

export interface EventEditable {
  title: string;
  description: string;
  price: number;
  startsAt: string;
  cover: string;
}
